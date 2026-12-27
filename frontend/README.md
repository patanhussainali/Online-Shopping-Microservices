# Fieldnote Market frontend

Responsive React storefront and development workspace for the Online Shopping Microservices application.

## Setup

Start MySQL and the existing discovery server, API Gateway, product, user, order and payment services using the repository's existing instructions. The gateway should be available at http://localhost:8080.

From the repository root, run

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

Open http://localhost:5173. The default gateway URL is configured in `.env.example` as `VITE_API_BASE_URL=http://localhost:8080`. Change `.env` if the gateway is elsewhere and restart Vite. Do not put secrets in frontend environment files.

```powershell
npm run build
npm run preview
```

The preview runs at http://localhost:4173. Vite forwards `/api` to the configured gateway in development and preview. A static deployment must serve the application with SPA fallback and forward `/api` to the gateway on the same origin.

## Pages

- `/`, `/products`, `/products/:id` — storefront, search, category filters, sorting and product details.
- `/register`, `/login` — registration and local customer selection.
- `/cart`, `/checkout` — persisted cart and order creation.
- `/dashboard` — live overview.
- `/dashboard/products`, `/dashboard/users` — product and customer management.
- `/dashboard/orders`, `/dashboard/orders/:id` — order management.
- `/dashboard/payments`, `/dashboard/payment-history` — simulated payments, history and refunds.
- `/dashboard/reports`, `/dashboard/profile`, `/dashboard/settings` — reports, selected customer profile and appearance.

The existing user API has no authentication endpoint or roles. Customer selection is a local development convenience and does not verify identity. The workspace and management actions are intended for local development and have no production authorization. No login or logout is simulated. Customer updates require a password because the existing user update DTO requires it.

The payment page is a simulation and collects no card or banking credentials. Orders send product IDs and quantities only. The order service calculates totals from product data. It checks availability but does not reserve or decrement stock. Categories and illustrations are derived from product names because the product API provides no category or image fields. Prices are displayed in INR as a storefront convention.

## Verification

```powershell
npm run test:render
npm run test:gateway-error
npm run build
```

The render check exercises the initial rendering of every route. The gateway-error check uses an isolated unavailable local endpoint and leaves running services untouched.

With the full local backend and Vite running, the optional API smoke test creates synthetic records, updates a product and order, simulates payment, checks history and status, refunds the payment and cancels the order. It deletes its own test product and customer when possible. The cancelled order and refunded payment remain in the database as history.

```powershell
$env:ALLOW_TEST_RECORDS = 'yes'
npm run test:api
Remove-Item Env:ALLOW_TEST_RECORDS
```

Set `FRONTEND_URL` to override the default `http://127.0.0.1:5173` for the smoke test. Run this only against a development database.

## Structure

```
public/                  Local illustrations
src/
  components/            Navigation, cards, dialogs and common states
  context/               Cart, selected customer and theme state
  hooks/                 API loading and retry state
  pages/                 Storefront and workspace views
  services/              Gateway API clients
  utils/                 Formatting and form validation
  App.jsx                Routes
  main.jsx               Application entry
  index.css              Responsive theme and styles
scripts/                 Render and integration checks
```
