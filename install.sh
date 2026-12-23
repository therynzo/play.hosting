#!/usr/bin/env bash
# Play.Hosting theme for Pterodactyl Panel 2.0  |  Official reCreate By TheRynzo
# Usage: sudo bash install.sh [--path=/var/www/pterodactyl] [--no-anim]
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
PANEL=/var/www/pterodactyl
ANIM=1
[[ -t 1 ]] || ANIM=0
for arg in "$@"; do
  case "$arg" in
    --path=*) PANEL="${arg#*=}" ;;
    --no-anim) ANIM=0 ;;
  esac
done

# ---------- colours ----------
if [[ -t 1 ]]; then
  c() { printf '\e[38;5;%sm' "$1"; }
  R=$'\e[0m'; B=$'\e[1m'
  PINK=$(c 218); LAV=$(c 183); BLUE=$(c 111); SKY=$(c 147); GREEN=$(c 151); YEL=$(c 223); RED=$(c 211); GREY=$(c 60); FG=$(c 189)
else
  R=; B=; PINK=; LAV=; BLUE=; SKY=; GREEN=; YEL=; RED=; GREY=; FG=
fi
nap() { [[ $ANIM -eq 1 ]] && sleep "$1" || true; }

# ---------- system facts ----------
OS="$( (. /etc/os-release && echo "$PRETTY_NAME") 2>/dev/null || uname -s) $(uname -m)"
HOSTN="$(hostname 2>/dev/null || echo server)"
SHL="bash ${BASH_VERSION%%(*}"
TRM="${TERM:-unknown}"
UP="$(awk '{d=int($1/86400);h=int($1%86400/3600);m=int($1%3600/60);printf "%d days, %d hours, %d mins",d,h,m}' /proc/uptime 2>/dev/null || echo unknown)"
CPU="$(awk -F': ' '/model name/{print $2; exit}' /proc/cpuinfo 2>/dev/null || true)"; CPU="${CPU:-$(uname -p)}"
CORES="$(nproc 2>/dev/null || echo 1)"
GPU="$(lspci 2>/dev/null | awk -F': ' '/VGA|3D controller/{print $2; exit}' || true)"; GPU="${GPU:-none (server)}"
LOAD="$(awk -v n="$CORES" '{p=int($1*100/n); print (p>100?100:p)}' /proc/loadavg 2>/dev/null || echo 0)"
read -r MT MA ST SF < <(awk '/^MemTotal/{t=$2}/^MemAvailable/{a=$2}/^SwapTotal/{s=$2}/^SwapFree/{f=$2}END{print t+0,a+0,s+0,f+0}' /proc/meminfo 2>/dev/null || echo "0 0 0 0")
read -r DT DU < <(df -Pk / | awk 'NR==2{print $2,$3}')
gib() { awk -v k="$1" 'BEGIN{printf "%.2f GiB", k/1048576}'; }
pct() { [[ $2 -gt 0 ]] && echo $(( $1 * 100 / $2 )) || echo 0; }

bar() { # percent
  local p=$1 n i out="" col=$GREEN
  n=$(( (p * 14 + 50) / 100 ))
  (( p >= 80 )) && col=$RED
  (( p >= 50 && p < 80 )) && col=$YEL
  for ((i = 0; i < 14; i++)); do
    if ((i < n)); then out+="${GREEN}■"; else out+="${GREY}■"; fi
  done
  printf '%s %s%3d%%%s' "$out" "$col" "$p" "$R"
}

# ---------- cat + panels ----------
CAT=(
  "  ${LAV}▄▄              ▄▄"
  "  ${LAV}█▓█▄          ▄█▓█"
  "  ${LAV}█▓▓▓█▄▄▄▄▄▄▄▄█▓▓▓█"
  "  ${LAV}█▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀█"
  "  ${SKY}█                ${PINK}█"
  "  ${SKY}█  ${PINK}▄██▄    ▄██▄  ${PINK}█"
  "  ${SKY}█  ${PINK}████    ████  ${PINK}█"
  " ${BLUE}══  ${PINK}▀██▀ ${SKY}▄▄ ${PINK}▀██▀  ${BLUE}══"
  " ${BLUE}══     ${FG}╰─╯╰─╯     ${BLUE}══"
  "  ${BLUE}▀▄              ▄▀"
  "    ${BLUE}▀▀▀▀▀▀▀▀▀▀▀▀▀▀"
)

COLS=$(tput cols 2>/dev/null || echo 80)
if (( COLS >= 100 )); then LEFT=27; else LEFT=1; fi
WIDE=$(( COLS - LEFT - 1 )); (( WIDE > 68 )) && WIDE=68; (( WIDE < 46 )) && WIDE=46
END=$(( LEFT + WIDE ))
ROW=0

line() { # prints one row: the next cat line, then the given panel text
  if (( LEFT > 1 )); then printf '%s%s' "${CAT[ROW]:-}" "$R"; printf '\e[%dG' "$LEFT"; fi
  printf '%b\n' "$1"
  ROW=$((ROW + 1)); nap 0.04
}
rule() { local i s=""; for ((i = 0; i < $1; i++)); do s+="─"; done; printf '%s' "$s"; }
# The icon is counted as one column here, so the result does not depend on the server's locale.
top() { line "${GREY}╭─ ${3}${1} ${2}${R} ${GREY}$(rule $((WIDE - ${#2} - 7)))╮${R}"; }
bottom() { line "${GREY}╰$(rule $((WIDE - 2)))╯${R}"; }
item() { # icon label value
  local max=$((WIDE - 14)) v="$3"
  [[ $v == *$'\e'* ]] || v="${v:0:max}"
  line "${GREY}│${R} ${4}${1} ${B}$(printf '%-7s' "$2")${R}${FG}${v}${R}\e[$((END - 1))G${GREY}│${R}"
}

banner() {
  [[ -t 1 ]] && clear 2>/dev/null || true
  echo
  top "●" "System" "$BLUE"
  item "▪" "OS"     "$OS"    "$BLUE"
  item "▪" "HOST"   "$HOSTN" "$BLUE"
  item "▪" "SHELL"  "$SHL"   "$BLUE"
  item "▪" "TERM"   "$TRM"   "$BLUE"
  item "▪" "UPTIME" "$UP"    "$BLUE"
  bottom
  top "◉" "Hardware" "$LAV"
  item "◆" "CPU"  "${CORES}x ${CPU}" "$LAV"
  item "◆" "GPU"  "$GPU" "$LAV"
  item "◆" "LOAD" "$(printf '%-23s' '')$(bar "$LOAD")" "$LAV"
  item "◆" "RAM"  "$(printf '%-23s' "$(gib $((MT - MA))) / $(gib "$MT")")$(bar "$(pct $((MT - MA)) "$MT")")" "$LAV"
  item "◆" "SWAP" "$(printf '%-23s' "$(gib $((ST - SF))) / $(gib "$ST")")$(bar "$(pct $((ST - SF)) "$ST")")" "$LAV"
  item "◆" "DISK" "$(printf '%-23s' "$(gib "$DU") / $(gib "$DT")")$(bar "$(pct "$DU" "$DT")")" "$LAV"
  bottom
  echo
  if (( LEFT > 1 )); then printf '\e[%dG' "$LEFT"; fi
  local col
  for col in "$GREY" "$FG" "$(printf '\e[38;5;116m')" "$PINK" "$BLUE" "$YEL" "$GREEN" "$RED"; do
    [[ -t 1 ]] && printf '%s● %s' "$col" "$R"; nap 0.05
  done
  echo; echo
  local msg="✦ Play.Hosting  ·  Official reCreate By TheRynzo ✦" i
  printf '  %s%s' "$B" "$PINK"
  for ((i = 0; i < ${#msg}; i++)); do printf '%s' "${msg:i:1}"; nap 0.015; done
  printf '%s\n\n' "$R"
}

# ---------- steps with a spinner ----------
TMP="$(mktemp -d)"; LOG="$TMP/step.log"
cleanup() { [[ -t 1 ]] && printf '\e[?25h'; rm -rf "$TMP"; }
trap cleanup EXIT
trap 'exit 130' INT TERM
TOTAL=6; STEP=0

fail() { printf '  %s✗ %s%s\n' "$RED" "$1" "$R" >&2; exit 1; }
run() { # "title" command...
  local title="$1" frames=(⠋ ⠙ ⠹ ⠸ ⠼ ⠴ ⠦ ⠧ ⠇ ⠏) i=0 pid; shift
  STEP=$((STEP + 1))
  ( "$@" ) >"$LOG" 2>&1 &
  pid=$!
  if [[ $ANIM -eq 1 ]]; then
    printf '\e[?25l'
    while kill -0 "$pid" 2>/dev/null; do
      printf '\r  %s%s%s %s[%d/%d]%s %s' "$PINK" "${frames[i++ % 10]}" "$R" "$GREY" "$STEP" "$TOTAL" "$R" "$title"
      sleep 0.08
    done
    printf '\r\e[2K'
  fi
  if wait "$pid"; then
    printf '  %s✓%s %s[%d/%d]%s %s\n' "$GREEN" "$R" "$GREY" "$STEP" "$TOTAL" "$R" "$title"
  else
    printf '  %s✗ %s failed:%s\n' "$RED" "$title" "$R"
    tail -n 20 "$LOG"
    exit 1
  fi
}

art() {
  if [[ $(id -u) -eq 0 && $USER_ != root ]]; then
    sudo -u "$USER_" php "$PANEL/artisan" "$@"
  else
    php "$PANEL/artisan" "$@"
  fi
}

check_files() {
  # Works next to the .pteroext files, or next to the release .zip.
  if compgen -G "$HERE/*.pteroext" >/dev/null; then
    cp "$HERE"/*.pteroext "$TMP/"
  else
    local zip="$HERE/play-hosting-pterodactyl-theme.zip"
    [[ -f $zip ]] || { echo "No .pteroext files or $zip found."; return 1; }
    command -v unzip >/dev/null || { echo "Please install unzip first."; return 1; }
    unzip -q -j "$zip" '*.pteroext' -d "$TMP"
  fi
  chmod -R a+rX "$TMP"
}

clean_old() {
  local f
  for f in "$PANEL/resources/views/templates/wrapper.blade.php" "$PANEL/resources/views/templates/auth/core.blade.php"; do
    [[ -f $f ]] || continue
    if grep -qE 'PLAY\.HOSTING|playhosting' "$f"; then
      cp "$f" "$f.before-play-hosting-4"
      sed -i '/<!-- PLAY\.HOSTING THEME START -->/,/<!-- PLAY\.HOSTING THEME END -->/d; /playhosting/d' "$f"
    fi
  done
  rm -rf "$PANEL/public/assets/theme" "$PANEL/public/themes/playhosting"
  rm -f "$PANEL/public/assets/theme.css" "$PANEL/public/assets/playhosting-sidebar.js"
}

install_ext() { art p:extension:install "$TMP"/"$1"-[0-9]*.pteroext --replace --enable; }
activate() { art p:theme:activate play-hosting; art view:clear; }

# Files made as root stop the panel writing its cache, so hand them back to the web user.
fix_owner() {
  [[ $(id -u) -eq 0 ]] || return 0
  local web
  web="$(stat -c '%U' "$PANEL/public")"
  if [[ $web == root ]] && id www-data >/dev/null 2>&1; then web=www-data; fi
  [[ $web == root ]] || chown -R "$web:" "$PANEL/storage" "$PANEL/bootstrap/cache"
}

banner
[[ -f "$PANEL/artisan" ]] || fail "No panel at $PANEL (use --path=...)"
command -v php >/dev/null || fail "PHP was not found"
grep -qE "'version' => '(2\.|canary)" "$PANEL/config/app.php" || printf '  %s! This does not look like Panel 2.x%s\n' "$YEL" "$R"
USER_="$(stat -c '%U' "$PANEL/storage")"

run "Checking theme files"            check_files
run "Removing old theme leftovers"    clean_old
run "Installing Play.Hosting theme"   install_ext play-hosting
run "Installing Play.Hosting extras"  install_ext play-hosting-extras
run "Activating the theme"            activate
run "Fixing folder permissions"       fix_owner

printf '\n  %s%s✔ Done!%s Press Ctrl + Shift + R in your browser.\n' "$B" "$GREEN" "$R"
printf '  %sOfficial reCreate By TheRynzo%s\n\n' "$LAV" "$R"
