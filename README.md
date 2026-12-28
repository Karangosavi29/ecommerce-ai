# GIRI Electronics

An online store for a local electronics shop, with Razorpay payments, an admin panel and a generative AI shopping assistant.

**Live site:** https://girielectronics.vercel.app/

## Features

**Shoppers**
- Browse, search and filter products
- Cart, wishlist, coupons and reviews
- Online payment with Razorpay, order history and cancellation
- Ask about a product or cart on WhatsApp
- AI assistant that suggests products from the catalogue

**Admin**
- Dashboard, products, orders, users, coupons and home page sections
- AI drafts for product descriptions and specifications (check them before publishing)
- Retry a failed refund

**Security and reliability**
- httpOnly cookie sessions with refresh token rotation
- Prices, totals, stock and coupons checked on the server
- Razorpay signature checks, protection against replayed payments, automatic refunds
- Input validation, rate limits and an origin check against cross-site requests

## Tech stack

| Part | Tools |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS, Zustand, Framer Motion, [React Bits](https://reactbits.dev) |
| Backend | Node.js, Express 5, Mongoose, BullMQ |
| Data | MongoDB, Redis |
| Services | Razorpay, Cloudinary, Groq (LLM), SMTP email |

## How it connects

```
                  Customer / Admin
                         |
                         v
          +------------------------------+
          |  React frontend (Vercel)     |----> Razorpay checkout popup
          +------------------------------+
                         |
                         |  REST API: /api/v1
                         v
          +------------------------------+
          |  Express backend             |
          +------------------------------+
             |          |            |
             v          v            v
          MongoDB     Redis      Outside services
          (data)      (cache,    - Razorpay (payments, refunds)
                      limits,    - Cloudinary (images)
                      queue)     - Groq (AI)
                        |
                        v
                   Email worker ----> SMTP email
```

## Run locally

You need Node.js 22 or newer, MongoDB as a replica set (MongoDB Atlas works) and Redis 6.2 or newer.

```bash
git clone https://github.com/Karangosavi29/ecommerce-ai.git
cd ecommerce-ai

# Backend
cd backend
npm install
cp .env.example .env      # Windows: copy .env.example .env
npm run dev

# Frontend (second terminal)
cd frontend
npm install
npm run dev               # http://localhost:5173
```

Create `frontend/.env`:

```
VITE_API_URL=http://localhost:5000/api/v1
```

To make an admin, sign up on the site and then run this in `backend`:

```bash
npm run make-admin -- you@example.com
```

## Environment variables

Start from `backend/.env.example`. It covers MongoDB, JWT secrets, Cloudinary, Razorpay, Groq, Redis, SMTP and CORS.

Optional backend settings not listed in that file:

| Variable | Purpose | Default |
|---|---|---|
| `REDIS_URL` | Hosted Redis with password or TLS | uses `REDIS_HOST` and `REDIS_PORT` |
| `API_RATE_LIMIT` | Requests per visitor per 15 minutes | `1000` |
| `AI_DAILY_LIMIT` | AI requests per day for the whole site | `500` |
| `TRUST_PROXY_HOPS` | Proxies in front of the API | `1` |

Optional frontend setting: `VITE_WHATSAPP_NUMBER` (digits only, with country code).

## Scripts

| Folder | Command | What it does |
|---|---|---|
| backend | `npm test` | Integration tests. Needs a local MongoDB replica set and Redis |
| backend | `npm run backfill-ratings` | Recalculates product ratings from reviews |
| frontend | `npm run typecheck` | TypeScript check |
| frontend | `npm run lint` | Lint |
| frontend | `npm run build` | Production build |

`npm test` empties the database named `ecommerce_test`. Do not point `TEST_MONGODB_URI` at data you want to keep.

## Deploy

**Backend**
- Start command `npm start`, root folder `backend`
- Set `NODE_ENV=production`
- Set `CORS_ORIGIN` to the frontend address with no trailing slash
- Add a Razorpay webhook to `https://<backend>/api/v1/payment/webhook` for `payment.captured` and `payment.failed`, and turn on auto-capture

**Frontend (Vercel)**
- Root folder `frontend`
- Set `VITE_API_URL=https://<backend>/api/v1`, then redeploy

**Login on Safari:** if the frontend and backend are on different domains, Safari may block the login cookies. Add this above the existing rewrite in `frontend/vercel.json`:

```json
{ "source": "/api/:path*", "destination": "https://<backend>/api/:path*" }
```

Then set `VITE_API_URL=/api/v1` on Vercel and `TRUST_PROXY_HOPS=2` on the backend.

## Credits

Some UI effects come from [React Bits](https://reactbits.dev) under MIT with Commons Clause. See `frontend/src/components/reactbits/LICENSE.md`.
