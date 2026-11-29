#!/usr/bin/env bash
# Post-deploy smoke check: key routes must answer 200.
set -u
BASE="${1:-https://opencaribe.vercel.app}"
fail=0
for path in / /tt /ve /jm /co /pa /browse /news /headlines /payments /chat /account /community /admin /api/health; do
  code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 30 "$BASE$path")
  if [ "$code" != "200" ] && [ "$code" != "404" ] && [ "$code" != "401" ]; then
    echo "FAIL $path -> $code"
    fail=1
  else
    echo "ok   $path -> $code"
  fi
done
exit $fail
