# QuickKart

**QuickKart** is a production-oriented Android ride-fare comparison application built with **React + Vite + TypeScript + Capacitor**, backed by a **Node.js + Express + TypeScript + MongoDB Atlas** API containerized with **Docker** for deployment to **Render**.

> **Honesty & Policy Guarantee**: QuickKart **never** generates fake ride fares, never scrapes Ola or Uber, and never invents API credentials or endpoints. When an official provider integration is not authorized or configured, the app explicitly displays **`Integration unavailable`**.

## Architecture

```
quickkart/
├── frontend/                  # React + Vite + TypeScript + Capacitor Android
│   ├── src/
│   │   ├── components/        # Reusable UI primitives, BrandLogo, AppShell, BottomNav
│   │   ├── context/           # Theme (system default), Auth, Location state
│   │   ├── pages/             # Splash, Auth, Location Onboarding, Dashboard, Compare, AI, History, Profile
│   │   ├── hooks/             # Foreground GPS Geolocation, Network status
│   │   ├── services/          # HTTPS API client with timeouts & secure storage
│   │   ├── styles/            # Electric blue/cyan tokens, light/dark system theme, glassmorphism
│   │   ├── types/
│   │   └── test/              # Vitest + React Testing Library
│   ├── capacitor.config.ts
│   └── android/               # Native Capacitor Android project (generated via cap add android)
├── backend/                   # Express + TypeScript + Mongoose + Zod + Pino
│   ├── src/
│   │   ├── config/            # Validated env, MongoDB connection, structured logger
│   │   ├── middleware/        # Auth (JWT), validation (Zod), rate limiting, logging, error handler
│   │   ├── models/            # User, SavedLocation, ComparisonHistory, PasswordResetToken
│   │   ├── providers/         # Official Ola & Uber adapters (strictly gated)
│   │   ├── services/          # Auth, comparison math, Google Maps geocoding, LLM assistant
│   │   ├── controllers/
│   │   ├── routes/
│   │   ├── app.ts
│   │   └── server.ts
│   ├── tests/                 # Vitest + Supertest
│   └── Dockerfile             # Multi-stage production Docker build
├── docs/
│   ├── API_INTEGRATIONS.md    # Official Ola & Uber approval & Terms of Use review
│   ├── ANDROID_BUILD_KALI.md  # Headless JDK + Android SDK + Gradle APK build guide
│   └── DEPLOYMENT_RENDER.md   # Render Docker + MongoDB Atlas deployment guide
├── docker-compose.yml         # Local backend + MongoDB 7 development stack
├── render.yaml                # Render Blueprint for Docker deployment
├── .env.example               # Placeholder environment variables only
├── .gitignore
├── DEVELOPMENT_STATUS.md      # Accurate tracker of completed, pending, and blocked items
└── README.md
```

## Key Features Implemented

- **Futuristic Design System**: Electric blue & cyan accents, subtle gradients, glassmorphism, accessible typography (`Space Grotesk` + `Inter`), smooth animations (`prefers-reduced-motion` aware), automatic Android **system light/dark theme** (not forced dark mode).
- **Screens**:
  1. Animated QuickKart splash/loading screen
  2. Login, Signup, Forgot Password request handling & persistent sessions (Capacitor Preferences / web storage; not an encrypted vault)
  3. Location Onboarding (foreground-only Android GPS permission OR manual search/coordinates)
  4. Main Dashboard (editable pickup & destination, swap, compare CTA, live provider status)
  5. Fare Comparison (separate Ola & Uber sections, timestamps, ETAs, exact JS diff/savings math, deep-link booking continuation, honest `Integration unavailable` states)
  6. Backend-only AI Assistant (strictly grounded in verified comparison JSON; deterministic fallback when LLM key is unconfigured)
  7. Comparison History & Saved Locations (MongoDB Atlas via Mongoose)
  8. Profile, Theme Settings (`System` / `Light` / `Dark`), Backend HTTPS status & Logout
- **Backend Hardening**: TypeScript strict mode, Zod request validation, `helmet`, strict CORS allowlist, rate limiting, `bcryptjs` hashing (cost 12), HS256 JWT, `pino` structured JSON logging with secret redaction, outbound API timeouts (`AbortController`), health & readiness endpoints, centralized error handling.

## Quick Start (Local Development)

### 1. Copy Environment Template

```bash
cp .env.example backend/.env
# Fill in your real JWT_SECRET and (optionally) MongoDB Atlas / local Docker URI
```

### 2. Run Backend with Docker Compose (includes local MongoDB 7)

```bash
docker compose up --build
# Health check: curl http://localhost:4000/api/v1/health
```

Or run backend directly with Node.js:

```bash
cd backend
npm install
npm run dev
```

### 3. Run Frontend

```bash
cd frontend
npm install
# Create frontend/.env with VITE_API_BASE_URL=http://localhost:4000/api/v1 for local web dev
# (Use your public HTTPS Render URL for Android APK builds!)
npm run dev
```

### 4. Run Tests & Builds

```bash
# Backend
cd backend && npm run typecheck && npm test && npm run build

# Frontend
cd frontend && npm run typecheck && npm test && npm run build
```

## Documentation

- [Official Ola, Uber, Maps & LLM API Integrations](docs/API_INTEGRATIONS.md)
- [Headless Android APK Builds on Kali Linux](docs/ANDROID_BUILD_KALI.md)
- [Deploying to Render with Docker & MongoDB Atlas](docs/DEPLOYMENT_RENDER.md)
- [Development Status & Blockers](DEVELOPMENT_STATUS.md)

## Known Functional Limitations

- Password-reset email delivery is not implemented. The API accepts a request but does not send a reset link or create an undisclosed token; configure a real email provider before advertising password recovery as available.
- Capacitor Preferences and browser local storage are persistence mechanisms, not encrypted secure storage. Treat device compromise as a session-token exposure risk; add a maintained native secure-storage solution before production release.

## Important Production Warnings

- Do **not** deploy or ship QuickKart claiming live Ola/Uber comparisons without official partner approvals (and note Uber's API Terms of Use § II B prohibiting competitor price comparisons).
- Android APKs must use an **HTTPS** backend URL (`VITE_API_BASE_URL`), never `localhost` or a LAN IP.
- Never commit `.env` files, API keys, MongoDB credentials, or Android signing keystores.
