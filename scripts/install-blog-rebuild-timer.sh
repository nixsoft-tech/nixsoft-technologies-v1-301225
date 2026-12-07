#!/usr/bin/env bash
# Install (or update) the systemd timer that runs scripts/blog-rebuild-watch.sh
# every 10 minutes, so new and edited WordPress posts reach the site without
# a manual deploy.
#
# Run once on the server, from the repo checkout, as the deploy user
# (ec2-user, not root; it asks for sudo to write the systemd units):
#   bash scripts/install-blog-rebuild-timer.sh
#
# Check it:  systemctl list-timers nixsoft-blog-rebuild.timer
# Logs:      journalctl -u nixsoft-blog-rebuild --since today
# Pause it:  sudo systemctl disable --now nixsoft-blog-rebuild.timer
set -euo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
RUN_AS="$(id -un)"

if [ "$RUN_AS" = root ]; then
  echo "Run this as the deploy user (ec2-user), not as root." >&2
  exit 1
fi
if ! docker info >/dev/null 2>&1; then
  echo "$RUN_AS can't run docker without sudo, so the timer couldn't deploy. Fix that first." >&2
  exit 1
fi

sudo tee /etc/systemd/system/nixsoft-blog-rebuild.service >/dev/null <<EOF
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

sudo tee /etc/systemd/system/nixsoft-blog-rebuild.timer >/dev/null <<EOF
[Unit]
Description=Check WordPress for post changes every 10 minutes

[Timer]
OnCalendar=*:0/10
RandomizedDelaySec=30s

[Install]
WantedBy=timers.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now nixsoft-blog-rebuild.timer
echo
systemctl list-timers nixsoft-blog-rebuild.timer --no-pager
echo
echo "Installed. The first run rebuilds the website once and records the current posts;"
echo "after that it rebuilds only when posts change. Logs: journalctl -u nixsoft-blog-rebuild --since today"
