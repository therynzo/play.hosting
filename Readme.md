<div align="center">

<img src="./source/play-hosting/icon.png" alt="play.hosting logo" width="120">

# play.hosting — pterodactyl 2.0

<img src="./source/play-hosting-extras/src/client/assets/lily_heart.png" alt="Frog holding a heart" width="96">&nbsp;&nbsp;&nbsp;<img src="./source/play-hosting-extras/src/client/assets/lily_server_sleep.png" alt="Sleeping frog" width="96">

**Inspired by [Play.hosting](https://play.hosting) · Developed by [TheRynzo](https://github.com/therynzo)**

![Pterodactyl 2.0](https://img.shields.io/badge/pterodactyl-2.0-eac971?style=flat-square&labelColor=0d0d0d)
![Theme v4.4.0](https://img.shields.io/badge/theme-v4.4.0-212121?style=flat-square&labelColor=0d0d0d)
![Extras v3.4.0](https://img.shields.io/badge/extras-v3.4.0-1bd96a?style=flat-square&labelColor=0d0d0d)
![Stars](https://img.shields.io/github/stars/therynzo/play.hosting?style=flat-square&color=eac971&labelColor=0d0d0d)

</div>

A custom Play.Hosting theme and extension pack for **Pterodactyl Panel 2.0**. Ships as two native `.pteroext` extensions so you don't have to touch Blade templates or rebuild the panel yourself.

[Install](#install) · [What's inside](#whats-inside) · [Notes](#notes) · [Update & remove](#update--remove) · [Fixes](#common-fixes)

## ◈ Install

You need Pterodactyl Panel 2.0, root access, `git` and `unzip`.

```bash
git clone https://github.com/therynzo/play.hosting.git
cd play.hosting
unzip -o play-hosting-pterodactyl-theme.zip
cd play-hosting-theme
sudo bash install.sh
```

Custom panel directory?

```bash
sudo bash install.sh --path=/your/panel
```

The installer removes older injected theme files, installs both extensions, activates the theme and fixes folder ownership. Then hard-refresh your browser (`Ctrl + Shift + R`).

### Manual way

1. Unzip the download, then upload both `.pteroext` files under **Admin → Extensions**.
2. Go to **Admin → Themes** and activate **Play.Hosting**.
3. Add your logo and links in the theme settings.

## ✦ What's inside

| File | Ver | Role |
| :--- | :--- | :--- |
| `play-hosting-4.4.0.pteroext` | `4.4.0` | Theme extension — `AppLayout`, `ServerLayout`, `Dashboard`, `Toolbar`, `theme.css` |
| `play-hosting-extras-3.4.0.pteroext` | `3.4.0` | Server screens — `Home`, `Software`, `Modpacks`, `Plugins`, `Marketplace`, `Players`, live console, quick settings |
| `install.sh` | — | Cleans old Blade injections, installs & enables extensions, activates theme, fixes ownership |
| `uninstall.sh` | — | Resets the theme and removes both extensions |

## ◇ Notes

- **Software** downloads **Paper**, **Purpur**, **Fabric**, or **Vanilla** straight over your server jar. Forge and NeoForge need their own installers, so they aren't bundled here.
- **Plugins & Marketplace (datapacks)** pull directly from **Modrinth**. Dependencies aren't auto-installed yet.
- **Modpacks** searches Modrinth and links out to each pack page.
- **Players** runs whitelist, op, and ban commands through the console, so the server needs to be online.
- **Sign-up** adds a "Create an account" link on the login page. New accounts get no servers and are never admins. It's rate-limited to 5 attempts per 10 minutes per visitor, with no captcha or email verification — disable it under **Admin → Extensions → Play.Hosting Extras → Settings** if you don't want open registration.
- No "limbo / Pause now" banner, linked accounts, or CurseForge/FTB — those are tied to the original host, not the panel itself.

## ▸ Repo layout

```text
play.hosting/
├── play-hosting-pterodactyl-theme.zip   # ready-to-install package
├── source/
│   ├── play-hosting/                    # theme
│   └── play-hosting-extras/             # server pages and sign-up
├── install.sh
├── uninstall.sh
└── Readme.md
```

## ↻ Update & remove

Update:

```bash
cd play.hosting
git pull origin main
rm -rf play-hosting-theme
unzip -o play-hosting-pterodactyl-theme.zip
cd play-hosting-theme
sudo bash install.sh
```

Uninstall (from the `play.hosting` folder):

```bash
sudo bash uninstall.sh
```

## ⌖ Common fixes

- **`No panel at /var/www/pterodactyl`** → pass `--path=/your/panel` to `install.sh`.
- **`cp: cannot stat '*.pteroext'`** → unzip the package and run `install.sh` from inside `play-hosting-theme`.
- **Verify extensions are active:**
  ```bash
  cd /var/www/pterodactyl
  sudo -u www-data php artisan p:extension:list
  ```
- **500 error after install:**
  ```bash
  cd /var/www/pterodactyl
  sudo chown -R www-data:www-data storage bootstrap/cache
  sudo -u www-data php artisan view:clear
  ```

---

<div align="center">

  ## 🐸 Showcase 

  <img width="1912" height="912" alt="image" src="https://github.com/user-attachments/assets/26f2eb9c-cab0-493a-bf4e-754ff50fd4d7" />
  <img width="1918" height="920" alt="image" src="https://github.com/user-attachments/assets/ad3bd29b-0cf3-4f30-ae81-22abaf58c178" />



Developed by **[TheRynzo](https://github.com/therynzo)** · Inspired by **Play.hosting**

<sub>An independent project, not affiliated with or endorsed by Play.hosting or Pterodactyl.</sub>

</div>
