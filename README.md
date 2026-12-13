# December diet update

See [DIET_UPDATE.md](DIET_UPDATE.md) for the updated 5-meal schedule, legacy history behavior and nutrition assumptions. Older descriptions below refer to the original release.

# UI redesign v1.1

For updated spacing, clearer day selection, dashboard shortcuts, meal and workout cards, see `../UPDATE_GUIDE.md`.

# Forma Fitness Android (React Native + Expo)

A native Android companion to the **existing Forma Fitness** website. It uses Expo SDK 58 and React Native 0.88, with an Android APK build profile. This is a real React Native implementation, not a website WebView.

## Features

- **Dashboard**: today’s calories, protein, carbs, fats, goal progress, current weight, waist and exercise progress.
- **Diet**: all seven vegetarian meal plans (21 recipes), ingredient quantities, full cooking instructions, cooking and prep times, nutrition estimates, meal completion and custom food entries.
- **Training**: Monday–Sunday schedule, all 35 programmed exercises, 3-set plan (beginner 2-set guidance), sets/reps/rest, starting loads, completed-set tracking, weight/repetition logs, external YouTube form demonstrations and instructor-led class check-offs.
- **Progress**: date-based body weight, waist and optional body-fat readings, weight bars, energy and recovery notes.
- **Reports**: nutrition averages over logged days, workout attendance and weekly calorie bars.
- **Settings**: editable macro targets, manual cloud refresh, JSON share backup, account sign-out.

## Architecture and security

```
Android React Native app
    │ HTTPS + bearer token (7-day lifetime, device SecureStore)
    ▼
Render Node.js API (included in backend-update/)
    │ server-side database URI only
    ▼
MongoDB Atlas → Diet&Fitness → fitness_state / fitness_sessions
```

The existing web app keeps its HttpOnly cookie login. The **updated** Node.js backend additionally exposes:

| Endpoint | Description |
| --- | --- |
| `POST /api/mobile/login` | Receives `{ "password": "APP_PASSWORD" }`; returns a random 7-day bearer token. |
| `GET /api/mobile/session` | Validates bearer token. |
| `POST /api/mobile/logout` | Revokes bearer token. |
| `GET /api/state` | Loads the same fitness profile as the website. |
| `PUT /api/state` | Saves the profile with revision conflict detection. |

All native requests use `X-Forma-Request: 1` and `Authorization: Bearer ...`. Secrets are not stored in this repository. Atlas credentials must only exist in the Render backend environment variables. **Use HTTPS for production.** Session tokens live in Expo SecureStore, not AsyncStorage.

A single profile is shared across website and app. Changes are serialized, and stale revision writes are retried against the latest profile. If a save fails, the app displays a warning and offers **Retry save**. **Unsaved edits are held in memory, not durable offline storage**; reconnect and retry before force-closing the app. The Preview mode is intentionally unsaved.

## Before building your APK

1. In MongoDB Atlas, rotate the password that was previously shared in chat.
2. Deploy the `backend-update/` to your **existing Render web service** (replace your repository files with this backend update, commit, push, and wait for deploy). Keep `MONGO_URI`, `MONGO_DB_NAME=Diet&Fitness`, `APP_PASSWORD` and `NODE_ENV=production` in Render environment settings.
3. Confirm your backend is reachable at `https://YOUR-RENDER-SERVICE.onrender.com/api/health`.
4. Confirm mobile endpoint exists: POST `/api/mobile/login` with your `APP_PASSWORD` from Render, not your Atlas password. A 404 means your old backend is still deployed.
5. Android app sign-in asks for your actual Render HTTPS origin and Forma website password at first launch. It **does not need your MongoDB connection string**.

## Build an installable APK with Expo EAS Build

On a machine with network access and Node.js 22.13+:

```bash
cd forma-mobile
npm install
npx expo install --fix
npm run check
npx eas-cli@latest login
npx eas-cli@latest init
npx eas-cli@latest build --platform android --profile preview
```

Select / create an Expo account, authorize the project, and let EAS create Android signing credentials on the first build. The **preview** profile in `eas.json` explicitly sets `android.buildType=apk` and `distribution=internal`. When the cloud build completes, Expo provides a URL to download and install the signed APK on your Android phone. An APK is for direct device installation; use the `production` AAB profile for Google Play publishing.

For local Android development with SDK/Android Studio installed:

```bash
npm install
npx expo start
```

Use Expo Go if compatible with this SDK or an Android development build. The APK preview build doesn't require a Metro server after installation.

**Note about this delivery:** Source data and Node API behavior are statically and functionally tested here, but no APK was compiled in the authoring environment. Android SDK and npm registry access are unavailable, and EAS requires the owner's Expo account and signing credentials. Don't rename a ZIP to `.apk`. Build using the commands above.

## API behavior and device sync

- Add meals or sets on Android → API saves to the same MongoDB state used by the website → reload website to see the entries.
- A second device can update the state safely; the app rereads fresh state before each mutation, retrying a Mongo revision conflict.
- The backend session duration is 7 days; after expiration, sign in again.
- The server is the source of truth; no client stores DB passwords.
- The app offers a **Preview without connecting** option with nonpersistent demo data so you can explore the screens first.

## Verification after installing the APK

1. Open app → enter your Render HTTPS website URL and the separate `APP_PASSWORD` configured on Render.
2. Open Diet → Monday → check a recipe. Wait for the **Cloud synced** label.
3. Refresh the Render website → verify the same dated meal is marked.
4. Open Workout → Tuesday → mark 1 lat pulldown set, then enter **10 kg** and actual reps.
5. Open Progress → add **98 kg** weight, **37 in** waist and today's date; wait for sync.
6. Force close and reopen app → verify records reappear.
7. In Atlas, inspect `Diet&Fitness.fitness_state` (document `_id:primary`). Do not paste passwords or tokens into chat.

See Expo's APK docs: https://docs.expo.dev/build-reference/apk/
