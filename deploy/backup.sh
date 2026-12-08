#!/bin/sh
# Nightly backup of the database and the staff files. Run from cron, for example at 01:30:
#   30 1 * * * /opt/dei-portal/deploy/backup.sh >> /var/log/dei-portal-backup.log 2>&1
# Copy the backup folder off this server too (another machine or an external disk): a backup on the same disk
# is lost with the disk.
set -eu
cd "$(dirname "$0")/.."
DEST="${BACKUP_DIR:-/var/backups/dei-portal}"
KEEP_DAYS="${KEEP_DAYS:-30}"
STAMP="$(date +%Y-%m-%d_%H%M)"
mkdir -p "$DEST"

docker compose exec -T db pg_dump -U dei -d dei_portal --format=custom > "$DEST/db_$STAMP.dump"
docker compose run --rm --no-deps --user root --entrypoint tar -v "$DEST:/out" app czf "/out/files_$STAMP.tar.gz" -C /app/storage .

# old backups are removed after KEEP_DAYS days
find "$DEST" -name 'db_*.dump' -mtime +"$KEEP_DAYS" -delete
find "$DEST" -name 'files_*.tar.gz' -mtime +"$KEEP_DAYS" -delete
echo "$(date '+%Y-%m-%d %H:%M') backup done: $DEST/db_$STAMP.dump and files_$STAMP.tar.gz"
