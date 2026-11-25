# FORMA FITNESS | React Native Android app

## What this download contains

- `forma-mobile/`: a React Native + Expo SDK 58 Android app with Dashboard, Diet (all 21 recipes), Training (all 35 exercises + yoga/aerobics references), Progress, Reports, and Settings.
- `backend-update/`: your original Forma website and Node.js/MongoDB API, updated to support native Android bearer-token sign-in while retaining existing secure web cookie sessions.

## First: deploy the backend update

The Android app won't be able to sign in against your old Render backend until you redeploy the code in `backend-update/` to your existing Render service. Keep your MongoDB Atlas URI and app password as Render environment variables. **Never put your Atlas password inside Android code.**

1. Merge/replace files in your existing Render-linked repository with the `backend-update` files. Do not overwrite your actual Render environment variables.
2. Commit and push. Wait for Render to deploy. `https://YOUR-RENDER-SERVICE.onrender.com/api/health` should report `{ "status": "ok" }`.
3. Use your **Forma APP_PASSWORD** for Android sign-in, not MongoDB Atlas credentials.

## Then: create an APK using Expo's cloud builder

On your computer, inside `forma-mobile/`, run:

```bash
npm install
npx expo install --fix
npm run check
npx eas-cli@latest login
npx eas-cli@latest init
npx eas-cli@latest build --platform android --profile preview
```

Sign into Expo and let it create a keystore. `preview` builds an **installable Android .apk**, not an `.aab`. When EAS finishes, it provides a download link for your phone. Follow `forma-mobile/README.md` for detailed steps.

## Verify MongoDB sync

1. Install the APK.
2. On first launch, enter your deployed Render website URL (HTTPS) and separate Forma APP_PASSWORD.
3. Open Diet, select a day, and check a planned meal. Wait for `Cloud synced`.
4. Open the website on the same day and refresh: the meal should be checked there too.
5. Record one actual gym set and weight, and a dated measurement. Confirm they appear in the website and Atlas `fitness_state` collection.

## Status and limitations

- **Verified in this environment:** all 5 mobile-data tests, all 5 Node.js API tests, and source/JSX syntax checks.
- **Not verified:** Expo dependency install, native rendering on a phone/emulator, actual MongoDB Atlas connectivity, and production Android APK compilation.
- **No APK is included** because Android SDK and npm registry access are unavailable in this environment, and an Expo cloud build requires authorization/signing under the user's Expo account. Never rename a ZIP to APK.
- The app uses the same single private fitness profile as your website. Unsaved writes display a warning and can be retried, but are not durable offline.
