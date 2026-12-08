#!/bin/sh
# First-time install on DEI's server. Run from the project folder: sh deploy/install.sh
set -eu
cd "$(dirname "$0")/.."

if [ -f .env ]; then
  echo ".env already exists. Not changing it. To start or update the portal: docker compose up -d --build"
  exit 0
fi
command -v docker >/dev/null || { echo "Docker is not installed. See docs/DEPLOY.md, step 1."; exit 1; }
command -v openssl >/dev/null || { echo "openssl is not installed (apt install openssl)."; exit 1; }

printf "The portal's web address, without https:// (for example staff.dei.go.ug): "
read -r SITE
[ -n "$SITE" ] || { echo "An address is needed."; exit 1; }

umask 077
cat > .env <<ENV
# DEI Staff Portal server settings. Made by deploy/install.sh on $(date +%Y-%m-%d).
# Keep a copy of this file somewhere safe and offline: without APP_SECRET_KEY, everyone's two-step sign-in must be reset.
SITE_ADDRESS=$SITE
POSTGRES_PASSWORD=$(openssl rand -hex 24)
APP_SECRET_KEY=$(openssl rand -base64 32)
ENV
echo "Settings saved in .env (readable only by this user)."

docker compose up -d --build
echo
echo "The portal is starting. Next, create the first HR account:"
echo "  docker compose run --rm tools pnpm first-account"
echo "Then open https://$SITE"
