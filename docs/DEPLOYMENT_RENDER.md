# Deploying QuickKart Backend to Render (Docker) & MongoDB Atlas

QuickKart's Android APK must communicate with a **publicly hosted HTTPS backend** so it works seamlessly on mobile data, the same Wi-Fi, and different Wi-Fi networks.

## 1. Set Up MongoDB Atlas

1. Create a free M0 cluster on [MongoDB Atlas](https://www.mongodb.com/cloud/atlas).
2. Create a dedicated database user with a strong random password.
3. Under **Network Access**, allow connections from your Render service (static outbound IPs on paid tiers, or restricted temporary CIDR during initial setup).
4. Copy the `mongodb+srv://...` connection string.

## 2. Deploy Backend via Docker on Render

Option A — Using `render.yaml` Blueprint:
1. Push this repository (without `.env`, secrets, or keystores) to GitHub/GitLab.
2. In Render, choose **New → Blueprint** and select the repository.
3. Render reads `render.yaml`, builds `backend/Dockerfile`, and monitors `/api/v1/health`.

Option B — Manual Web Service:
- **Runtime**: Docker
- **Root Directory**: `backend`
- **Dockerfile Path**: `Dockerfile`
- **Health Check Path**: `/api/v1/health`

## 3. Required Render Environment Variables

| Variable | Required | Notes |
|---|---|---|
| `NODE_ENV` | Yes | `production` |
| `PORT` | Yes | `4000` (Render may override; server binds `0.0.0.0:PORT`) |
| `MONGODB_URI` | Yes | Atlas `mongodb+srv://...` URI (secret) |
| `MONGODB_DB_NAME` | Yes | `quickkart` |
| `JWT_SECRET` | Yes | At least 32 random chars (Render can auto-generate) |
| `CORS_ORIGINS` | Yes | e.g. `https://localhost,capacitor://localhost,https://your-web-app.example.com` |
| `GOOGLE_MAPS_API_KEY` | Optional | Server-side Geocoding API key |
| `OLA_API_ENABLED` | Optional | `false` until partner approval granted |
| `OLA_API_BASE_URL` | Optional | Approved HTTPS base URL |
| `OLA_APP_TOKEN` | Optional | Secret partner token |
| `UBER_API_ENABLED` | Optional | `false` until partner approval granted |
| `UBER_COMPARISON_POLICY_APPROVED` | Optional | `false` until written Uber § II B approval granted |
| `UBER_API_BASE_URL` | Optional | Approved HTTPS base URL |
| `UBER_SERVER_TOKEN` | Optional | Secret token |
| `LLM_API_PROVIDER` | Optional | `disabled`, `openai-compatible`, or `gemini` |
| `LLM_API_BASE_URL` | Optional | Required if custom OpenAI-compatible host |
| `LLM_API_KEY` | Optional | Secret backend-only LLM key |
| `LLM_MODEL` | Optional | Model identifier |

## 4. Point the Frontend/Android App to Render

Set `frontend/.env`:

```env
VITE_API_BASE_URL=https://<your-service>.onrender.com/api/v1
```

Rebuild and sync Android (`npm run build && npx cap sync android`).
