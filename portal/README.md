# Vibe Gate portal

Employees build apps with AI tools. This portal reviews each app and records who approved it, so that
only approved source can go on to be deployed.

First milestone: the review and approval flow on AWS Amplify Gen 3. It runs on the local stack, and a
preview is deployed at https://preview-mpjz--vibe-gate.amplify.app (accounts by invitation).

## What works, and what is a stub

| Part | State |
|---|---|
| Sign-in, roles, registration from a zip or a public GitHub repository | Works |
| Static checks: hardcoded secrets, missing sign-in, SQL injection, open access policies, and more | Works, for JavaScript, TypeScript and SQL. Other languages get only the secret checks, and the report says so |
| Risk score, suggested fixes, approval, audit log, catalog | Works |
| AI review | **Stub by default.** Two fixed rules, no model call. The Amazon Bedrock reviewer, with cost limits, has reviewed the three sample apps with real models from a script, and one of them in the local portal, on 2026-12-17. The preview still uses the stub |
| Deploying an approved app to Amplify | Written and tested against a stand-in. **Not run on AWS yet** |
| English and Korean | Works, switched at the top right of every page. Text typed by users, code and file names stay as they are |
| Agent gateway (Bedrock AgentCore) | **Stub**, interface only |
| Traces of reviews and deployments | Recorded in the portal's PostgreSQL for 30 days. The operations dashboard shows totals, durations, failing and slow steps, counted inside the database. `/traces` lists single runs, and each has a page with its steps on a time line |
| Home page that introduces the project | Works, open to anyone at `/`. The portal is behind Sign in |

Stubbed parts carry a "Stub" tag in the portal. They refuse to run rather than return made-up results.

## Run it

You need Docker running, Node.js 22.12 or later (`nvm use` reads `.nvmrc`), and an AWS CLI that has
`aws amplifygen3`. No AWS resources are created.

```bash
npm ci
```

Start the database, sign-in and the portal. Leave this running; it prints the address to open.

```bash
aws amplifygen3 local run
```

In a second terminal, create the demo accounts and the sample zips:

```bash
npm run seed:demo
```

```bash
npm run samples
```

The sign-in details are written to `.secrets/demo-accounts.txt`, which git ignores. Running
`seed:demo` again keeps the passwords that are in that file.

There are three roles. A developer registers apps, a security reviewer decides about them, and an operator
restarts reviews and deployments that stopped. Operators see steps, times and error codes, never source,
findings or the audit log, and cannot approve or start a deployment.

## Try the flow

1. Sign in as the developer. Register an app with `samples/dist/payroll-vulnerable.zip` and the data
   level Confidential. The score is 100, with 10 findings.
2. Sign in as the reviewer. Approving is refused until you accept the risk of the critical findings.
   Reject it with a reason.
3. Sign in as the developer and submit `samples/dist/payroll-fixed.zip` as a new version. The score is 0.
4. Sign in as the reviewer, approve it, then open the audit log.

Every key in `samples/` is fake. Do not deploy the vulnerable sample.

To try the deploy button locally, put `DEPLOYER=simulated` in `.env.local`. It runs every step against a
stand-in, creates nothing, and the portal labels it "Simulated".

## Check it

```bash
npm test
```

```bash
node scripts/check-access.mjs
node scripts/check-trace-stats.mjs
npm run test:local
```

`npm test` covers the review rules, scoring, archive handling, approval policy, the deployer, what a trace may
hold, and that `messages/en.json` and `messages/ko.json` match. `check-access.mjs`
needs the running stack and the demo accounts: it calls the Data API directly as each role and fails
if anything is allowed that should not be. `test:local` runs whole AI reviews on the local database with
Bedrock replaced by a local function. `npm run typecheck` and `npm run lint` cover the rest.

## Deploy a preview

This creates an Amplify app, its backend and an IAM role in your account. Set `AWS_PROFILE` and
`AWS_REGION` first, and use a Region where Amplify Gen 3 is available.

1. Fill in the placeholders in `infra/*.template.json` and create the IAM role from them. It allows
   logs, cache invalidation and this app's own backend, and nothing else.
2. Run `aws amplifygen3 create --name <app>`, then
   `aws amplifygen3 env edit --env preview --role-arn <role ARN>`. Do this before deploying: the role
   that `create` makes carries `PowerUserAccess`.
3. Run `aws amplifygen3 deploy`.
4. Run `scripts/seed-demo-preview.sh` to create the demo accounts.

## Turn on the deploy button

`infra/setup-deployer.sh` creates two IAM roles and the deployer Lambda, and lets the preview portal start
that Lambda. Visitors of deployed apps sign in with IAM Identity Center, which works on the Basic plan. Before
you run the script, create an Identity Center instance in the same Region and a group named
`vibe-gate-employees`; only its members can open deployed apps. The script has not been run yet.

How an approved app is deployed:

1. The portal saves a request and passes the Lambda its ID. The portal cannot create or change an
   Amplify app itself.
2. The Lambda reads the decision and the source from the database, and checks the approval and the SHA-256
   again. A database trigger has already refused anything that was not approved.
3. It creates the app with a role that can only write logs and refresh the cache. Amplify refuses access
   control on an environment with no deployment, and a new site is public. So an empty page goes to every
   environment first, then access control is turned on. The approved source is not uploaded until Amplify
   reports access control as on and the empty page asks for sign-in.
4. It uploads the approved bytes, with the approved hash as the upload's checksum.
5. After the build it opens the site without signing in. The address is published only if the site asks
   for sign-in.

Removing someone from the group stops new sign-ins at once. A browser that is already signed in can keep
opening the app for a while; AWS documents about 30 minutes for Identity Center.

An archive is refused when it holds anything the review did not read, its own Amplify or npm settings, no
lockfile, or packages from outside the npm registry. Only Next.js apps without a database are supported,
and archives from GitHub are not supported yet because they wrap the app in a folder.

## How it fits together

```
app/            pages and server actions
messages/       every text the portal shows, in English and Korean
lib/i18n/       choosing the language, and stored text as a message key
lib/trace/      records steps and times; only facts on its list are kept
lib/review/     the review engine: no database or framework code
lib/server/     session, database and workflow
lib/deploy/     the deployer: checks, steps and the Amplify calls
lib/platform/   agent gateway and trace interfaces (stubs)
migrations/     schema, access policies and triggers
samples/        the demo app, vulnerable and fixed
infra/          IAM policies, the deployer Lambda and its setup script
```

- **An approval covers exact bytes.** Each submission is stored with its SHA-256, the review reads the
  stored copy, and the decision records the hash. A changed app is a new version with a new review.
- **The browser cannot write.** Signed-in users have read access only, filtered by row level security.
  All writes go through server code.
- **Nobody approves their own app.** The server checks it, and a database trigger checks it again.
- **The audit log is append-only and hash-chained.** Each entry is written in the same transaction as
  the change it describes. A database administrator could still remove the triggers, so this makes
  tampering visible rather than impossible.
- **The AI step can only add findings.** Detected secrets are masked before it sees any source. It
  cannot remove a finding or lower the score, so text in the source cannot talk it into a pass.
- **A failed AI review is shown as failed.** It adds a finding instead of passing quietly.

## Scoring

Critical 40, high 20, medium 8, low 2. More findings from the same rule count a quarter each. The points
are multiplied by data level: public 0.8, internal 1, confidential 1.25, restricted 1.5. The total
is capped at 100. Each finding shows its own points.

## Known limits

- Every deployed app shares one minimal role, so apps can write to each other's log groups.
- The deployer connects to the portal's database as the table owner, like the portal does.
- The checks match patterns. They catch common mistakes and miss others, so a person always decides.
- The review runs inside the web request. A real model call should move to a background job;
  `reviewSubmission` takes only a submission ID for that reason.
- Private repositories are not supported. Archives are limited to 4 MB.
- Archives are kept in PostgreSQL. Larger use should move them to Amazon S3.
- Roles are assigned in the `members` table. There is no screen for it yet.

## Turning on Amazon Bedrock

On 2026-12-17 Haiku 5.5 and Sonnet 5.5 each reviewed the three sample apps from a script. Both found the
planted mistake in `samples/leave-requests`, and neither reported anything critical in `payroll-fixed`. One
review cost about $0.002 with Haiku and $0.014 with Sonnet, for apps of about 2 KB. The local portal has
reviewed one of them with Sonnet. An account has to send Anthropic's use case form first. Each review is billed to the AWS
account, so the stub is used unless the server has these variables:

| Variable | Value |
|---|---|
| `AI_REVIEWER` | `bedrock` |
| `BEDROCK_REGION` | the model's Region |
| `BEDROCK_MODEL_ID` or `AI_MODEL_ID` | `jp.anthropic.claude-sonnet-5-5`, `jp.anthropic.claude-haiku-5-5` or `jp.anthropic.claude-opus-5-5`. A model without a price in `lib/review/ai/price.ts` is refused |
| `AI_REVIEW_MAX_USD` | the most one review may cost, 0.35 by default |
| `AI_DAILY_MAX_USD` | the most all reviews may cost in 24 hours, 2 by default |
| `AI_TIMEOUT_SECONDS` | 50 by default, because the review still runs inside a 60-second web request |

How the limits work:

- The source is cut to what `AI_REVIEW_MAX_USD` pays for, counting every byte as a token and the whole
  answer as used. Files left out are listed in a finding.
- Before a call, its highest cost is reserved in the `ai_calls` table, and replaced by the estimated cost
  afterwards. A call that never reports back stays counted in full. Each review calls the model once, without retries.
- The figures come from the AWS Price List of 2026-12-17. They are estimates, and the AWS bill is what counts.

If the AI step fails, the review says why in its trace, adds a finding, and can be run again without
submitting the source again. A suggested edit is shown only if the code it replaces is in the file word
for word, and is labelled as not tested.

To compare models on the sample apps, first see the most it can cost. This calls nothing:

```bash
npm run review:samples -- --model jp.anthropic.claude-sonnet-5-5
```

Adding `--pay` makes the calls and is billed. It keeps the limit for one review, not the daily one.
`samples/leave-requests` has a mistake that the static checks do not find: any signed-in employee can
read anyone's request.
