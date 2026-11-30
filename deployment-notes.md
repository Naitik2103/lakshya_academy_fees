# Lakshya Academy — Production Deployment Notes

## 1. Deployment Architecture Decision

Lakshya Academy is a **monorepo with two independent runtime applications**:
- **`client/` (Frontend)**: React 19 + TypeScript + Vite static SPA -> **Deploy on Vercel**
- **`server/` (Backend)**: Node.js + Express 5 + Prisma ORM API -> **Deploy on Render (Web Service)** (or Railway / Fly.io)
- **Database**: **Neon Serverless PostgreSQL**

### Why Separate Backend Hosting (Render) Instead of Vercel Serverless Functions?
1. Express 5 + `express-rate-limit` relies on persistent memory/process state across requests.
2. `pdfkit` PDF receipt streaming and `multer` spreadsheet uploads (`5 MB`) run reliably in a persistent Node.js server without serverless cold starts or payload limits.
3. Prisma maintains an active PostgreSQL connection pool to Neon without spawning per-invocation connection storms.
4. Zero rewriting of existing Express routes or business logic is required.

---

## 2. Environment Variables Checklist

### Vercel (`client/` Root Directory)
| Variable | Value |
|---|---|
| `VITE_API_URL` | `https://<your-render-backend>.onrender.com` |

> Never put `DATABASE_URL`, `JWT_SECRET`, or `RAZORPAY_KEY_SECRET` into Vercel frontend variables.

### Render (`server/` Root Directory)
| Variable | Description |
|---|---|
| `NODE_ENV` | `production` |
| `PORT` | Provided automatically by Render (fallback `5000`) |
| `DATABASE_URL` | Neon PostgreSQL pooled connection string (`?sslmode=require`) |
| `JWT_SECRET` | Strong 64-character random string (`openssl rand -hex 32`) |
| `JWT_EXPIRES_IN` | `12h` |
| `CLIENT_URL` | `https://<your-vercel-domain>.vercel.app` (supports comma-separated origins) |
| `RAZORPAY_MODE` | `test` or `live` |
| `RAZORPAY_KEY_ID` | Razorpay Key ID |
| `RAZORPAY_KEY_SECRET` | Razorpay Key Secret |
| `RAZORPAY_WEBHOOK_SECRET` | Razorpay Webhook Secret |

---

## 3. Neon PostgreSQL Setup (Non-Destructive)

1. Create a project & database (`lakshya_academy`) on [Neon](https://neon.tech).
2. Copy the **Pooled connection string** (with `?sslmode=require`) into Render's `DATABASE_URL`.
3. From `server/` (with `DATABASE_URL` set to your Neon direct/pooled URL), apply the schema safely without resetting data:
   ```bash
   npx prisma migrate deploy
   ```
   *(If syncing an un-migrated schema for the first time on an empty Neon DB, you can also run `npx prisma db push` followed by `npm run db:seed` once for initial roles/settings/branches.)*
4. Never run `prisma migrate reset` or `prisma db push --force-reset` against production data.

---

## 4. Render Backend Deployment Steps

1. Push this repository to GitHub.
2. In Render, click **New + -> Web Service** and connect the GitHub repository.
3. Configure:
   - **Root Directory**: `server`
   - **Runtime**: `Node`
   - **Build Command**: `npm install && npm run build` (runs `prisma generate && tsc`)
   - **Start Command**: `npm start` (`node dist/server.js`)
   - **Health Check Path**: `/api/health`
4. Add all backend environment variables listed above.
5. Verify health endpoint after deploy: `GET https://<your-render-backend>.onrender.com/api/health` returns `{ "status": "ok", "database": "connected" }`.

---

## 5. Vercel Frontend Deployment Steps

1. In Vercel, click **Add New -> Project** and import the same GitHub repository.
2. Configure:
   - **Root Directory**: `client`
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Add Environment Variable:
   - `VITE_API_URL=https://<your-render-backend>.onrender.com`
4. Deploy. `client/vercel.json` automatically configures SPA fallback rewrites (`/((?!api/).*) -> /index.html`) so refreshing `/login`, `/dashboard`, `/students`, `/student`, or `/parent` works cleanly.
5. Copy your final Vercel URL (`https://...vercel.app`) back into Render's `CLIENT_URL` environment variable and redeploy/restart Render so CORS permits browser requests.

---

## 6. Razorpay Production Webhook Setup

1. In Razorpay Dashboard -> **Settings -> Webhooks**, add:
   - **Webhook URL**: `https://<your-render-backend>.onrender.com/api/payments/razorpay/webhook`
   - **Active Events**: `payment.captured`
   - **Secret**: Same value as `RAZORPAY_WEBHOOK_SECRET` in Render.
2. Set `RAZORPAY_MODE=live` along with live `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` when ready to accept real payments.
