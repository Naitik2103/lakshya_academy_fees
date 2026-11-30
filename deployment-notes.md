# Lakshya Academy — Production Deployment Notes

## 1. Deployment Architecture Decision

Lakshya Academy is a **monorepo with two independent runtime applications**:
- **`client/` (Frontend)**: React 19 + TypeScript + Vite static SPA -> **Deploy on Vercel**
- **`server/` (Backend)**: Node.js + Express 4 (`^4.21.2`) + Prisma ORM (`^6.4.1`) API -> **Deploy on Render (Web Service)** (or Railway / Fly.io)
- **Database**: **PostgreSQL / Neon Serverless PostgreSQL** (`provider = "postgresql"`)

### Why Separate Backend Hosting (Render) Instead of Vercel Serverless Functions?
1. Express 4 + `express-rate-limit` relies on persistent memory/process state across requests.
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
| `FRONTEND_URL` | Optional alias merged with `CLIENT_URL` for CORS |
| `RAZORPAY_MODE` | `test` or `live` |
| `RAZORPAY_KEY_ID` | Razorpay Key ID |
| `RAZORPAY_KEY_SECRET` | Razorpay Key Secret |
| `RAZORPAY_WEBHOOK_SECRET` | Razorpay Webhook Secret |

---

## 3. Neon PostgreSQL Setup (Non-Destructive)

1. Create a project & database (`lakshya_academy`) on [Neon](https://neon.tech).
2. Copy the **Pooled connection string** (with `?sslmode=require`) into Render's `DATABASE_URL`.
3. From `server/` (with `DATABASE_URL` set to your Neon connection string), apply migrations safely without resetting data:
   ```bash
   npx prisma migrate deploy
   ```
4. Never run `prisma migrate reset` or `prisma db push --force-reset` against production data.

---

## 4. Initial Production Super Admin Setup Procedure

Do **not** run `npm run db:seed` in production (that script is blocked when `NODE_ENV=production` because it is for development demo fixtures). Instead, after running `prisma migrate deploy` and building `server/` (`npm run build`), run the idempotent production bootstrap once from `server/` (or Render Shell):

```bash
SUPER_ADMIN_NAME="Your Name" \
SUPER_ADMIN_EMAIL="admin@yourdomain.edu.in" \
SUPER_ADMIN_MOBILE="9800000000" \
SUPER_ADMIN_PASSWORD="StrongUniquePassword#2026" \
npm run bootstrap:admin
```

What `npm run bootstrap:admin` (`dist/scripts/bootstrapAdmin.js`) does safely:
- Ensures default `AcademySettings`, all 5 `Role` records, all 11 `Permission` / `RolePermission` entries, and an active `AcademicYear` exist without deleting or modifying existing records.
- Creates the initial `SUPER_ADMIN` user hashed with `bcryptjs` (12 salt rounds) only if no Super Admin exists yet.
- Rejects passwords shorter than 10 characters or matching dev placeholders.

---

## 5. Render Backend Deployment Steps

1. Push the repository (`https://github.com/Naitik2103/lakshya_academy_fees`) to GitHub.
2. In Render, click **New + -> Web Service** and connect the GitHub repository.
3. Configure:
   - **Root Directory**: `server`
   - **Runtime**: `Node`
   - **Build Command**: `npm install && npm run build` (runs `prisma generate && tsc`)
   - **Start Command**: `npm start` (`node dist/server.js`)
   - **Health Check Path**: `/api/health`
4. Add all backend environment variables listed above.
5. Verify health endpoint after deploy: `GET https://<your-render-backend>.onrender.com/api/health` returns `{ "status": "ok", "database": "connected" }`.
6. Open the Render Web Service **Shell** tab once and run `npx prisma migrate deploy` followed by the `npm run bootstrap:admin` command above.

---

## 6. Vercel Frontend Deployment Steps

1. In Vercel, click **Add New -> Project** and import `Naitik2103/lakshya_academy_fees`.
2. Configure:
   - **Root Directory**: `client`
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Add Environment Variable:
   - `VITE_API_URL=https://<your-render-backend>.onrender.com`
4. Deploy. `client/vercel.json` automatically configures SPA fallback rewrites (`/((?!api/).*) -> /index.html`) so refreshing `/login`, `/dashboard`, `/students`, `/student`, `/teacher`, or `/parent` works cleanly.
5. Copy your final Vercel URL (`https://...vercel.app`) back into Render's `CLIENT_URL` environment variable and redeploy/restart Render so CORS permits browser requests.

---

## 7. Razorpay Production Webhook Setup

1. In Razorpay Dashboard -> **Settings -> Webhooks**, add:
   - **Webhook URL**: `https://<your-render-backend>.onrender.com/api/payments/razorpay/webhook`
   - **Active Events**: `payment.captured`
   - **Secret**: Same value as `RAZORPAY_WEBHOOK_SECRET` in Render.
2. Set `RAZORPAY_MODE=live` along with live `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` when ready to accept real payments.
