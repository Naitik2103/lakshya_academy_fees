# Lakshya Academy — Academy Management & Fee Management System

A full-stack commercial SaaS platform for multi-branch academic operations, student/faculty management, immutable fee ledgers, Razorpay online payments, automated PDF receipts, financial analytics, and role-scoped portals.

## Project Structure

```text
lakshya_acad/
├── client/                  # React 19 + TypeScript + Vite + Tailwind CSS v4 SPA (Vercel)
│   ├── src/
│   │   ├── components/      # Brand logo, UI primitives, DataTable, modals, layout shell
│   │   ├── context/         # AuthContext + parent child switcher
│   │   ├── lib/             # Configurable API client (VITE_API_URL) & formatting utils
│   │   └── pages/           # Role dashboards & management modules
│   ├── .env.example
│   ├── postcss.config.js
│   ├── vercel.json          # SPA rewrite fallback & asset cache headers
│   └── vite.config.ts
├── server/                  # Node.js + Express 5 + Prisma API (Render / Node host)
│   ├── prisma/
│   │   ├── migrations/      # Prisma PostgreSQL migrations
│   │   ├── schema.prisma    # 20-table relational database schema
│   │   └── seed.ts          # Initial roles, branches, courses, students, ledgers
│   ├── src/
│   │   ├── config/          # Environment validation & Prisma singleton
│   │   ├── middleware/      # JWT auth, RBAC, Zod validation, rate limiting, error handler
│   │   ├── routes/          # Modular REST API routes + /api/health
│   │   ├── services/        # Fee calculator, Razorpay HMAC, PDFKit receipt generator, audit & reminders
│   │   └── tests/           # Vitest unit & Supertest integration tests
│   └── .env.example
├── .gitignore
├── deployment-notes.md      # Full Vercel + Render + Neon deployment guide
└── package.json
```

## Quick Start (Local Development)

1. Copy environment templates:
   - `server/.env.example` -> `server/.env` (set `DATABASE_URL` and `JWT_SECRET`)
   - `client/.env.example` -> `client/.env` (optional locally; Vite proxies `/api` to `http://localhost:5000`)
2. Install dependencies and generate Prisma Client:
   ```bash
   npm install
   npm --prefix server install
   npm --prefix client install
   npm run db:generate
   ```
3. Sync database & seed initial data:
   ```bash
   npm run db:push
   npm run db:seed
   ```
4. Run development servers:
   ```bash
   npm run dev
   ```
5. Run production build & test suite:
   ```bash
   npm run build
   npm test
   ```

## Production Deployment

See [deployment-notes.md](file:///c:/Users/Asus/Desktop/lakshya_acad/deployment-notes.md) for complete step-by-step instructions to deploy:
- **Frontend (`client/`)** on **Vercel**
- **Backend (`server/`)** on **Render**
- **Database** on **Neon PostgreSQL**

## Default Demo Accounts (Password: `Password@123`)

- **Super Admin**: `arjun.mehta@lakshyaacademy.edu.in`
- **Branch Admin (Pune)**: `priya.deshmukh@lakshyaacademy.edu.in`
- **Teacher (Pune Physics)**: `rohit.sharma@lakshyaacademy.edu.in`
- **Student**: `aarav.kulkarni@student.lakshya.edu.in`
- **Parent (2 Linked Children)**: `rajesh.kulkarni@gmail.com`
