# DINEFLOW — Multi-Restaurant Management Platform

DINEFLOW is a MERN-based project starter expanded into a role-based restaurant operations platform. It includes separate workspaces for Platform Admin, Restaurant Owner, Chef, Waiter and Customer.

## Technology
- React 18 + Vite + Tailwind CSS + Lucide icons
- Node.js + Express
- MongoDB + Mongoose
- JWT authentication + bcrypt password hashing
- Axios for API calls

## Requirements
- Node.js 18 or newer (20 LTS recommended)
- MongoDB Community Server running locally, or a MongoDB Atlas connection string
- VS Code (recommended)

## 1. Configure the backend
Open a terminal in `server`:

```powershell
Copy-Item .env.example .env
npm install
```

Edit `server/.env`:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/dineflow
JWT_SECRET=replace_with_a_long_random_secret
CLIENT_URL=http://localhost:5173
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
ADMIN_NAME=Platform Admin
ADMIN_EMAIL=admin@dineflow.local
ADMIN_PASSWORD=REPLACE_WITH_A_UNIQUE_STRONG_PASSWORD
```

Use your own strong Admin password (at least 12 characters). Do not publish `.env` or share the password.

Create the first Admin account:

```powershell
npm run seed:admin
```

Start the API:

```powershell
npm run dev
```

API health check: http://localhost:5000/api/health

## 2. Configure the frontend
Open a second terminal in `client`:

```powershell
Copy-Item .env.example .env
npm install
npm run dev
```

Open http://localhost:5173

## 3. Account workflows
- Platform Admin: create the first Admin using `npm run seed:admin`. Admin is not available in public registration.
- Restaurant Owner: register as Restaurant Owner. The account and restaurant are pending until the Admin approves them in the Admin workspace.
- Customer: register as Customer. The account is pending until Admin approval.
- Chef and Waiter: after an Owner account is approved, the owner creates staff accounts in the Staff section. Staff credentials are set by the owner and should be shared securely.

Regular users sign in at `/login`; the Platform Admin has a dedicated `/admin-login` entry. Both use the same secure server authentication, which checks the stored role. The server loads the saved role and sends each account to its permitted workspace; a user cannot gain privileges by choosing a role in the browser.

## Role capabilities
- **Admin:** approve/suspend owners and customers, approve/suspend restaurants, manage platform categories, view global reports and platform payment records. Admin cannot edit restaurant operational records.
- **Restaurant Owner:** manage records scoped to their restaurant: menu, categories, tables, reservations, orders, inventory, invoices, payments, staff and sales overview.
- **Chef:** view kitchen orders and update order status.
- **Waiter:** view tables assigned by the Owner (set the Assigned waiter email field on a table), view reservations/orders and update service workflow statuses.
- **Customer:** browse menu, submit reservations and orders, view their own orders, invoices and payments.

## Important notes / current MVP boundaries
- This is a runnable MVP foundation, not a production-certified payment or restaurant POS deployment.
- Razorpay Checkout integration is included. Add Razorpay test credentials to `server/.env` to enable test payments. Use test keys first; add webhook verification, idempotency and reconciliation before production/live payments.
- A paid order automatically creates an invoice record. Customers can use Print / Save PDF in the invoice list to save a PDF from the browser print dialog.
- Customers can browse approved restaurants and their menus after logging in. Guest browsing before login is not included in this MVP.
- Reservation checking prevents a duplicate booking for the same table/date/time, but it is a basic MVP check. Order status changes are refreshed from the server (Socket.IO push updates are not included yet). Stock deduction, tax configuration, email/SMS notifications, image upload UI, audit trail and advanced analytics need additional production hardening.
- For a real deployment, add rate limiting, input validation, secure cookie/session strategy, audit logging, backups, HTTPS, payment webhook signature verification, tests and environment-specific CORS settings.

## Data isolation and security
The backend uses JWT authentication, bcrypt password hashing, role checks and restaurant scoping. Owner/staff requests are restricted to their linked restaurant. Customers can only query records associated with their own customer ID. Admin platform endpoints are separated from restaurant operational endpoints.

## Troubleshooting
- `ECONNREFUSED 127.0.0.1:27017`: start the MongoDB Windows service or use a valid Atlas URI.
- `JWT_SECRET is required`: set a long random value in `server/.env` and restart the API.
- `Your registration is awaiting Admin approval`: sign in as Admin and approve the account in People & approvals.
- Frontend cannot reach API: verify backend is running on port 5000 and `client/.env` contains the correct `VITE_API_URL`.
