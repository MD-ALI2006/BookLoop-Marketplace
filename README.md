# BookLoop – Online Second-Hand Book Marketplace

**Live demo:** https://bookloop-ce3i.onrender.com (free Render instance: the first visit after a quiet spell can take about a minute to wake up). Every push to `main` deploys automatically.

Students struggle to find affordable textbooks while usable books sit unused at home.
BookLoop connects buyers and sellers of pre-owned books: sellers list a book with photos,
buyers search and send a buy request, and contact details are exchanged only once the
seller accepts.

**Features**

- Registration (name, email, **mobile number**, college) and sign-in with an httpOnly cookie session; an **Account** page to update name, phone and college
- Listings with up to 4 photos; **edit a listing** later, including adding, removing and reordering photos
- Search and filters (category, condition, price, sort)
- Buy requests with an optional offer; the seller accepts or declines, and **email and phone number** are shared with both sides only on acceptance
- **Cart and checkout**: add books from several sellers, then send all the buy requests in one go (payment happens in person at pickup)
- **Purchase history**: when a seller marks a book handed over (sold), it appears in the buyer's Purchases tab with the price paid, date, book details and the seller's contact details, even if the listing is later deleted
- **Book age**: sellers enter the year they got the book; buyers see "About 2 years old"
- Categories include **Computer Science**
- **Saved books** (heart on any book) with a Saved tab in the dashboard
- **Public seller profiles** with what they have for sale and how many they've sold
- **"More in this subject"** recommendations on every book page, plus **Share / copy link**
- **View counts** for sellers (views by the owner aren't counted, and buyers never see them)
- A **live badge** in the header for buy requests waiting on you
- **Dark mode**: follows the system setting, with a toggle that remembers your choice
- **3D**: a shelf whose books pull out and turn to show their covers, and an interactive 3D book
  on each listing that follows your pointer and opens a full-size photo viewer

---

## 1. Tech stack

| Layer | Choice | Why |
| --- | --- | --- |
| UI | **React 19** + **React Router 7**, plain **HTML/CSS/JS** | Component model without a CSS framework; design tokens in CSS custom properties |
| Build | **Vite 7** | Instant dev server, HMR, dev proxy, optimised production build |
| API | **Node.js + Express 5** | Express 5 forwards rejected promises to the error handler, so no `try/catch` in every controller |
| Database | **MongoDB** + **Mongoose 8** | Flexible documents for listings, schema validation and indexes in one place |
| Images | **Cloudinary** (optional), local-disk fallback | Works with zero setup locally; add three env vars to use Cloudinary |
| Validation | **zod** | One schema per request: parses, trims, coerces and rejects in a single step |
| Auth | **JWT in an httpOnly cookie** + **bcrypt** | The token is not readable from JavaScript, so an XSS bug cannot steal sessions |
| Security | **helmet**, **cors**, **express-rate-limit** | Security headers, origin allow-list, brute-force protection on sign-in |
| Tests | `node:test` + **supertest** | No extra test framework; runs against a separate test database |

---

## 2. Getting started

Requirements: **Node 20.19+** (Node 22+ recommended) and **MongoDB** running locally, or an Atlas URI.

```powershell
npm install
```

```powershell
Copy-Item server/.env.example server/.env
```

Then set `JWT_SECRET` in `server/.env` to a long random string:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

```powershell
npm run seed
```

The seed adds three demo accounts and 15 books. Running it again replaces **only** those demo
accounts and their data; accounts people registered themselves are kept.

**Where the data lives:** the database named in `MONGODB_URI`, by default
`bookloop_marketplace` on your local MongoDB (in Compass: `bookloop_marketplace` → `users`, `books`,
`buyrequests`). New sign-ups are stored in its `users` collection with the password hashed.

```powershell
npm run dev
```

Open http://localhost:5173. The API runs on http://localhost:5000.

**Demo accounts** (created by `npm run seed`, all with password `bookloop123`):
`ananya@bookloop.test`, `rahul@bookloop.test`, `sara@bookloop.test`.

> `npm install` at the root installs both apps: the root `package.json` declares `client` and
> `server` as **npm workspaces**, so there is one lockfile and one `node_modules`.

---

## 3. Vite setup and configuration

### How the client was initialised

The standard way to start a React app with Vite:

```powershell
npm create vite@latest client -- --template react
```

That creates `index.html` (the real entry point; Vite serves it and injects your module),
`src/main.jsx`, `vite.config.js` and a `package.json` with the four scripts below. This project
keeps that layout and adds routing, an API layer and an ESLint flat config.

### `client/vite.config.js` – the dev proxy

```js
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');        // read .env files inside the config
  const apiTarget = env.API_PROXY_TARGET || 'http://localhost:5000';

  return {
    plugins: [react()],
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        '/api':     { target: apiTarget, changeOrigin: true },
        '/uploads': { target: apiTarget, changeOrigin: true },
      },
    },
    // …preview proxy + build options
  };
});
```

**Why proxy instead of calling `http://localhost:5000` directly?**

- The browser only talks to `localhost:5173`, so API calls are **same-origin**: no CORS
  preflights, and the httpOnly auth cookie is a normal first-party cookie.
- The client code uses relative URLs (`/api/books`, `/uploads/x.jpg`) that work unchanged in
  production, where Express serves the built client from the same origin.
- `/uploads` is proxied too, so locally stored book photos load in development.

### npm scripts

| Where | Script | What it does |
| --- | --- | --- |
| client | `dev` | `vite` – dev server with HMR and the proxy on :5173 |
| client | `build` | `vite build` – minified, hashed, code-split bundle in `client/dist` |
| client | `lint` | `eslint .` – flat config with React Hooks and Fast Refresh rules |
| client | `preview` | `vite preview` – serves `dist` locally on :4173 (proxy included) to check a build |
| server | `dev` | `node --watch-path=src src/server.js` – restarts only when server code changes |
| server | `start` | `node src/server.js` – production start |
| server | `test` / `lint` / `seed` | API tests, ESLint, demo data |
| root | `dev` | Runs server and client together with `concurrently` |
| root | `build`, `start`, `lint`, `test`, `seed` | Forward to the right workspace |

### Environment variables (`VITE_*`)

- Only variables prefixed with **`VITE_`** reach browser code, as `import.meta.env.VITE_*`.
- They are **inlined at build time** and visible to anyone who opens DevTools, so never put
  secrets in them. Secrets (JWT, Cloudinary, DB) live only in `server/.env`.
- Files load in this order (later wins): `.env`, `.env.local`, `.env.[mode]`, `.env.[mode].local`.
  `*.local` files are git-ignored.
- `vite.config.js` can read **every** variable via `loadEnv(mode, cwd, '')`. That is how
  `API_PROXY_TARGET` configures the proxy without being exposed to the browser.

| File | Variable | Purpose |
| --- | --- | --- |
| `client/.env` | `VITE_API_URL` | Empty by default (relative URLs). Set only if the API is on another domain. |
| | `VITE_APP_NAME` | Display name used in page titles |
| | `API_PROXY_TARGET` | Where the dev/preview proxy sends `/api` and `/uploads` |
| `server/.env` | `NODE_ENV`, `PORT` | Mode and port |
| | `MONGODB_URI` | Connection string |
| | `JWT_SECRET`, `JWT_EXPIRES_IN` | Session signing; must be at least 32 characters in production (enforced at boot) |
| | `CLIENT_ORIGIN` | Comma-separated CORS allow-list |
| | `CLOUDINARY_*` | Optional; when all three are set, images go to Cloudinary |

The server validates its environment with zod at startup (`server/src/config/env.js`) and exits
with a clear message if anything is missing or malformed, instead of failing later at runtime.

---

## 4. Folder structure

```
BookLoop-Marketplace/
├── package.json              # npm workspaces + scripts that run both apps
├── client/                   # React single-page app (Vite)
│   ├── index.html            # Vite entry: fonts, meta tags, #root
│   ├── vite.config.js        # React plugin, /api + /uploads proxy, build chunking
│   ├── public/               # Served as-is at the site root: favicon, theme-init.js (sets the theme before first paint)
│   └── src/
│       ├── api/              # fetch wrapper + one module per resource; the only code that knows URLs
│       ├── components/       # Reusable UI: Button, Field, BookTile, Shelf, Book3D, BookForm, ImagePicker, Lightbox, SaveButton…
│       ├── context/          # App-wide state providers: AuthProvider (current user), ToastProvider
│       ├── hooks/            # useAsync (abortable loading), useAuth, useToast, useDebounce, useDocumentTitle
│       ├── pages/            # One component per route, lazy-loaded: Home, Browse, BookDetail, Sell, EditBook, Seller, Dashboard, Auth
│       ├── styles/           # tokens.css (design tokens), base, components, pages
│       └── utils/            # Pure helpers: constants, INR formatting, client-side validators, cover colors, photo items
└── server/                   # Express REST API
    ├── src/
    │   ├── app.js            # Builds the Express app (middleware order, routes, errors); no listen(), so it's testable
    │   ├── server.js         # Connects to MongoDB, starts listening, shuts down gracefully
    │   ├── config/           # Validated env, DB connection, Cloudinary client, shared enums
    │   ├── controllers/      # Request handlers: read validated input, call models/services, shape the response
    │   ├── middleware/       # auth guards, zod validation, upload limits + magic-byte check, rate limits, error handler
    │   ├── models/           # Mongoose schemas + indexes: User, Book, BuyRequest
    │   ├── routes/           # URL → middleware chain → controller; no logic
    │   ├── services/         # Logic with side effects that controllers share: JWT/cookies, image storage
    │   └── utils/            # ApiError class, zod request schemas, regex escaping
    ├── scripts/seed.js       # Demo data (refuses to run in production)
    ├── tests/                # API tests with supertest against a separate test database
    └── uploads/              # Local image storage when Cloudinary isn't configured (git-ignored)
```

**The rule that keeps it scalable:** routes only wire middleware, controllers only translate
HTTP to and from calls, services own side effects, and models own data rules. On the client,
pages compose components and only `src/api/` knows endpoint URLs.

---

## 5. API reference

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/health` | – | Liveness + DB readiness (503 if DB down) |
| POST | `/api/auth/register` | – | `{ name, email, password, phone, college? }` (10-digit Indian mobile), sets session cookie; 409 if the email is taken |
| POST | `/api/auth/login` | – | `{ email, password }`, sets session cookie |
| POST | `/api/auth/logout` | – | Clears cookie |
| GET | `/api/auth/me` | optional | `{ user }` or `{ user: null }`; includes your own phone, saved and cart ids |
| PATCH | `/api/auth/me` | ✔ | `{ name?, phone?, college? }` – update your account |
| GET | `/api/books` | – | `?q&category&condition&minPrice&maxPrice&sort&page&limit` |
| GET | `/api/books/mine` | ✔ | Your listings with pending-request counts |
| GET | `/api/books/:id` | optional | Book + `viewer.isOwner` / `viewer.myRequest`; counts a view for non-owners |
| GET | `/api/books/:id/similar` | – | Up to 4 available books in the same category, closest in price |
| POST | `/api/books` | ✔ | `multipart/form-data`: fields (incl. `purchaseYear`) + 1–4 `images` |
| PATCH | `/api/books/:id` | owner | Update fields or `status` (available / reserved / sold); `mrp: null` clears the MRP. Setting `sold` completes the sale with the accepted buyer |
| PUT | `/api/books/:id/photos` | owner | `multipart/form-data`: `keep` (JSON array of photo ids, in order) + new `images`; 1–4 in total |
| DELETE | `/api/books/:id` | owner | Removes listing and its images, cancels open requests |
| POST | `/api/requests` | ✔ | `{ bookId, message?, offerPrice? }` |
| GET | `/api/requests/incoming` | ✔ | Requests on your books |
| GET | `/api/requests/outgoing` | ✔ | Requests you sent |
| PATCH | `/api/requests/:id` | seller / buyer | `accepted` / `declined` (seller), `cancelled` (buyer) |
| GET | `/api/requests/summary` | ✔ | `{ pendingIncoming }` for the header badge |
| GET | `/api/requests/purchases` | ✔ | Your purchase history (completed requests with a snapshot of the book and the seller's contact) |
| GET | `/api/cart` | ✔ | Books in your cart, in the order added |
| PUT / DELETE | `/api/cart/:bookId` | ✔ | Add / remove a book (idempotent; not your own or unavailable books; up to 20) |
| POST | `/api/cart/checkout` | ✔ | `{ message? }` – one buy request per cart book; returns `{ placed, skipped, cart }` |
| GET | `/api/saved` | ✔ | Your saved books (newest first; deleted listings are pruned) |
| PUT / DELETE | `/api/saved/:bookId` | ✔ | Save / unsave a book (idempotent); returns `{ saved }` ids |
| GET | `/api/users/:id` | – | Public seller profile: name, college, join date, books for sale, sold count. Never email or phone |

Errors always look like `{ "error": { "message": "…", "fields": { "price": "…" } } }`.

---

## 6. Security, validation and error handling

**Authentication**
- Passwords hashed with bcrypt (12 rounds) and never returned (`select: false` + `toJSON` transform).
- JWT signed with a pinned algorithm (HS256) and stored in an `httpOnly`, `SameSite=Lax` cookie
  (`Secure` in production). Nothing is kept in `localStorage`.
- Failed logins return the same message and take the same time whether or not the email exists
  (a dummy bcrypt compare runs), so they don't reveal which emails are registered.
- Sign-in and sign-up are rate-limited to 20 per 15 minutes per IP; the whole API to 600.

**Input validation**
- Every route parses `params`, `query` and `body` with a zod schema before the controller runs.
  Only typed, trimmed and bounded values reach MongoDB, which also blocks NoSQL operator
  injection (`{ "email": { "$gt": "" } }` → 400). A sanitiser strips `$` and `.` keys as a second layer.
- Search input is regex-escaped (no ReDoS or broken queries from `c++`).
- Uploads: at most 4 files of 5 MB, JPEG/PNG/WebP only, checked by **magic bytes** and not just
  the client-supplied MIME type. Files get random UUID names (no path traversal or overwrites).
  Files are persisted only after validation passes and are rolled back if the DB write fails.
- The client mirrors the rules for instant feedback, and the server remains the source of truth.
  Its field errors appear inline under the same inputs.

**Authorisation and integrity**
- Ownership is checked on every update and delete. Only the seller can accept or decline, and only the buyer can cancel.
- Contact emails are revealed only after a request is accepted.
- A unique partial index prevents duplicate open requests. Accepting uses an atomic
  `findOneAndUpdate({ status: 'available' })`, so two concurrent accepts cannot both reserve a book.

**HTTP hardening**
- `helmet` (CSP, `nosniff`, frameguard…), `x-powered-by` off, JSON body limit 100 kB,
  CORS allow-list with credentials, `trust proxy` in production for correct IPs behind a load balancer.
- API responses are `Cache-Control: no-store`, because they depend on who is signed in.

**Error handling**
- One central error handler maps zod, Mongoose, Multer, duplicate-key and JSON-parse errors to
  400/404/409/413 responses with readable messages.
- Unknown errors are logged in full on the server and returned as a generic 500. Stack traces are
  included only outside production.
- The client turns network failures and 5xx responses into plain-language messages with a retry.
  Pages show empty, loading and error states instead of blank screens.
- The process shuts down gracefully on SIGINT/SIGTERM (finishes in-flight requests, closes the DB).

---

## 7. Production build and deployment

```powershell
npm run build
```

```powershell
$env:NODE_ENV="production"; npm start
```

With `NODE_ENV=production`, Express serves `client/dist` and falls back to `index.html` for
client-side routes, so the whole app deploys as **one service** on one origin. Typical hosting:
Render or Railway for the app, MongoDB Atlas for the database, Cloudinary for images (a
server's local disk is usually wiped on redeploy, so use Cloudinary in production).

Checklist: strong `JWT_SECRET`, `CLIENT_ORIGIN` set to your domain, Cloudinary variables set,
Atlas IP allow-list configured, and HTTPS so the `Secure` cookie flag works.

---

## 8. Design notes

- **Palette:** bookcloth green `#1E4636` for actions and structure, cool paper `#F7F8F6` as the
  background, ink `#17211C` for text, and mustard `#E4B43C` reserved for prices.
- **Type:** *Literata*, a typeface designed for long-form reading, for titles; *Schibsted Grotesk*
  for the interface.
- **Signature element:** listings without a photo get a generated cloth-bound cover (a colour picked
  deterministically from the title), and the home page opens on a shelf of real listing spines
  you can click.
- **Dark mode:** a second set of the same tokens (deep green-black paper, warm off-white ink, a
  lighter green `--accent` for text so it stays readable). Green *fills* keep white text in both
  themes. The chosen theme is applied by an external `theme-init.js` before React loads, so there's
  no white flash, and the production CSP (`script-src 'self'`) still allows it.
- **3D, without WebGL:** pure CSS 3D transforms, so they're GPU-composited and add no library weight.
  Shelf spines are `preserve-3d` boxes with a page-block top and a cover face folded back 90°; on
  hover or keyboard focus the book slides out and turns to show its cover. The listing page shows a
  six-faced book (cover, back, spine, three page edges) that turns toward your pointer. Book tiles
  open slightly on their spine when hovered. With `prefers-reduced-motion`, the entrance animations
  are off and the book no longer follows the pointer.
- **Quality floor:** keyboard focus rings, labelled inputs with `aria-invalid` and `aria-describedby`,
  a skip link, native `<dialog>` for confirmations, `prefers-reduced-motion` respected, and layouts
  checked down to 375 px wide.
