# QuickKart — Antigravity Testing Guide

Open this folder (`quickkart/`) as the project/workspace in Antigravity.

## 1. Install dependencies

Open Antigravity's integrated terminal and run:

```bash
cd backend
npm ci
cd ../frontend
npm ci
cd ..
```

If `npm ci` reports a lockfile mismatch, do not delete the lockfile blindly. Run `npm install` in the affected package, inspect the changes, and commit the updated lockfile.

## 2. Configure local environment

```bash
cp .env.example backend/.env
```

For local Docker development, the compose file supplies the MongoDB service and backend environment. Set a strong local `JWT_SECRET` in `backend/.env` if running the backend outside Docker.

For the web frontend, create `frontend/.env`:

```env
VITE_API_BASE_URL=http://localhost:4000/api/v1
```

This localhost URL is for browser testing on the same development machine only. Android builds must use a publicly reachable HTTPS backend URL.

## 3. Start backend and MongoDB

From the project root:

```bash
docker compose up --build
```

Check:

```bash
curl http://localhost:4000/api/v1/health
```

If Docker is not available, configure a reachable MongoDB URI in `backend/.env`, then run:

```bash
cd backend
npm run dev
```

## 4. Start frontend

In a second terminal:

```bash
cd frontend
npm run dev
```

Open the Vite URL printed in the terminal (normally `http://localhost:5173`).

## 5. Run checks

```bash
cd backend
npm run typecheck
npm test
npm run build

cd ../frontend
npm run typecheck
npm test
npm run build
```

## 6. Android preparation

After setting `VITE_API_BASE_URL` to your deployed HTTPS backend:

```bash
cd frontend
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
```

The Android build additionally requires a compatible JDK and Android SDK command-line packages. See `docs/ANDROID_BUILD_KALI.md`.

## Important limitations

- Ola and Uber live estimates remain unavailable until official access, credentials, and applicable written permissions are obtained.
- Google Maps geocoding requires a valid server-side API key and billing/configuration.
- AI responses require backend LLM configuration.
- Password-reset email delivery is not implemented: requests are accepted honestly, but no email or reset token is generated. Add and test a real delivery adapter before enabling account recovery.
- A successful local web build is not proof of a successful Android device build or production deployment.
