# Vibe Gate

Vibe Gate reviews AI-built internal apps before they ship. Developers submit a version of an app, security reviewers decide whether to approve it, and operators can trace what happened at each step.

**[Open the live Amplify preview](https://preview-mpjz--vibe-gate.amplify.app/)** · **AWS Amplify Your Ideas** · **Workplace Efficiency**

The public home includes a sample payroll review. Compare the rejected and approved versions to see how the findings and risk score changed. The private portal requires an invited account.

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
