#!/usr/bin/env bash
# Play.Hosting theme + extras for Pterodactyl Panel 2.0.  Usage: sudo bash install.sh [--path=/var/www/pterodactyl]
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
PANEL=/var/www/pterodactyl
for arg in "$@"; do case "$arg" in --path=*) PANEL="${arg#*=}" ;; esac; done
[[ -f "$PANEL/artisan" ]] || { echo "No panel at $PANEL (use --path=...)"; exit 1; }
grep -qE "'version' => '(2\.|canary)" "$PANEL/config/app.php" || echo "Warning: this does not look like Panel 2.x."
USER_="$(stat -c '%U' "$PANEL/storage")"
art() { if [[ $(id -u) -eq 0 && $USER_ != root ]]; then sudo -u "$USER_" php "$PANEL/artisan" "$@"; else php "$PANEL/artisan" "$@"; fi; }

echo "Removing leftovers of the old theme (injected top bar and sidebar)..."
for f in "$PANEL/resources/views/templates/wrapper.blade.php" "$PANEL/resources/views/templates/auth/core.blade.php"; do
  [[ -f $f ]] || continue
  if grep -qE 'PLAY\.HOSTING|playhosting' "$f"; then
    cp "$f" "$f.before-play-hosting-4"
    sed -i '/<!-- PLAY\.HOSTING THEME START -->/,/<!-- PLAY\.HOSTING THEME END -->/d; /playhosting/d' "$f"
  fi
done
rm -rf "$PANEL/public/assets/theme" "$PANEL/public/themes/playhosting"
rm -f "$PANEL/public/assets/theme.css" "$PANEL/public/assets/playhosting-sidebar.js"

TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
cp "$HERE"/*.pteroext "$TMP/"; chmod -R a+rX "$TMP"
for id in play-hosting play-hosting-extras; do
  art p:extension:install "$TMP"/$id-[0-9]*.pteroext --replace --enable
done
art p:theme:activate play-hosting
art view:clear
# Files made as root stop the panel writing its cache, so hand them back to the web user.
if [[ $(id -u) -eq 0 ]]; then
  WEB="$(stat -c '%U' "$PANEL/public")"
  [[ $WEB == root ]] && id www-data >/dev/null 2>&1 && WEB=www-data
  [[ $WEB != root ]] && chown -R "$WEB:" "$PANEL/storage" "$PANEL/bootstrap/cache"
fi
echo "Done. Hard-refresh the browser (Ctrl+Shift+R)."
