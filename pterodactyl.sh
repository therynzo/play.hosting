#!/usr/bin/env bash
set -euo pipefail

# Colors
CYAN='\033[0;36m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

# Must run as root
if [[ $EUID -ne 0 ]]; then
   echo -e "${RED}[ERROR] Please run this script as root (use: sudo bash pterodactyl.sh)${NC}"
   exit 1
fi

clear
echo -e "${CYAN}"
cat << "EOF"
 ____  _                      _            _         _   ____    ___  
|  _ \| |_ ___ _ __ ___   __| | __ _  ___| |_ _   _| | |___ \  / _ \ 
| |_) | __/ _ \ '__/ _ \ / _` |/ _` |/ __| __| | | | |   __) || | | |
|  __/| ||  __/ | | (_) | (_| | (_| | (__| |_| |_| | |  / __/ | |_| |
|_|    \__\___|_|  \___/ \__,_|\__,_|\___|\__|\__, |_| |_____(_)___/ 
                                              |___/                  
EOF
echo -e "${NC}"
echo -e "${YELLOW}  Automated Pterodactyl Panel v2.0 Installer & All-in-One Auto-Fixer${NC}"
echo -e "${CYAN}  ------------------------------------------------------------------${NC}"
echo ""

# Interactive Prompts
read -rp "Enter Panel Domain (e.g., panel.example.com): " PANEL_DOMAIN
PANEL_DOMAIN="${PANEL_DOMAIN#http://}"
PANEL_DOMAIN="${PANEL_DOMAIN#https://}"
PANEL_DOMAIN="${PANEL_DOMAIN%/}"

if [[ -z "$PANEL_DOMAIN" ]]; then
    echo -e "${RED}[ERROR] Panel domain cannot be empty.${NC}"
    exit 1
fi

read -rp "Admin Username: " ADMIN_USER
read -rp "Admin Email: " ADMIN_EMAIL
read -rsp "Admin Password: " ADMIN_PASS
echo ""

if [[ -z "$ADMIN_USER" || -z "$ADMIN_EMAIL" || -z "$ADMIN_PASS" ]]; then
    echo -e "${RED}[ERROR] Username, email, and password cannot be empty.${NC}"
    exit 1
fi

echo ""
echo -e "${CYAN}Summary:${NC}"
echo -e "  Panel URL : ${GREEN}https://${PANEL_DOMAIN}${NC}"
echo -e "  Username  : ${GREEN}${ADMIN_USER}${NC}"
echo -e "  Email     : ${GREEN}${ADMIN_EMAIL}${NC}"
echo ""
read -rp "Do you want to continue? (Y/N): " CONFIRM
if [[ ! "$CONFIRM" =~ ^[Yy]$ ]]; then
    echo -e "${YELLOW}Installation cancelled.${NC}"
    exit 0
fi

# Generate DB Password
DB_NAME="panel"
DB_USER="pterodactyl"
DB_PASS="$(openssl rand -base64 18 | tr -dc 'a-zA-Z0-9' | head -c 20)"

echo -e "\n${CYAN}[1/8] Fixing apt repositories & installing dependencies...${NC}"
# Fix unsigned Redis repo GPG error (NO_PUBKEY)
rm -f /etc/apt/sources.list.d/redis*.list
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y software-properties-common curl apt-transport-https ca-certificates gnupg lsb-release tar unzip git openssl mariadb-server redis-server nginx cron

# Add ondrej/php PPA for PHP 8.3
if ! grep -q "ondrej/php" /etc/apt/sources.list /etc/apt/sources.list.d/* 2>/dev/null; then
    add-apt-repository -y ppa:ondrej/php
    apt-get update -y
fi

apt-get install -y php8.3 php8.3-{cli,fpm,common,gd,mysql,mbstring,bcmath,xml,curl,zip,intl}

echo -e "\n${CYAN}[2/8] Installing Composer to /usr/bin/composer...${NC}"
curl -sS https://getcomposer.org/installer | php -- --install-dir=/usr/bin --filename=composer

echo -e "\n${CYAN}[3/8] Starting database & Redis services...${NC}"
systemctl enable --now mariadb redis-server nginx cron

mysql -u root <<EOF
CREATE DATABASE IF NOT EXISTS ${DB_NAME};
CREATE USER IF NOT EXISTS '${DB_USER}'@'127.0.0.1' IDENTIFIED BY '${DB_PASS}';
ALTER USER '${DB_USER}'@'127.0.0.1' IDENTIFIED BY '${DB_PASS}';
GRANT ALL PRIVILEGES ON ${DB_NAME}.* TO '${DB_USER}'@'127.0.0.1' WITH GRANT OPTION;
FLUSH PRIVILEGES;
EOF

echo -e "\n${CYAN}[4/8] Downloading Pterodactyl Panel v2.0...${NC}"
mkdir -p /var/www/pterodactyl
cd /var/www/pterodactyl

if [[ ! -f /var/www/pterodactyl/artisan ]]; then
    curl -Lo panel.tar.gz https://github.com/pterodactyl/panel/releases/latest/download/panel.tar.gz
    tar -xzf panel.tar.gz
    rm -f panel.tar.gz
fi

chmod -R 755 storage/* bootstrap/cache/

echo -e "\n${CYAN}[5/8] Configuring .env (APP_KEY, APP_ENVIRONMENT_ONLY, TRUSTED_PROXIES)...${NC}"
if [[ ! -f .env ]]; then
    cp .env.example .env
fi

set_env() {
    local key="$1"
    local val="$2"
    if grep -q "^${key}=" .env; then
        sed -i "s|^${key}=.*|${key}=${val}|" .env
    else
        echo "${key}=${val}" >> .env
    fi
}

# Generate APP_KEY directly via openssl to avoid MissingAppKeyException on boot
CURRENT_KEY=$(grep '^APP_KEY=' .env | cut -d '=' -f2- || true)
if [[ -z "$CURRENT_KEY" ]]; then
    set_env "APP_KEY" "base64:$(openssl rand -base64 32)"
fi

set_env "APP_ENV" "production"
set_env "APP_DEBUG" "false"
set_env "APP_URL" "https://${PANEL_DOMAIN}"
set_env "APP_ENVIRONMENT_ONLY" "false"
set_env "TRUSTED_PROXIES" "*"
set_env "DB_CONNECTION" "mysql"
set_env "DB_HOST" "127.0.0.1"
set_env "DB_PORT" "3306"
set_env "DB_DATABASE" "${DB_NAME}"
set_env "DB_USERNAME" "${DB_USER}"
set_env "DB_PASSWORD" "${DB_PASS}"
set_env "CACHE_DRIVER" "redis"
set_env "SESSION_DRIVER" "redis"
set_env "QUEUE_CONNECTION" "redis"
set_env "REDIS_HOST" "127.0.0.1"
set_env "REDIS_PORT" "6379"

echo -e "\n${CYAN}[6/8] Installing Composer dependencies & migrating database...${NC}"
COMPOSER_ALLOW_SUPERUSER=1 composer install --no-dev --optimize-autoloader --no-interaction

php artisan migrate --seed --force

# Create Admin User (skip error if already exists)
php artisan p:user:make \
    --email="${ADMIN_EMAIL}" \
    --username="${ADMIN_USER}" \
    --name-first="${ADMIN_USER}" \
    --name-last="Admin" \
    --password="${ADMIN_PASS}" \
    --admin=1 \
    --no-interaction || true

echo -e "\n${CYAN}[7/8] Fixing permissions, queue worker (pteroq) & crontab...${NC}"
rm -rf storage/framework/cache/data/*
chown -R www-data:www-data /var/www/pterodactyl
chmod -R 775 storage bootstrap/cache

# Always clear caches as www-data so root never locks out the web server
sudo -u www-data php artisan config:clear
sudo -u www-data php artisan cache:clear
sudo -u www-data php artisan view:clear
sudo -u www-data php artisan route:clear

# Setup cron job for www-data
(crontab -u www-data -l 2>/dev/null | grep -v "pterodactyl/artisan" ; echo "* * * * * php /var/www/pterodactyl/artisan schedule:run >> /dev/null 2>&1") | crontab -u www-data -

# Create & start pteroq systemd service
cat <<EOF > /etc/systemd/system/pteroq.service
[Unit]
Description=Pterodactyl Queue Worker
After=redis-server.service

[Service]
User=www-data
Group=www-data
Restart=always
ExecStart=/usr/bin/php /var/www/pterodactyl/artisan queue:work --queue=high,standard,low --sleep=3 --tries=3
StartLimitInterval=180
StartLimitBurst=30
RestartSec=5s

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable --now pteroq

echo -e "\n${CYAN}[8/8] Configuring Nginx (removing default page & fixing symlinks)...${NC}"
rm -f /etc/nginx/sites-enabled/default /etc/nginx/sites-enabled/pterodactyl.conf
PHP_SOCK=$(ls /run/php/php*-fpm.sock 2>/dev/null | sort -V | tail -n 1)

if [[ -z "$PHP_SOCK" ]]; then
    systemctl restart php8.3-fpm
    PHP_SOCK=$(ls /run/php/php*-fpm.sock 2>/dev/null | sort -V | tail -n 1)
fi

cat <<EOF > /etc/nginx/sites-available/pterodactyl.conf
server {
    listen 80;
    server_name ${PANEL_DOMAIN};
    root /var/www/pterodactyl/public;
    index index.html index.htm index.php;
    charset utf-8;

    location / {
        try_files \$uri \$uri/ /index.php?\$query_string;
    }

    location = /favicon.ico { access_log off; log_not_found off; }
    location = /robots.txt  { access_log off; log_not_found off; }

    access_log off;
    error_log  /var/log/nginx/pterodactyl.app-error.log error;

    client_max_body_size 100m;
    client_body_timeout 120s;
    sendfile off;

    location ~ \.php$ {
        fastcgi_split_path_info ^(.+\.php)(/.+)$;
        fastcgi_pass unix:${PHP_SOCK};
        fastcgi_index index.php;
        include fastcgi_params;
        fastcgi_param PHP_VALUE "upload_max_filesize = 100M \n post_max_size=100M";
        fastcgi_param SCRIPT_FILENAME \$document_root\$fastcgi_script_name;
        fastcgi_param HTTP_PROXY "";
        fastcgi_intercept_errors off;
        fastcgi_buffer_size 16k;
        fastcgi_buffers 4 16k;
        fastcgi_connect_timeout 300;
        fastcgi_send_timeout 300;
        fastcgi_read_timeout 300;
    }

    location ~ /\.ht {
        deny all;
    }
}
EOF

ln -sf /etc/nginx/sites-available/pterodactyl.conf /etc/nginx/sites-enabled/pterodactyl.conf
nginx -t
systemctl restart php8.3-fpm nginx pteroq

echo ""
echo -e "${GREEN}==================================================================${NC}"
echo -e "${GREEN}  Pterodactyl Panel v2.0 Installed & Auto-Fixed Successfully!${NC}"
echo -e "${GREEN}==================================================================${NC}"
echo -e "  Panel URL   : ${CYAN}https://${PANEL_DOMAIN}${NC}"
echo -e "  Admin User  : ${CYAN}${ADMIN_USER}${NC}"
echo -e "  Admin Email : ${CYAN}${ADMIN_EMAIL}${NC}"
echo -e "  DB Password : ${CYAN}${DB_PASS}${NC} (saved in /var/www/pterodactyl/.env)"
echo ""
echo -e "${YELLOW}  Cloudflare Tunnel Setup:${NC}"
echo -e "  Route ${PANEL_DOMAIN} -> ${GREEN}http://localhost:80${NC} (do NOT use https://localhost)"
echo -e "${GREEN}==================================================================${NC}"
