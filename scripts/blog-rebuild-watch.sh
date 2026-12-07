#!/usr/bin/env bash
# Rebuild the website when WordPress posts change.
#
# The blog pages, /blog, /newsletter, the sitemap and the RSS feeds are
# prerendered when the app image is built, so a post published, edited or
# unpublished in WordPress only shows on the site after a rebuild. This
# script is run every 10 minutes by a systemd timer (install it with
# scripts/install-blog-rebuild-timer.sh). Each run:
#
#   1. Downloads the same post list the app build snapshots (Dockerfile:
#      ADD .../posts?per_page=100) and hashes it.
#   2. If the hash matches the last successful automatic rebuild, exits
#      quietly: nothing to do.
#   3. Otherwise runs `scripts/deploy.sh app` (build, nginx test, switch,
#      health checks, IndexNow) and records the hash.
#
# It never runs git pull: it rebuilds the code that is already checked out
# on the server, so code changes still go live only with a manual deploy.
# If WordPress can't be reached it does nothing. If a rebuild fails, the
# live site is left as it was and the same posts are retried after
# RETRY_AFTER_MIN minutes (a newer change is tried at the next run).
#
# Logs: journalctl -u nixsoft-blog-rebuild --since today
# Run by hand: bash scripts/blog-rebuild-watch.sh
set -euo pipefail

cd "$(dirname "$0")/.."
WP_POSTS_URL="${WP_POSTS_URL:-https://blog.nixsoftech.in/wp-json/wp/v2/posts?per_page=100}"
STATE_DIR="${STATE_DIR:-$HOME/.nixsoft-blog-rebuild}"
RETRY_AFTER_MIN="${RETRY_AFTER_MIN:-60}"

mkdir -p "$STATE_DIR"
built="$STATE_DIR/built"   # hash of the posts in the last automatic rebuild
failed="$STATE_DIR/failed" # hash whose rebuild last failed

body=$(mktemp)
trap 'rm -f "$body"' EXIT
if ! curl -fsS --max-time 30 -A "nixsoft-blog-rebuild/1.0" -o "$body" "$WP_POSTS_URL" \
   || [ "$(head -c 1 "$body")" != "[" ]; then
  echo "WordPress post list not available; trying again at the next run."
  exit 0
fi
hash=$(sha256sum "$body" | cut -c1-16)

[ "$hash" = "$(cat "$built" 2>/dev/null || true)" ] && exit 0

if [ "$hash" = "$(cat "$failed" 2>/dev/null || true)" ] \
   && [ -n "$(find "$failed" -mmin -"$RETRY_AFTER_MIN" 2>/dev/null)" ]; then
  echo "Posts changed ($hash), but rebuilding them failed less than $RETRY_AFTER_MIN minutes ago; waiting."
  exit 0
fi

echo "Blog posts changed ($hash); rebuilding the website."
if bash scripts/deploy.sh app; then
  echo "$hash" > "$built"
  rm -f "$failed"
  echo "Automatic rebuild finished."
else
  echo "$hash" > "$failed"
  echo "AUTOMATIC REBUILD FAILED. The live site is unchanged. It will be retried in $RETRY_AFTER_MIN minutes; to retry now: bash scripts/deploy.sh app" >&2
  exit 1
fi
