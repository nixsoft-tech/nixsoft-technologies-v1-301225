#!/usr/bin/env bash
# Install (or update) the systemd timer that runs scripts/blog-rebuild-watch.sh
# every 10 minutes, so new and edited WordPress posts reach the site without
# a manual deploy.
#
# Run once on the server, from the repo checkout, the same way you deploy
# (as root, or as a user with sudo):
#   bash scripts/install-blog-rebuild-timer.sh
#
# The timer runs as the owner of the checkout, so it deploys as the same user
# as a manual deploy (same git ownership, same IndexNow record).
#
# Check it:  systemctl list-timers nixsoft-blog-rebuild.timer
# Logs:      journalctl -u nixsoft-blog-rebuild --since today
# Pause it:  systemctl disable --now nixsoft-blog-rebuild.timer
set -euo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
RUN_AS="$(stat -c %U "$REPO")"
SUDO=""
[ "$(id -u)" = 0 ] || SUDO=sudo

if ! sudo -u "$RUN_AS" docker info >/dev/null 2>&1; then
  echo "$RUN_AS (owner of $REPO) can't run docker, so the timer couldn't deploy. Fix that first." >&2
  exit 1
fi

$SUDO tee /etc/systemd/system/nixsoft-blog-rebuild.service >/dev/null <<EOF
[Unit]
Description=Rebuild nixsoftech.in when WordPress posts change
Wants=network-online.target
After=network-online.target docker.service

[Service]
Type=oneshot
User=$RUN_AS
WorkingDirectory=$REPO
ExecStart=/bin/bash $REPO/scripts/blog-rebuild-watch.sh
TimeoutStartSec=30min
Nice=10
EOF

$SUDO tee /etc/systemd/system/nixsoft-blog-rebuild.timer >/dev/null <<EOF
[Unit]
Description=Check WordPress for post changes every 10 minutes

[Timer]
OnCalendar=*:0/10
RandomizedDelaySec=30s

[Install]
WantedBy=timers.target
EOF

$SUDO systemctl daemon-reload
$SUDO systemctl enable --now nixsoft-blog-rebuild.timer
echo
systemctl list-timers nixsoft-blog-rebuild.timer --no-pager
echo
echo "Installed; it runs as $RUN_AS. The first run rebuilds the website once and records the current posts;"
echo "after that it rebuilds only when posts change. Logs: journalctl -u nixsoft-blog-rebuild --since today"
