import { createDatabaseConnector } from "@aws-amplifygen3/db-js";
import pg from "pg";
import { createAwsPort } from "../../lib/deploy/aws";
import { runDeployment } from "../../lib/deploy/runner";
import { createJobStore } from "../../lib/deploy/store";
import { createTraceSink } from "../../lib/trace/trace";

const need = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
};

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
let pool: pg.Pool | undefined;

/**
 * The only code that may deploy a company app. The event names a deployment and nothing else:
 * what to deploy, and whether it was approved, is read from the portal's database.
 */
export async function handler(event: { deploymentId?: unknown }, context: { getRemainingTimeInMillis(): number }): Promise<void> {
  const id = event.deploymentId;
  if (typeof id !== "string" || !UUID.test(id)) throw new Error("deploymentId is missing or malformed");
  if (!pool) {
    pool = new pg.Pool({ ...(await createDatabaseConnector().pgConfig()), max: 2 });
    pool.on("error", (error) => console.error("Idle database connection failed", error.message));
  }
  const port = createAwsPort({
    region: need("AWS_REGION"),
    appRoleArn: need("APP_ROLE_ARN"),
    identityCenterArn: need("IDENTITY_CENTER_ARN"),
    employeeGroupId: need("EMPLOYEE_GROUP_ID"),
  });
  await runDeployment(id, createJobStore(pool), port, {
    deadline: Date.now() + context.getRemainingTimeInMillis() - 30_000,
    traces: createTraceSink(pool),
  });
}
