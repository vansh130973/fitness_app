#!/usr/bin/env bash
set -euo pipefail
npm install
npx expo install --fix
npm run check
npx eas-cli@latest login
npx eas-cli@latest init
npx eas-cli@latest build --platform android --profile preview
