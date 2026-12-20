"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionState } from "@/components/action-form";
import { isLocale, LOCALE_COOKIE } from "@/lib/i18n/locale";
import { getText } from "@/lib/i18n/server";
import type { ErrorKey, UserText } from "@/lib/i18n/text";
import { MAX_ARCHIVE_BYTES } from "@/lib/review/source";
import { DATA_LEVELS } from "@/lib/review/types";
import { continueDeployment, requestDeployment } from "@/lib/server/deploy";
import { requireMember, signInOnServer, signOutOnServer } from "@/lib/server/session";
import { decide, registerApp, retryReview, submitVersion, userText, WorkflowError, type SourceInput } from "@/lib/server/workflow";
import en from "@/messages/en.json";

const appFields = z.object({
  name: z.string().trim().min(2, "nameShort").max(80, "nameLong"),
  description: z.string().trim().max(500, "descriptionLong"),
  dataLevel: z.enum(DATA_LEVELS, "levelMissing"),
});
const decisionFields = z.object({ outcome: z.enum(["approved", "rejected"]), reason: z.string().max(1000, "reasonLong") });
const id = z.uuid();

async function readSource(form: FormData): Promise<SourceInput> {
  if (form.get("sourceType") === "github") return { type: "github", url: String(form.get("repoUrl") ?? "") };
  const file = form.get("archive");
  if (!(file instanceof File) || file.size === 0) throw new WorkflowError("zipMissing");
  if (file.size > MAX_ARCHIVE_BYTES) throw new WorkflowError("zipTooLarge", { limit: MAX_ARCHIVE_BYTES / 1024 / 1024 });
  return { type: "zip", fileName: file.name, bytes: new Uint8Array(await file.arrayBuffer()) };
}

async function refused(text: UserText): Promise<ActionState> {
  return { error: (await getText()).error(text) };
}

async function failed(error: unknown): Promise<ActionState> {
  if (error instanceof z.ZodError) {
    // The schemas above use message keys; anything else is a value the form cannot produce.
    const key = error.issues[0].message;
    return refused({ key: key in en.errors ? (key as ErrorKey) : "invalidInput" });
  }
  const text = userText(error);
  if (text) return refused(text);
  console.error("Action failed", error);
  return refused({ key: "unexpected" });
}

/** Remembers the language. Only the two known values are ever stored. */
export async function setLocaleAction(locale: string): Promise<void> {
  if (!isLocale(locale)) return;
  (await cookies()).set(LOCALE_COOKIE, locale, { maxAge: 365 * 24 * 60 * 60, sameSite: "lax", path: "/", httpOnly: true, secure: process.env.NODE_ENV === "production" });
  revalidatePath("/", "layout");
}

export async function signInAction(_: ActionState, form: FormData): Promise<ActionState> {
  const result = await signInOnServer(String(form.get("email") ?? ""), String(form.get("password") ?? ""));
  if (result === "invalid") return refused({ key: "signInInvalid" });
  if (result === "unavailable") return refused({ key: "signInUnavailable" });
  redirect("/start");
}

export async function signOutAction() {
  await signOutOnServer();
  redirect("/");
}

export async function registerAction(_: ActionState, form: FormData): Promise<ActionState> {
  const member = await requireMember();
  let appId: string;
  try {
    const fields = appFields.parse({ name: form.get("name"), description: form.get("description"), dataLevel: form.get("dataLevel") });
    appId = await registerApp(member, fields, await readSource(form));
  } catch (error) {
    return failed(error);
  }
  revalidatePath("/", "layout");
  redirect(`/apps/${appId}`);
}

export async function submitVersionAction(appId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const member = await requireMember();
  try {
    await submitVersion(member, id.parse(appId), await readSource(form));
  } catch (error) {
    return failed(error);
  }
  revalidatePath("/", "layout");
  redirect(`/apps/${appId}`);
}

export async function retryReviewAction(appId: string): Promise<ActionState> {
  const member = await requireMember();
  try {
    await retryReview(member, id.parse(appId));
  } catch (error) {
    return failed(error);
  }
  revalidatePath("/", "layout");
  return null;
}

export async function decideAction(reviewId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const member = await requireMember();
  try {
    const { outcome, reason } = decisionFields.parse({ outcome: form.get("outcome"), reason: form.get("reason") });
    await decide(member, id.parse(reviewId), { outcome, reason, acceptRisk: form.get("acceptRisk") === "on" });
  } catch (error) {
    return failed(error);
  }
  revalidatePath("/", "layout");
  return null;
}

export async function deployAction(appId: string): Promise<ActionState> {
  const member = await requireMember();
  try {
    await requestDeployment(member, id.parse(appId));
  } catch (error) {
    revalidatePath("/", "layout");
    return failed(error);
  }
  revalidatePath("/", "layout");
  return null;
}

export async function continueDeploymentAction(appId: string): Promise<ActionState> {
  const member = await requireMember();
  try {
    await continueDeployment(member, id.parse(appId));
  } catch (error) {
    return failed(error);
  }
  revalidatePath("/", "layout");
  return null;
}
