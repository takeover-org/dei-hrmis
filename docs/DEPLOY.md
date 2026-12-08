# Installing the DEI Staff Portal on DEI's server

For the IT officer. About an hour the first time. Everything runs in Docker on one server: the database, the portal and
an HTTPS front door (Caddy) that gets its own certificate.

## What you need

- A Linux server (Ubuntu 24.04 LTS recommended) with 2 CPU cores, 4 GB memory and 40 GB disk. 58 staff is a light load.
- A web address for the portal, for example `staff.dei.go.ug`, pointing at the server's public IP address (a DNS "A" record).
- Ports 80 and 443 open to the internet on the server and the office firewall, so staff can use the portal from outside the office.
- An account on the server that can use `sudo`.

## 1. Install Docker (once)

```sh
sudo apt update && sudo apt install -y ca-certificates curl git openssl
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER   # then sign out of the server and back in
docker --version && docker compose version
```

## 2. Get the portal and start it

```sh
sudo mkdir -p /opt/dei-portal && sudo chown $USER /opt/dei-portal
git clone <the portal's repository> /opt/dei-portal
cd /opt/dei-portal
sh deploy/install.sh
```

`install.sh` asks for the web address, writes a `.env` file with new random passwords, builds the portal and starts it.
The first build takes 5 to 10 minutes.

**Keep a copy of `.env` somewhere safe and offline** (a USB stick in a locked drawer). It holds the database password
and `APP_SECRET_KEY`. Without that key, everyone's two-step sign-in has to be reset.

## 3. Create the first HR account

```sh
docker compose run --rm tools pnpm first-account
```

Answer the questions (staff number, name, department, role "HR office"). It prints a temporary password once. Give it
to the HR officer in person. At first sign-in they set up two-step sign-in on their phone, then choose their own password.
From then on HR adds everyone else in the portal (Staff, then Add staff member).

For yourself, run it again and choose "system administrator".

## 4. Check it works

- Open `https://<your address>`: you see the sign-in page with a padlock in the browser.
- `curl -s https://<your address>/api/health` answers `{"ok":true}`.
- `docker compose ps`: `db`, `app` and `caddy` are "running" (`migrate` has "exited (0)", which is correct).

## 5. Nightly backups

```sh
sudo mkdir -p /var/backups/dei-portal && sudo chown $USER /var/backups/dei-portal
crontab -e
# add this line:
30 1 * * * /opt/dei-portal/deploy/backup.sh >> /var/log/dei-portal-backup.log 2>&1
```

Each night this saves the database (`db_<date>.dump`) and the staff files (`files_<date>.tar.gz`) and keeps 30 days.
**Copy `/var/backups/dei-portal` to another machine or an external disk every week.** A backup on the same disk is lost with the disk.

### Restoring (only when something has gone wrong)

```sh
cd /opt/dei-portal
docker compose stop app
docker compose exec -T db pg_restore -U dei -d dei_portal --clean --if-exists < /var/backups/dei-portal/db_<date>.dump
docker compose run --rm --no-deps --user root --entrypoint tar -v /var/backups/dei-portal:/in app xzf /in/files_<date>.tar.gz -C /app/storage
docker compose start app
```

Try a restore on a spare machine once, before you need it.

## Updating to a new version

```sh
cd /opt/dei-portal
deploy/backup.sh            # a backup first, always
git pull
docker compose up -d --build
```

Database changes are applied automatically on start (`migrate`). Nothing is deleted.

## Everyday problems

| Problem | What to do |
|---|---|
| Someone forgot their password | HR: Staff, open the person, Reset password. |
| Someone lost the phone with their authenticator app | Another HR officer: Staff, open the person, Reset two-step sign-in. If no HR officer can sign in: `docker compose run --rm tools pnpm reset-two-step DEI/0094` |
| The portal does not open | `docker compose ps` and `docker compose logs --tail 100 app` |
| HTTPS certificate error | Check the DNS record points at this server and ports 80 and 443 are open; `docker compose logs caddy` |

## If the portal will only be used inside the office network

Caddy cannot get a public certificate without a public address. Either ask NITA-U or your certificate provider for a
certificate and mount it into Caddy, or change the first line of `deploy/Caddyfile` to `{$SITE_ADDRESS} { tls internal`
and install Caddy's own certificate on the office computers. Staff then cannot use the portal from outside the office.

## What is where

| | |
|---|---|
| Settings and secrets | `/opt/dei-portal/.env` (only on the server; never in the code) |
| Database | Docker volume `dei-portal_db-data` |
| Staff files and CVs | Docker volume `dei-portal_files` |
| Backups | `/var/backups/dei-portal` |
| Logs | `docker compose logs app` |
