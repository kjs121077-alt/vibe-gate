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

## Built with AWS Amplify

Vibe Gate uses Next.js and AWS Amplify Gen 3 for hosting, sign-in, and the PostgreSQL-backed portal. The AWS Agent Toolkit's Amplify skill guided the local full-stack setup, database migrations, role-based access policies, and preview deployment.

The **public preview** uses rules for security review and simulates deployment. The **local implementation** has been tested with Amazon Bedrock for AI review. An AWS Lambda integration for real deployment with IAM Identity Center is included. Identity Center access was tested on a separate app, and the portal-driven cloud deployment still needs end-to-end verification.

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
