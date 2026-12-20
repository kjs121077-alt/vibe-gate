#!/usr/bin/env bash
# Creates what the deploy button needs: two IAM roles, a log group and the deployer Lambda.
# Then lets the PREVIEW portal start that Lambda. Who may open deployed apps is an IAM Identity Center
# group, which has to exist already.
# Stops at the first error. Needs AWS_PROFILE, AWS_REGION and EXPECTED_ACCOUNT.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${AWS_PROFILE:?}" "${AWS_REGION:?}" "${EXPECTED_ACCOUNT:?}"
account=$(aws sts get-caller-identity --query Account --output text)
[ "$account" = "$EXPECTED_ACCOUNT" ] || { echo "Wrong account: $account"; exit 1; }
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
render() { sed "s/__ACCOUNT__/$account/g;s/__REGION__/$AWS_REGION/g" "infra/$1.template.json" > "$tmp/$1.json"; echo "file://$tmp/$1.json"; }

echo "1/5 Identity Center group whose members may open deployed apps (it has to exist)"
group_name="${EMPLOYEE_GROUP:-vibe-gate-employees}"
read -r instance store < <(aws sso-admin list-instances --query 'Instances[0].[InstanceArn,IdentityStoreId]' --output text)
[ "$instance" != None ] || { echo "This account has no IAM Identity Center instance in $AWS_REGION"; exit 1; }
group=$(aws identitystore get-group-id --identity-store-id "$store" --query GroupId --output text \
  --alternate-identifier "{\"UniqueAttribute\":{\"AttributePath\":\"displayName\",\"AttributeValue\":\"$group_name\"}}")

echo "2/5 Role for deployed apps"
aws iam create-role --role-name vibe-gate-managed-app --assume-role-policy-document "$(render app-role-trust)" > /dev/null
aws iam put-role-policy --role-name vibe-gate-managed-app --policy-name minimal --policy-document "$(render app-role-permissions)"

echo "3/5 Role and log group for the deployer"
aws iam create-role --role-name vibe-gate-deployer --assume-role-policy-document "$(render deployer-role-trust)" > /dev/null
aws iam put-role-policy --role-name vibe-gate-deployer --policy-name deploy-approved-apps --policy-document "$(render deployer-role-permissions)"
aws logs create-log-group --log-group-name /aws/lambda/vibe-gate-deployer
aws logs put-retention-policy --log-group-name /aws/lambda/vibe-gate-deployer --retention-in-days 30

echo "4/5 Deployer Lambda"
npm run --silent build:deployer
(cd infra/deployer/dist && zip -q "$tmp/deployer.zip" index.js)
aws amplifygen3 branch get --name source-upload --env preview --output json > "$tmp/branch.json"
python3 - "$tmp" "$account" "$AWS_REGION" "$instance" "$group" <<'PY'
import json, sys
tmp, account, region, instance, group = sys.argv[1:]
def find(node):
    if isinstance(node, dict):
        if "DatabaseConnection" in node: return node["DatabaseConnection"]
        node = list(node.values())
    if isinstance(node, list):
        for value in node:
            if (hit := find(value)): return hit
db = find(json.load(open(f"{tmp}/branch.json")))
json.dump({"Variables": {
    "AMPLIFY_BACKEND_BRANCH_ARN": f"arn:aws:amplifygen3:{region}:{account}:app/vibe-gate/environment/preview/branch/source-upload",
    "AMPLIFY_DATABASE_HOST": db["Host"], "AMPLIFY_DATABASE_PORT": str(db["Port"]), "AMPLIFY_DATABASE_NAME": db["DatabaseName"],
    "APP_ROLE_ARN": f"arn:aws:iam::{account}:role/vibe-gate-managed-app", "IDENTITY_CENTER_ARN": instance, "EMPLOYEE_GROUP_ID": group,
}}, open(f"{tmp}/env.json", "w"))
PY
sleep 12 # a new role takes a moment before Lambda can use it
aws lambda create-function --function-name vibe-gate-deployer --runtime nodejs22.x --architectures arm64 --handler index.handler \
  --role "arn:aws:iam::$account:role/vibe-gate-deployer" --timeout 900 --memory-size 512 \
  --zip-file "fileb://$tmp/deployer.zip" --environment "file://$tmp/env.json" > /dev/null
aws lambda wait function-active-v2 --function-name vibe-gate-deployer
aws lambda put-function-event-invoke-config --function-name vibe-gate-deployer --maximum-retry-attempts 0 > /dev/null

echo "5/5 Let the preview portal start the deployer"
aws iam put-role-policy --role-name vibe-gate-preview-amplify --policy-name start-deployer --policy-document "$(render portal-invoke-permissions)"
# 'full' exposes the whole role to the portal's server code. That role holds only its baseline and the line above.
aws amplifygen3 env edit --env preview --role-permissions-mode full
echo "Done. Next: set DEPLOYER_FUNCTION=vibe-gate-deployer on preview, then deploy the portal."
