#!/bin/sh
set -e

echo "Installing dependencies..."
npm install

echo "Running migrations..."
node migrations/migrate.js

echo "Running seed..."
node migrations/seed.js

echo "Starting server..."
exec node src/server.js