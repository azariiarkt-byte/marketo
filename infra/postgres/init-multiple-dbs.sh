#!/bin/bash
# Exécuté automatiquement par l'image postgres au tout premier démarrage
# (dossier monté sur /docker-entrypoint-initdb.d). Crée une base par service,
# conformément au pattern "une base de données par microservice".
set -e

DATABASES=(
  "auth_service"
  "catalogue_service"
  "orders_service"
  "payment_service"
  "chat_service"
  "notification_service"
)

for DB in "${DATABASES[@]}"; do
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" <<-EOSQL
    SELECT 'CREATE DATABASE $DB'
    WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = '$DB')\gexec
    GRANT ALL PRIVILEGES ON DATABASE $DB TO $POSTGRES_USER;
EOSQL
  echo "✔ base '$DB' prête"
done
