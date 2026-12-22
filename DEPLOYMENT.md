# Production Deployment Guide — Ubuntu VPS + PM2 + Nginx + MongoDB

Target Domain: `www.omsaieducation.co.in`  
Application: **OM SAI INSTITUTE OF IT & MANAGEMENT** (Next.js App Router + MongoDB)

---

## 1. Prerequisites on Ubuntu 22.04 / 24.04 LTS

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git nginx build-essential ufw
```

### Install Node.js 22 LTS
```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
node -v && npm -v
```

### Install PM2 Globally
```bash
sudo npm install -g pm2
```

### Install MongoDB Community Edition (or use MongoDB Atlas)
Follow the official MongoDB Ubuntu repository instructions, then enable and start `mongod`:
```bash
sudo systemctl enable mongod
sudo systemctl start mongod
```

---

## 2. Firewall Setup (UFW)

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
```

---

## 3. Application Setup

```bash
sudo mkdir -p /var/www/omsai-institute /var/log/pm2
sudo chown -R $USER:$USER /var/www/omsai-institute
cd /var/www/omsai-institute
git clone <your-repository-url> .
npm ci
```

Create `/var/www/omsai-institute/.env` from `.env.example`:
```bash
cp .env.example .env
```

Generate a strong `AUTH_SECRET`:
```bash
openssl rand -hex 32
```

Set all production values in `.env`:
- `MONGODB_URI` (local `mongodb://127.0.0.1:27017/om_sai_institute` or Atlas SRV string)
- `AUTH_SECRET` (64-char hex string from `openssl rand -hex 32`)
- `NEXT_PUBLIC_SITE_URL=https://www.omsaieducation.co.in`
- `COOKIE_SECURE=true`
- `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PHONE`, `ADMIN_PASSWORD` (choose a strong password)
- `UPLOAD_DIR=storage/uploads` and `MATERIALS_UPLOAD_DIR=storage/materials` (local VPS storage)
- `SMTP_*` and `INSTITUTE_NOTIFY_EMAIL=info@omsaieducation.co.in`

---

## 4. Build Production Bundle (Database Seeding Is Automatic)

Database seeding (courses, subjects, site settings, starter gallery, and initial admin account) runs automatically on server startup. Simply build the production bundle:

```bash
npm run build
```

---

## 5. Start with PM2

```bash
pm2 start ecosystem.config.cjs
pm2 save
sudo env PATH=$PATH:/usr/bin pm2 startup systemd -u $USER --hp $HOME
```

Useful PM2 commands:
```bash
pm2 status
pm2 logs omsai-institute
pm2 reload omsai-institute
```

---

## 6. Configure Nginx Reverse Proxy & HTTPS (Certbot)

Copy the Nginx site configuration:
```bash
sudo cp deploy/nginx/omsaieducation.co.in.conf /etc/nginx/sites-available/omsaieducation.co.in
sudo ln -s /etc/nginx/sites-available/omsaieducation.co.in /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

Install Certbot and obtain free Let's Encrypt SSL certificates:
```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d omsaieducation.co.in -d www.omsaieducation.co.in
sudo certbot renew --dry-run
```

---

## 7. Health Verification & Backups

### Verify Health
```bash
curl -fsS https://www.omsaieducation.co.in/api/health
```
Expected response: `{"status":"ok","db":"connected",...}`

### Automated Daily MongoDB Backups
Add a daily cron job (`crontab -e`) to back up MongoDB and local uploads (if used):
```cron
0 2 * * * mkdir -p /var/backups/omsai && mongodump --db=om_sai_institute --archive=/var/backups/omsai/db-$(date +\%F).gz --gzip && find /var/backups/omsai -mtime +14 -delete
```
If using local disk uploads (`UPLOAD_DIR=storage/uploads`), back up `/var/www/omsai-institute/storage/uploads` alongside the database dump.
