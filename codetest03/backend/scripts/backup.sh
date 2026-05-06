#!/usr/bin/env bash
# Backup PostgreSQL database to ./backups/
set -euo pipefail

BACKUP_DIR="$(cd "$(dirname "$0")/.." && pwd)/backups"
mkdir -p "$BACKUP_DIR"

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
FILE="$BACKUP_DIR/backup_${TIMESTAMP}.sql"

echo "Backing up PostgreSQL to $FILE..."
docker compose exec postgres pg_dump -U "${DB_USER:-learning}" "${DB_NAME:-learning_platform}" > "$FILE"

SIZE=$(du -h "$FILE" | cut -f1)
echo "Done. Backup size: $SIZE ($FILE)"

# Keep only last 10 backups
ls -t "$BACKUP_DIR"/backup_*.sql 2>/dev/null | tail -n +11 | xargs -r rm -f
echo "Old backups cleaned up (keeping last 10)"
