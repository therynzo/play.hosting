#!/usr/bin/env bash
# Usage: sudo bash uninstall.sh [--path=/var/www/pterodactyl]
set -euo pipefail
PANEL=/var/www/pterodactyl
for arg in "$@"; do case "$arg" in --path=*) PANEL="${arg#*=}" ;; esac; done
USER_="$(stat -c '%U' "$PANEL/storage")"
art() { if [[ $(id -u) -eq 0 && $USER_ != root ]]; then sudo -u "$USER_" php "$PANEL/artisan" "$@"; else php "$PANEL/artisan" "$@"; fi; }
art p:theme:reset || true
for id in play-hosting play-hosting-extras; do art p:extension:disable "$id" || true; echo yes | art p:extension:remove "$id" || true; done
echo "Removed."
