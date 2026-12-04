#!/usr/bin/env bash
# Grant the "admin" role (bit 1) to a user.
#
#   npm run db:set-admin -- <username>            # remote
#   npm run db:set-admin -- <username> --local    # local dev D1
#
# To revoke, run the UPDATE with `roles = roles & ~2` instead.
set -euo pipefail

USERNAME="${1:-}"
if [ -z "$USERNAME" ]; then
  echo "usage: npm run db:set-admin -- <username> [--local]" >&2
  exit 1
fi

TARGET="${2:-}"
FLAG="--remote"
if [ "$TARGET" = "--local" ]; then
  FLAG="--local"
fi

npx wrangler d1 execute flexical "$FLAG" \
  --command "UPDATE users SET roles = roles | 2 WHERE username_lower = lower('$USERNAME');"
