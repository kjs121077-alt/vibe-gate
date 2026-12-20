import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { registerAction } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { SourceFields } from "@/components/source-fields";
import { PageTitle } from "@/components/ui";
import { DATA_LEVELS } from "@/lib/review/types";
import { requireMember } from "@/lib/server/session";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("register"))("title") };
}

export default async function RegisterPage() {
  await requireMember();
  const t = await getTranslations();
  return (
    <div className="max-w-xl">
      <PageTitle title={t("register.title")} />
      <ActionForm action={registerAction} submit={t("register.submit")} pendingLabel={t("register.pending")} className="panel space-y-6 p-5 sm:p-6">
        <label className="block text-sm font-medium">
          {t("register.name")}
          <input name="name" required minLength={2} maxLength={80} className="field mt-1.5 font-normal" />
        </label>
        <label className="block text-sm font-medium">
          {t("register.what")}
          <textarea name="description" rows={2} maxLength={500} className="field mt-1.5 font-normal" />
        </label>
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">{t("register.data")}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {DATA_LEVELS.map((value) => (
              <label key={value} className="flex gap-2.5 rounded-md border border-line p-3 text-sm has-checked:border-main has-checked:bg-main-soft">
                <input type="radio" name="dataLevel" value={value} required className="mt-1 accent-main" />
                <span>
                  <span className="font-medium">{t(`level.${value}`)}</span>
                  <span className="block text-soft">{t(`levelHint.${value}`)}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <SourceFields />
      </ActionForm>
    </div>
  );
}
