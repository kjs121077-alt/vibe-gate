import {
  AmplifyGen3Client, ConflictException, CreateAppCommand, CreateDeploymentCommand, CreateSourceUploadCommand, EnableAccessControlCommand, GetAccessControlCommand,
  GetAppCommand, GetDeploymentCommand, GetIdentityProviderConfigCommand, paginateListDeploymentsForEnvironment, PutIdentityProviderConfigCommand,
  ResourceNotFoundException,
} from "@aws-sdk/client-amplifygen3";
import { BUILD } from "./preflight";
import { DeployError } from "./runner";
import type { AmplifyPort } from "./types";

export interface AwsSettings {
  region: string;
  /** The least-privilege role every deployed app gets, instead of a PowerUserAccess one. */
  appRoleArn: string;
  /** The IAM Identity Center instance, and the group whose members may open deployed apps. */
  identityCenterArn: string;
  employeeGroupId: string;
}

/** The name the Amplify CLI gives it. */
const PROVIDER = "AmplifyAccessControl";

async function orNull<T>(call: Promise<T>): Promise<T | null> {
  try {
    return await call;
  } catch (error) {
    if (error instanceof ResourceNotFoundException) return null;
    throw error;
  }
}

export function createAwsPort(settings: AwsSettings): AmplifyPort {
  const amplify = new AmplifyGen3Client({ region: settings.region });

  const port: AmplifyPort = {
    async ensureApp(AppName, appId) {
      if (await orNull(amplify.send(new GetAppCommand({ AppName })))) return;
      const EnvironmentPermissionsConfig = { ExecutionRoleArn: settings.appRoleArn, PermissionMode: "SCOPED" as const };
      try {
        await amplify.send(
          new CreateAppCommand({
            AppName,
            Web: { BuildConfig: { ...BUILD } },
            DefaultEnvironmentsConfiguration: [
              { EnvironmentType: "PRODUCTION", EnvironmentPermissionsConfig },
              { EnvironmentType: "PREVIEW", EnvironmentPermissionsConfig },
            ],
            Tags: { "vibe-gate:app-id": appId },
          }),
        );
      } catch (error) {
        if (error instanceof ConflictException) throw new DeployError("appNameTaken");
        throw error;
      }
    },

    async signInReady(AppName) {
      const wanted = { InstanceArn: settings.identityCenterArn, GroupId: settings.employeeGroupId };
      const current = await orNull(amplify.send(new GetIdentityProviderConfigCommand({ AppName })));
      const set = current?.IdentityProviderConfig?.IamIdentityCenter;
      if (current?.Status === "UPDATING") return false;
      if (current?.Status === "ACTIVE" && set?.InstanceArn === wanted.InstanceArn && set?.GroupId === wanted.GroupId) return true;
      await amplify.send(new PutIdentityProviderConfigCommand({ AppName, IdentityProviderName: PROVIDER, IdentityProviderConfig: { IamIdentityCenter: wanted } }));
      return false;
    },

    async gateState(AppName, EnvironmentName) {
      const gate = await orNull(amplify.send(new GetAccessControlCommand({ AppName, EnvironmentName })));
      if (!gate || gate.Status === "DISABLED") return "absent";
      if (gate.Status === "ENABLING" || gate.Status === "UPDATING") return "pending";
      return gate.Status === "ENABLED" && gate.Scope === "ALL_DEPLOYMENTS" ? "on" : "failed";
    },

    async enableGate(AppName, EnvironmentName) {
      await amplify.send(new EnableAccessControlCommand({ AppName, EnvironmentName, Scope: "ALL_DEPLOYMENTS", Rule: { AnyAuthenticatedUser: {} } }));
    },

    async publishedUrl(AppName, EnvironmentName) {
      for await (const page of paginateListDeploymentsForEnvironment({ client: amplify }, { AppName, EnvironmentName })) {
        const live = page.Deployments?.find((d) => d.Status === "SUCCEEDED");
        if (live) return (await port.deployment(AppName, EnvironmentName, live.DeploymentId!)).url;
      }
      return null;
    },

    async upload(bytes, sha256) {
      const Digest = Buffer.from(sha256, "hex").toString("base64");
      const { SourceUploadId, ZipUpload } = await amplify.send(new CreateSourceUploadCommand({ ZipUpload: { Digest } }));
      // The store checks the body against this checksum, so other bytes than the approved ones are refused.
      const answer = await fetch(ZipUpload!.UploadUrl!, {
        method: "PUT",
        headers: { "content-type": "application/zip", "x-amz-checksum-sha256": Digest },
        body: Buffer.from(bytes),
      });
      if (!answer.ok) throw new DeployError("uploadFailed", { status: answer.status });
      return SourceUploadId!;
    },

    async startDeployment(AppName, EnvironmentName, SourceUploadId, Description, SourceType) {
      const { DeploymentId } = await amplify.send(
        new CreateDeploymentCommand({ AppName, EnvironmentName, Description, SourceConfig: { ManualUploadSource: { SourceUploadId, SourceType } } }),
      );
      return DeploymentId!;
    },

    async deployment(AppName, EnvironmentName, DeploymentId) {
      const d = await amplify.send(new GetDeploymentCommand({ AppName, EnvironmentName, DeploymentId }));
      const address = d.Aliases?.find((a) => a.Type === "ENVIRONMENT")?.Url ?? d.DomainName ?? null;
      return {
        state: d.Status === "SUCCEEDED" ? "succeeded" : d.Status === "QUEUED" || d.Status === "IN_PROGRESS" ? "running" : "failed",
        url: address && (address.startsWith("https://") ? address : `https://${address}`),
        reason: d.StatusReason ?? d.StatusReasonCode ?? null,
      };
    },

    async asksForSignIn(url) {
      const answer = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(10_000) }).catch(() => null);
      const location = answer?.headers.get("location");
      if (!answer || answer.status < 300 || answer.status >= 400 || !location) return false;
      // Only the Identity Center sign-in page counts. An app could redirect to any other host itself.
      return new URL(location, url).hostname.endsWith(".signin.aws");
    },
  };
  return port;
}
