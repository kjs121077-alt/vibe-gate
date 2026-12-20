# Vibe Gate

Vibe Gate helps employees practice **safe vibe coding within their company's governance**. Employees can use AI coding tools to build internal apps, then take the app through security review, human approval, and a controlled release.

**AWS Amplify Your Ideas** · **Workplace Efficiency**

[Try the payroll app demo without signing in](https://preview-mpjz--vibe-gate.amplify.app/demo) · [Open the Amplify preview](https://preview-mpjz--vibe-gate.amplify.app/)

## Background

An employee who knows a business process can now use AI to build a useful tool in an afternoon. Consider a payroll specialist who builds an app so colleagues can look up their pay. The screen works with test data, but the generated code might put a cloud credential in the source or let anyone export payroll records. Once the link is shared, a working prototype can become an internal tool that handles sensitive data before anyone has reviewed its access controls.

Each team has a different question. The employee needs to know what to fix. The security reviewer needs to see which version was checked, what risks remain, and why it was approved. The operator needs to see which step failed without needing access to the app's source or payroll records.

## Purpose

Vibe Gate gives employees a clear path from AI-built prototype to a release their company can approve. Review findings tell the employee what needs to change. A separate security reviewer records the decision, and the deployment workflow checks that the code still matches the approved version before release. An approval applies to that version of the app, so a later edit needs its own approval. Operators can follow the review and deployment steps in the portal.

```mermaid
flowchart LR
    Build["Build with AI"] --> Submit["Submit a version"]
    Submit --> Scan["Check for security issues"]
    Scan --> Review{"Security reviewer decides"}
    Review -->|Changes required| Fix["Fix the findings"]
    Fix --> Submit
    Review -->|Approved| Release["Release the approved version"]
```

The [public payroll demo](https://preview-mpjz--vibe-gate.amplify.app/demo) lets you take both roles. Reject the original version, submit the prepared fix, and approve the revised version after its risk score drops from 100 to 0. The demo uses sample results and shows the decision history as you go.

## What you can do

- **Submit and review.** Upload a ZIP or submit a public GitHub repository. See security findings, suggested fixes, and a risk score for the submitted version.
- **Approve with accountability.** A separate reviewer records a decision and its reason. An audit log records decisions against the submitted source.
- **Inspect deployment and operations.** The deployment workflow checks approval and source integrity. Operators can inspect review and deployment traces for timing and failures.

## How Amplify supports safe releases

AWS Amplify Gen 3 hosts the Next.js public demo and the signed-in portal, including authentication and a PostgreSQL backend. That makes it possible to give judges a public walkthrough while enforcing different permissions for developers, reviewers, and operators in the real workflow.

| Governance need | How Vibe Gate handles it |
| --- | --- |
| **Find issues employees can fix** | Rule-based checks flag issues such as embedded credentials and missing authentication, with a file location and suggested fix. The optional Amazon Bedrock review adds findings after detected secrets are masked. The approval decision belongs to a human reviewer. |
| **Keep approvals tied to the right version** | The portal stores a snapshot of each submission and records its SHA-256 digest with the review and approval. A separate reviewer must approve the version. The deployer checks the digest again before release, so an earlier approval cannot carry over to changed code. |
| **Limit access and keep decisions traceable** | PostgreSQL row-level policies restrict what each role can read. The audit log records who made each decision and why. Operators can inspect the review and deployment steps, including timing and failures. |

The AWS Agent Toolkit's Amplify skill guided the local full-stack setup, database migrations, role-based access policies, and preview deployment. [Toolkit setup](docs/evidence/01-agent-toolkit-install.md) · [How the Amplify skill shaped the build](docs/evidence/02-amplify-skill-portal-build.md)

### What reviewers can verify

- **Live Amplify preview** — Try rejection, resubmission, and approval without an account. The walkthrough uses sample results. The signed-in preview runs rule-based review and simulates approved-app deployment. [Public demo](https://preview-mpjz--vibe-gate.amplify.app/demo) · [Preview deployment record](docs/evidence/13-preview-deploy-demo-architecture.md)
- **Real Bedrock review** — The local portal has run a live model review and displayed its findings and suggested fixes. [Bedrock test record](docs/evidence/09-bedrock-first-calls.md)
- **Cloud release and access checks** — A separate Amplify test app confirmed login enforcement with IAM Identity Center. The deployer is designed to verify access control before publishing approved source. The complete portal-to-AWS release path still needs an end-to-end run. [Access-control test](docs/evidence/11-identity-center-test.md) · [Deployer implementation status](docs/evidence/12-deploy-identity-center-local.md)

## Run locally

Prerequisites are Node.js 22.12 or later, Docker, and the AWS CLI with Amplify Gen 3 support.

```bash
cd portal
npm ci
aws amplifygen3 local run
```

With the local stack running, open another terminal:

```bash
cd portal
npm run seed:demo
npm run samples
```

Open the URL printed by Amplify. The seed script writes local demo sign-in details to the ignored file `portal/.secrets/demo-accounts.txt`. The sample payroll apps let you try rejection, resubmission, and approval. Use them on the local stack.

Run `npm test`, `npm run typecheck`, and `npm run lint` from `portal/`. See the [portal guide](portal/README.md) for the sample walkthrough, roles, deployment setup, and optional Bedrock configuration.

## License

Vibe Gate source code is released under the [MIT License](LICENSE). Third-party assets and dependencies retain their own terms. See the [AWS architecture icons notice](portal/public/aws/README.md).
