#!/usr/bin/env bash
# Tests the migrations + RLS on a plain PostgreSQL 15+ server (no Supabase stack needed).
# Uses the standard libpq env vars, e.g.:  PGHOST=localhost PGPORT=5432 PGUSER=postgres ./supabase/tests/run.sh
# Creates a throwaway database, applies the stub + every migration, runs the RLS test, then drops it.
set -euo pipefail
cd "$(dirname "$0")/../.."
DB="fittrack_test_$$"
psql -d postgres -qc "create database $DB"
trap 'psql -d postgres -qc "drop database if exists $DB" >/dev/null' EXIT
run() { psql -d "$DB" -q -v ON_ERROR_STOP=1 -f "$1"; }
run supabase/tests/00_supabase_stub.sql
for f in supabase/migrations/*.sql; do echo "applying $f"; run "$f"; done
run supabase/tests/99_rls_test.sql
