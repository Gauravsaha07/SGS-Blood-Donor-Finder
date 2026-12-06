# BloodConnect — Emergency Blood Donor Finder

> When every minute matters, stop searching WhatsApp groups. Find verified, eligible blood donors near the hospital — instantly.

BloodConnect is a full-stack MERN platform that connects patients' families with nearby, verified blood donors during medical emergencies. It matches requests by blood group and distance, tracks donor eligibility automatically, ranks the best donors with an AI-assisted engine, and lets both sides coordinate in real time through private built-in chat.

---

## The Problem & Solution

In emergencies, families scramble across WhatsApp groups, phone calls, and social media to find blood and lose critical hours doing it. There is no single place that shows **who is nearby, who is available, and who is actually eligible to donate right now.**

BloodConnect coordinates patients and donors in one platform:

1. Requesters post an urgent blood request with the hospital location.
2. Only **verified, available, eligible, and compatible** donors nearby are alerted in real time (expanding radius: `5 km → 15 km → 50 km`).
3. A donor accepts, a private Socket.io chat opens instantly, and both sides coordinate directly.
4. Donors' eligibility (age 18–65, weight ≥ 45 kg, 90/120-day gap since last donation) is tracked automatically.

---

## Features

### For Blood Donors
- Register as a donor with blood group, date of birth, gender, weight, last donation date, and home neighborhood pin
- **18–65 age restriction** and **≥ 45 kg minimum weight** enforced on both frontend and backend
- **Availability toggle**: ON means you appear in active donors and receive alerts; OFF hides you from alerts and moves you to the inactive section
- **Automatic eligibility tracker** with next eligible date and day countdown
- Real-time emergency alerts with Accept / Decline and instant coordination chat
- Donation history & 7-day "Still available?" reminders (auto-turns OFF after 3 days without confirmation)

### For Requesters (Patients / Families)
- Register as a requester and upgrade to a verified donor anytime from Account Settings
- Donors can also create emergency blood requests for their own family
- Create blood requests (patient details, blood group, 1–10 units, urgency, required-by date/time, hospital pinned on OpenStreetMap or optional Google Maps)
- Live request tracker: units fulfilled vs required, notified count, accepted donors with Chat button, escalation timeline
- Confirm completed donations, which atomically increments `unitsFulfilled`, logs a `DonationRecord`, updates `lastDonationDate` / `nextEligibleDate`, turns donor availability OFF, and closes pending notifications when fulfilled

### Find Nearest Blood Donors
- Three visually separated sections in order:
  1. **AI Recommended — Top 3** (rank badge `#1`–`#3` + Gemini AI or fallback insight)
  2. **Other available donors** sorted by distance
  3. **Currently unavailable / inactive donors** (dimmed, sorted by distance, cannot be notified)
- Privacy-preserving interactive map view (OpenStreetMap / Leaflet by default, or Google Maps if configured) showing approximate ~500m area circles only (never exact pins)
- "Notify this donor" sends a targeted request alert directly

### Real-time Chat & Safety
- Socket.io chat opened automatically when a donor accepts a request
- Typing indicator, delivered/seen read receipts, online presence, unread counts, pagination, and optimistic UI
- Phone numbers and emails are **never auto-revealed** anywhere; donors may choose to share their number inside chat
- Block and Report tools in the chat header

---

## How Donor Ranking Works

1. **Deterministic server scoring.** Combines distance (road distance via Google Distance Matrix when `GOOGLE_MAPS_API_KEY` is configured, otherwise Haversine straight-line distance), availability, eligibility, exact vs compatible blood group match, responsiveness rate, and recent confirmation activity. Distance is never computed by AI.
2. **Gemini AI insights (`@google/genai`).** The top 3 pre-ranked candidates are sent as anonymized structured JSON (no names, phones, emails, or exact coordinates) to `POST /api/donors/ai-insights`, which returns a short summary and one-line explanation per donor ID, cached for 5 minutes with an 8-second timeout.
3. **Graceful fallback.** If Gemini or Google Maps keys are missing or unavailable, the server uses straight-line Haversine distance and deterministic template explanations while keeping the ranking intact.

---

## Privacy by Design

- Phone numbers and emails are never returned in donor search results, request responses, or public endpoints
- Exact donor coordinates are never exposed; search results return deterministic ~500m fuzzed areas
- Contact details are shared only if a user voluntarily sends them inside private chat
- OTPs are HMAC-SHA256 hashed, expire via TTL index, and enforce max attempt & resend cooldown limits
- Passwords use bcrypt (cost 12) and auth sessions use `httpOnly` `sameSite` cookies

---

## Eligibility Rules & Blood Compatibility

| Rule | Value |
|------|-------|
| Age | 18 to 65 years |
| Minimum weight | 45 kg |
| Gap after last donation (male) | 90 days |
| Gap after last donation (female / other) | 120 days |

Final donor eligibility is always decided at hospital medical screening.

| Recipient | Can receive from |
|-----------|------------------|
| A+ | A+, A-, O+, O- |
| A- | A-, O- |
| B+ | B+, B-, O+, O- |
| B- | B-, O- |
| AB+ | A+, A-, B+, B-, AB+, AB-, O+, O- |
| AB- | A-, B-, AB-, O- |
| O+ | O+, O- |
| O- | O- |

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Vite, React Router v6, Tailwind CSS, TanStack Query, React Hook Form, Zod, Framer Motion, Lucide Icons, Sonner |
| Backend | Node.js 20+, Express, Mongoose, Socket.io 4 |
| Database | MongoDB (2dsphere geospatial indexes, TTL indexes) |
| Auth & Security | JWT in `httpOnly` cookies, bcrypt (cost 12), Helmet, CORS, `express-rate-limit`, custom NoSQL/XSS sanitization, Zod validation |
| AI & Maps | Official `@google/genai` SDK, Leaflet + `react-leaflet` (OpenStreetMap + Nominatim default), optional `@react-google-maps/api` & Distance Matrix |
| Media & Jobs | Cloudinary v2 + Multer memory storage, `node-cron` |

---

## Maps & Geocoding (Keyless by Default)

- **Default (No API Key Required):** BloodConnect uses **Leaflet + OpenStreetMap** tiles and **Nominatim** search/reverse-geocoding by default across donor registration, Become a Donor, donor profile editing, creating blood requests, and Find Nearest Donors. Search is scoped to India (`countrycodes=in`) by default with a worldwide toggle, debounced (500 ms), cached in memory, and throttled to ≤ 1 request/second. Distance and ETA automatically use straight-line Haversine distance.
- **Optional Google Maps Upgrade:** If `VITE_GOOGLE_MAPS_API_KEY` (client) and/or `GOOGLE_MAPS_API_KEY` (server) are provided, the app automatically upgrades the map picker to Google Maps + Places Autocomplete and uses Google Distance Matrix for road distances.
- **Production Note:** OpenStreetMap's public Nominatim API is intended for light/development usage (≤ 1 req/sec). For high-traffic production deployments, use a dedicated geocoding provider or self-hosted Nominatim/Pelias instance.

---

## Project Structure

```
SGS-Blood-Donor-Finder/
├── package.json                # Root server dependencies & concurrently dev/build scripts
├── .env                        # Server environment variables (gitignored)
├── .env.example                # Server env template (keys only)
├── server/
│   ├── app.js                  # Express middleware & routes
│   ├── server.js               # Entry point (DB first -> HTTP + Socket.io + scheduler)
│   ├── config/
│   │   ├── dbConfig.js         # Mongoose connection
│   │   └── env.js              # Zod env validation & integration status
│   ├── constants/
│   │   └── bloodRules.js       # Blood groups, compatibility, eligibility & escalation rules
│   ├── controllers/            # auth, user, donor, request, search, notification, chat, public
│   ├── middleware/             # auth, errorHandler, rateLimiter, upload, validate
│   ├── models/                 # User, Otp, BloodRequest, RequestResponse, Notification, Conversation, Message, DonationRecord, Report
│   ├── routes/                 # REST API routers
│   ├── seed/
│   │   └── seedData.js         # Demo seed script (refuses NODE_ENV=production)
│   ├── services/               # otp, cloudinary, maps, ranking, gemini, notification, scheduler
│   ├── sockets/
│   │   └── socketHandler.js    # Cookie-authenticated Socket.io real-time events
│   └── utils/                  # apiResponse, asyncHandler, eligibility, geo, sanitize, validators
└── client/                     # React 18 + Vite frontend
    ├── .env                    # Client VITE_ env variables (gitignored)
    ├── .env.example            # Client env template
    └── src/
        ├── api/                # Axios client & typed endpoint helpers
        ├── components/         # ui, layout, donor, map
        ├── constants/          # Blood compatibility & UI constants
        ├── context/            # AuthContext, SocketContext, ThemeContext
        ├── pages/              # LandingPage, Auth, Dashboards, Requests, FindDonors, Notifications, Chats, Account, 404
        ├── routes/             # Protected & Guest-only route guards
        └── utils/              # Client form validators
```

---

## Getting Started

### Prerequisites
- **Node.js 20+** (tested on Node v24)
- **MongoDB** database (Atlas or local)
- Optional keys: Gemini (`GEMINI_API_KEY`), Google Maps (`GOOGLE_MAPS_API_KEY`, `VITE_GOOGLE_MAPS_API_KEY`), Cloudinary (`CLOUDINARY_URL` or `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET`)

### 1. Install Dependencies

```bash
# Root (backend + concurrently)
npm install

# Frontend
npm --prefix client install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` in the root folder and `client/.env.example` to `client/.env`.

**Server (`.env`)**

| Variable | Description | Default / Example |
|----------|-------------|-------------------|
| `PORT` | Backend API port | `5511` |
| `DATABASE_URI` | MongoDB connection string (required) | — |
| `NODE_ENV` | `development` or `production` | `development` |
| `JWT_SECRET` | Secret for signing JWT cookies (required) | — |
| `JWT_EXPIRES_IN` | Token lifetime | `7d` |
| `CLIENT_URL` | Frontend origin for CORS & Socket.io | `http://localhost:5173` |
| `OTP_MODE` | `demo` (OTP returned/shown) or `sms` | `demo` |
| `OTP_EXPIRES_MINUTES` | OTP expiry minutes | `5` |
| `OTP_MAX_ATTEMPTS` | Max failed OTP attempts | `5` |
| `OTP_RESEND_COOLDOWN_SECONDS` | Resend cooldown seconds | `30` |
| `RATE_LIMIT_ENABLED` | Enable API rate limiters (`true`/`false`) | `true` |
| `RATE_LIMIT_WINDOW_MS` | General limiter window | `900000` |
| `RATE_LIMIT_MAX` | Max API requests per window | `300` |
| `GEMINI_API_KEY` | Google Gemini API key (server only) | Optional |
| `GEMINI_MODEL` | Gemini model name | `gemini-3.5-flash-lite` |
| `GOOGLE_MAPS_API_KEY` | Optional server Distance Matrix key (uses Haversine without it) | Optional |
| `CLOUDINARY_URL` | `cloudinary://key:secret@cloud_name` | Optional |
| `CLOUDINARY_CLOUD_NAME` | Alternative Cloudinary config | Optional |
| `CLOUDINARY_API_KEY` | Alternative Cloudinary config | Optional |
| `CLOUDINARY_API_SECRET` | Alternative Cloudinary config | Optional |

**Client (`client/.env`)**

| Variable | Description | Example |
|----------|-------------|---------|
| `VITE_API_URL` | Backend REST API URL | `http://localhost:5511/api` |
| `VITE_SOCKET_URL` | Backend Socket.io URL | `http://localhost:5511` |
| `VITE_GOOGLE_MAPS_API_KEY` | Optional browser Google Maps JS key (uses Leaflet + OpenStreetMap when empty) | Optional |

### 3. Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Run backend (`node --watch`) and Vite frontend concurrently |
| `npm run server` | Run backend API only |
| `npm run client` | Run Vite frontend dev server only |
| `npm run seed` | Seed 25 demo donors across Ujjain, Indore, Bhopal & Dewas + 2 requesters + 3 requests |
| `npm run build` | Build production frontend bundle in `client/dist` |
| `npm run start` | Start backend in standard mode |
| `npm run lint` | Run ESLint across `server` and `client/src` |

---

## Demo Accounts

Run `npm run seed` (refuses to run in `NODE_ENV=production`) to populate 25 demo donors across Indore, Ujjain, Bhopal, and Dewas, plus 2 requesters and sample requests. All demo users have `phoneVerified: true` and `isDemo: true`.

**Password for all demo accounts:** `BloodDemo@123`

| Role | Email | City | Notes |
|------|-------|------|-------|
| Donor (`O+`) | `rohan.donor@bloodconnect.demo` | Indore | Eligible & Available |
| Donor (`O-`) | `vikram.donor@bloodconnect.demo` | Indore | Eligible & Available |
| Donor (`O+`) | `harsh.donor@bloodconnect.demo` | Ujjain | Eligible & Available |
| Requester | `aarav.requester@bloodconnect.demo` | Indore | Has active & fulfilled sample requests |
| Requester | `priya.requester@bloodconnect.demo` | Ujjain | Has partially fulfilled sample request |

---

## API & Socket Overview

All REST responses follow `{ success, message, data }`.

- **Public / Health:** `GET /api/health`, `GET /api/public/stats`
- **Auth:** `POST /api/auth/register`, `POST /api/auth/verify-otp`, `POST /api/auth/resend-otp`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `PATCH /api/auth/change-password`
- **Users:** `PATCH /api/users/me`, `POST /api/users/me/avatar`, `DELETE /api/users/me/avatar`, `POST /api/users/me/phone/request-change`, `POST /api/users/me/phone/verify`
- **Donor:** `POST /api/donor/upgrade`, `GET /api/donor/profile`, `PATCH /api/donor/profile`, `PATCH /api/donor/availability`, `POST /api/donor/availability/confirm`, `GET /api/donor/stats`, `GET /api/donor/history`
- **Requests:** `POST /api/requests`, `GET /api/requests/mine`, `GET /api/requests/:id`, `PATCH /api/requests/:id/cancel`, `POST /api/requests/:id/respond`, `POST /api/requests/:id/confirm-donation`, `POST /api/requests/:id/notify-donor`
- **Donor Search:** `GET /api/donors/search`, `POST /api/donors/ai-insights`
- **Notifications:** `GET /api/notifications`, `GET /api/notifications/unread-count`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`
- **Chat & Reports:** `GET /api/chats`, `GET /api/chats/:id/messages`, `PATCH /api/chats/:id/read`, `POST /api/chats/:id/block`, `POST /api/reports`

**Socket.io Events:**
- Server → Client: `notification:new`, `request:updated`, `request:accepted`, `message:new`, `message:seen`, `typing`, `presence`
- Client → Server: `message:send`, `typing:start`, `typing:stop`, `message:seen`, `conversation:join`

---

## Disclaimer & Author

BloodConnect only coordinates between donors and requesters. It does not replace hospitals, blood banks, or medical professionals. Final donor eligibility is always decided at medical screening.

Built by **Gaurav Saha**.
