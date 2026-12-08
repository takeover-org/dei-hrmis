#!/bin/sh
# Start or stop this project's own PostgreSQL 17 (data in .pgdata, port 54329, localhost only).
PG_BIN="${PG_BIN:-/opt/homebrew/opt/postgresql@17/bin}"
cd "$(dirname "$0")/.." || exit 1
case "$1" in
  start) "$PG_BIN/pg_ctl" -D .pgdata -l .pgdata/server.log -w start ;;
  stop) "$PG_BIN/pg_ctl" -D .pgdata -w stop ;;
  status) "$PG_BIN/pg_ctl" -D .pgdata status ;;
  *) echo "usage: scripts/db.sh start|stop|status"; exit 1 ;;
esac
