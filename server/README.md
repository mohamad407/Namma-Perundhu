# Namma Perundhu signing server

Issues signed Cloudinary upload parameters to signed-in, non-blocked users. The Cloudinary API secret stays here.

## Endpoints
- `GET /api/health`: `{ ok: true }`
- `POST /api/uploads/signature`: requires `Authorization: Bearer <Firebase ID token>`. Returns `cloudName`, `apiKey`, `timestamp`, `folder`, `allowed_formats`, `signature`.

## Configuration (environment only, never committed)
| Variable | Required | Notes |
|---|---|---|
| `CLOUDINARY_CLOUD_NAME` | yes | |
| `CLOUDINARY_API_KEY` | yes | |
| `CLOUDINARY_API_SECRET` | yes | Secret. Host secret only. |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | in production | Service account JSON as a secret string. Without it, Application Default Credentials are used locally. |
| `ALLOWED_ORIGINS` | no | Comma-separated browser origins. Default `http://localhost:5173`. |
| `ADMIN_EMAILS` | no | Comma-separated Google emails that become admin on sign-in. |
| `PORT` | no | Default 8080. |

## Commands
```bash
cd server
npm install
npm run typecheck
npm test
npm run dev      # local development
npm run build && npm start
```
