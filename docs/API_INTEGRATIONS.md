# Official API Integrations, Eligibility & Terms Review

QuickKart strictly prohibits scraping provider apps/websites, inventing API endpoints, using fake credentials, or presenting fabricated fares as real data.

## 1. Ola Cabs Developer API

- **Official Ride Estimate Endpoint**: `GET /v1/products`
- **Parameters**: `pickup_lat`, `pickup_lng`, `drop_lat`, `drop_lng` (optional: `category`, `service_type`)
- **Headers**: `X-APP-TOKEN` (required partner token), `Authorization: Bearer <user_token>` (optional for basic ETA; needed for user-specific pricing)
- **Eligibility & Approval**:
  - Invite-only / partner-only access via `affiliates@olacabs.com`.
  - Required application details: app/business profile, Play Store / App Store traction, integration type (Full API vs Deep Linking), and projected 3-month transaction volume.
  - Onboarding flow: initial approval → Sandbox `X-APP-TOKEN` → integration testing → certification review (screenshots + video recording) → production credentials.
- **Adapter location**: `backend/src/providers/olaAdapter.ts`
- **Current state**: Disabled by default (`OLA_API_ENABLED=false`). Returns `Integration unavailable` when unconfigured.

## 2. Uber Riders Estimates API

- **Official Endpoints**:
  - Price estimates: `GET /v1.2/estimates/price` (`start_latitude`, `start_longitude`, `end_latitude`, `end_longitude`)
  - Time estimates (ETA): `GET /v1.2/estimates/time` (`start_latitude`, `start_longitude`)
- **Eligibility & Approval**:
  - Explicit approval from Uber is required via `developer.uber.com` and Uber Business Development.
  - Restricted scopes are vetted before production access.
- **Critical Policy Constraint (Uber API Terms of Use § II B)**:
  - Uber's API Terms of Use explicitly prohibit using Uber API data to build **price-comparison tools** that juxtapose Uber fares directly against competing third-party services.
  - Breaching this rule can result in immediate revocation of API access.
- **Adapter location**: `backend/src/providers/uberAdapter.ts`
- **Current state**: Disabled by default (`UBER_API_ENABLED=false` AND `UBER_COMPARISON_POLICY_APPROVED=false`). Both flags must only be enabled after obtaining explicit **written** authorization from Uber. Otherwise returns `Integration unavailable`.

## 3. Booking Continuation (Deep Links)

When permitted and supported on Android, QuickKart offers outbound links to open the official provider app/mobile site directly so the user sees the **confirmed booking price**:

- Ola: `https://book.olacabs.com/?pickup_lat=...&pickup_lng=...&drop_lat=...&drop_lng=...`
- Uber: `https://m.uber.com/ul/?action=setPickup&pickup[latitude]=...`

Displayed estimates inside QuickKart are always tagged `estimate_not_confirmed`.

## 4. Google Maps Platform (Backend Proxy)

- Set `GOOGLE_MAPS_API_KEY` on the **backend only** (enable Geocoding API and restrict key by server IP/API).
- Used by `/api/v1/locations/search` and `/api/v1/locations/reverse`.
- If unconfigured, the backend returns `status: 'unavailable'`, and the UI allows direct GPS or manual latitude/longitude entry.

## 5. AI Assistant (Backend-Only LLM)

- Supported providers:
  - `openai-compatible` (`LLM_API_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`)
  - `gemini` (`LLM_API_KEY`, `LLM_MODEL`, optional `LLM_API_BASE_URL`)
  - `disabled` (default)
- Strict system prompt forbids inventing fares, ETAs, surge multipliers, or availability.
- When `LLM_API_PROVIDER=disabled` or credentials are absent, `/api/v1/assistant/ask` returns a deterministic summary strictly derived from verified backend data.

## 6. MongoDB Atlas

- Configure `MONGODB_URI` securely in Render environment variables (never in frontend or Git).
- Configure Network Access on Atlas carefully for your Render service outbound IPs.
- For local development without Atlas, `docker-compose.yml` includes MongoDB 7.
