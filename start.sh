#!/bin/bash
set -e
cd "$(dirname "$0")"
npm run matomo:up
npm install
echo "Matomo: http://localhost:8080  |  App: http://localhost:5173"
npm start
