#!/usr/bin/env bash
# Creates the demo accounts that are not in the file yet on the deployed PREVIEW environment. Never touches production.
# Needs AWS_PROFILE and AWS_REGION. Passwords are random and go to a git-ignored file.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${AWS_PROFILE:?set AWS_PROFILE}" "${AWS_REGION:?set AWS_REGION}"
out=.secrets/demo-accounts-preview.txt
umask 077
touch "$out"

add() {
  local role=$1 email=$2 name=$3 password
  grep -q "	$email	" "$out" && return 0
  password=$(openssl rand -hex 12)
  printf %s "$password" | aws amplifygen3 backend user create --env preview --email "$email" --name "$name" --email-verified --output json > /dev/null
  printf '%s\t%s\t%s\n' "$role" "$email" "$password" >> "$out"
  aws amplifygen3 db query --env preview \
    "insert into public.members (user_id, email, display_name, role) select id, email, '$name', '$role' from auth.\"user\" where email = '$email' on conflict (user_id) do nothing"
}
add developer dana.developer@example.com "Dana Kim"
add reviewer riley.reviewer@example.com "Riley Park"
add operator oli.operator@example.com "Oli Choi"
echo "Demo accounts are ready. Sign-in details: $out"
