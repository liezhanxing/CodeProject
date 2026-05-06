#!/usr/bin/env bash
# Restore PostgreSQL database from a backup file
set -euo pipefail

if [ -z "${1:-}" ]; then
    echo "Usage: $0 <backup_file.sql>"
    echo "Available backups:"
    ls -lt "$(dirname "$0")/../backups/"*.sql 2>/dev/null || echo "  (none found)"
    exit 1
fi

BACKUP_FILE="$1"
if [ ! -f "$BACKUP_FILE" ]; then
    echo "Error: file not found: $BACKUP_FILE"
    exit 1
fi

echo "Restoring from $BACKUP_FILE..."
echo "WARNING: This will DROP and recreate all tables. Continue? (y/N)"
read -r CONFIRM
if [ "$CONFIRM" != "y" ]; then
    echo "Aborted."
    exit 1
fi

docker compose exec -T postgres psql -U "${DB_USER:-learning}" "${DB_NAME:-learning_platform}" < "$BACKUP_FILE"
echo "Restore complete."
