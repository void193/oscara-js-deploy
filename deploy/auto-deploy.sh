#!/usr/bin/env bash
# Auto-deploy for the oscara-js site: run this on a schedule (via cron) and
# it checks GitHub for new commits on master, and if there are any, pulls,
# rebuilds, and restarts the app. Nothing to expose, no webhook, no SSH keys
# in GitHub — just a periodic check from inside the server itself.
#
# ONE-TIME SETUP (as whichever user owns/runs this site):
#   1. Edit the "restart the app" section below to match how this site is
#      actually run (pm2 / systemd / CloudPanel) — see the three commented
#      options, uncomment the one that applies, fill in the real name.
#   2. Make it executable:
#        chmod +x deploy/auto-deploy.sh
#   3. Add it to cron (checks every 2 minutes):
#        crontab -e
#      then add this line (adjust the path to wherever this repo actually
#      lives on the server):
#        */2 * * * * /home/YOUR_SITE_USER/htdocs/ojaskaraabuilders.com/deploy/auto-deploy.sh >> /home/YOUR_SITE_USER/htdocs/ojaskaraabuilders.com/deploy/deploy.log 2>&1
#
# That's it — every push to master on GitHub is live within ~2 minutes,
# with no further action needed. Check deploy/deploy.log to see its history
# / debug a failed deploy.

set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_DIR"

git fetch origin master --quiet

LOCAL="$(git rev-parse HEAD)"
REMOTE="$(git rev-parse origin/master)"

if [ "$LOCAL" = "$REMOTE" ]; then
  exit 0  # already up to date, nothing to do
fi

echo "[$(date -Is)] New commit(s) found: $LOCAL -> $REMOTE. Deploying..."

git pull origin master
npm install
npx prisma generate --schema=backend/prisma/schema.prisma
npm run build

# --- Restart the app — uncomment ONE of these and fill in the real name ---
# pm2 restart oscara-js
# sudo systemctl restart oscara-js
# CloudPanel's own Node.js site type restarts itself on its own schedule, or
# via the "Restart App" button/API in the CloudPanel UI for this site — if
# that's how this is hosted, ask whoever manages CloudPanel access for the
# equivalent CLI command (or a way to trigger it from a script like this).

echo "[$(date -Is)] Deploy complete: now at $(git rev-parse HEAD)."
