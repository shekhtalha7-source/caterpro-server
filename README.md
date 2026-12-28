# CaterPro Server

**CaterPro – Full-Stack Catering Management Platform**

Backend REST API for CaterPro, a catering management platform that connects customers with catering managers and administrators.

---

## 1. Project Overview

CaterPro is a full-stack catering management system designed to manage catering packages, bookings, payments, reviews, customer accounts, and AI-powered catering recommendations.

The backend is built with Node.js, Express, TypeScript, and MongoDB.

### Main Features

- User registration and authentication
- Role-based access control
- Customer, Catering Manager, and Admin management
- Catering package management
- Category management
- Booking management
- Online payment integration
- Customer reviews
- Favorite packages
- Activity logging
- AI-powered catering assistant
- Email notifications
- Production deployment with Vercel

---

## 2. Technology Stack

| Technology | Purpose |
|---|---|
| Node.js | JavaScript runtime |
| TypeScript | Type-safe development |
| Express.js | REST API framework |
| MongoDB | NoSQL database |
| Native MongoDB Driver | Database operations |
| JWT | Authentication |
| bcrypt | Password hashing |
| Google Gemini API | AI assistant |
| Stripe | Payment integration |
| SSLCommerz | Bangladesh payment gateway |
| Resend | Email delivery |
| Vercel | Production deployment |

---

## 3. Project Structure

```text
caterpro-server/
│
├── api/
│   └── index.ts
│
├── src/
│   ├── config/
│   │   ├── auth.ts
│   │   ├── auth-cookie.ts
│   │   ├── database-indexes.ts
│   │   ├── env.ts
│   │   ├── mongodb.ts
│   │   └── resend.ts
│   │
│   ├── errors/
│   │
│   ├── middlewares/
│   │   ├── authenticate.ts
│   │   ├── authenticateBetterAuth.ts
│   │   └── authorize.ts
│   │
│   ├── modules/
│   │   ├── auth/
│   │   ├── user/
│   │   ├── category/
│   │   ├── package/
│   │   ├── booking/
│   │   ├── payment/
│   │   ├── review/
│   │   ├── activity/
│   │   ├── favorite/
│   │   ├── menu/
│   │   └── ai/
│   │
│   ├── routes/
│   │   └── index.ts
│   │
│   ├── types/
│   │
│   ├── utils/
│   │
│   ├── app.ts
│   └── server.ts
│
├── scripts/
│
├── vercel.json
├── package.json
├── tsconfig.json
├── .gitignore
└── README.md
```

*Note: This structure describes the main project modules. Some folders and files may differ as development continues.*

---

## 4. Installation

### Requirements

Install the following before starting:

- Node.js
- npm
- MongoDB database
- Git

### Clone the Repository

```bash
git clone YOUR_BACKEND_REPOSITORY_URL
```

### Navigate to Project

```bash
cd caterpro-server
```

### Install Dependencies

```bash
npm install
```

---

## 5. Environment Variables

Create a `.env` file in the backend root directory.

Example:

```env
# Application
NODE_ENV=development
PORT=5000

# Database
MONGODB_URI=your_mongodb_connection_string
DB_NAME=caterpro

# Frontend URL
CLIENT_URL=http://localhost:3000

# JWT Authentication
JWT_SECRET=your_jwt_secret

# Better Auth configuration, if enabled
BETTER_AUTH_SECRET=your_better_auth_secret
BETTER_AUTH_URL=http://localhost:5000

# Initial Admin Registration
ADMIN_SIGNUP_CODE=your_admin_signup_code

# Gemini AI
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=your_supported_gemini_model

# Stripe
STRIPE_SECRET_KEY=your_stripe_secret_key
STRIPE_WEBHOOK_SECRET=your_stripe_webhook_secret

# SSLCommerz
SSLCOMMERZ_STORE_ID=your_store_id
SSLCOMMERZ_STORE_PASSWORD=your_store_password
SSLCOMMERZ_IS_LIVE=false

# Resend Email
RESEND_API_KEY=your_resend_api_key
```

**Important:**

- Never commit `.env` to GitHub.
- Never expose secret keys in frontend environment variables.
- Use Vercel Environment Variables for production.
- Check `src/config/env.ts` for the exact required variable names and validation rules.
- Some integrations may require additional environment variables depending on their configuration.
- Do not replace existing production credentials without a migration plan.

---

## 6. Database Configuration

CaterPro uses MongoDB with the native MongoDB Node.js driver.

Default database name:

```text
caterpro
```

Database connection is configured in:

```text
src/config/mongodb.ts
```

Database indexes are managed through:

```text
src/config/database-indexes.ts
```

### Main Collections

| Collection | Description |
|---|---|
| users | Customer, manager, and admin accounts |
| categories | Catering categories |
| packages | Catering packages |
| bookings | Customer bookings |
| payments | Payment records |
| reviews | Customer reviews |
| activities | Platform activity logs |
| favorites | Favorite packages |
| menus | Catering menus |

**Production data safety:** Never drop production collections or reset the production database during deployment.

---

## 7. Authentication & Authorization

CaterPro supports three application roles:

| Role | Access |
|---|---|
| customer | Browse packages, book events, pay, review, use AI |
| cateringManager | Manage catering packages, menus, and bookings |
| admin | Manage users, managers, categories, and activities |

### Authentication Features

- User registration
- User login
- JWT authentication
- HttpOnly authentication cookie
- Password hashing with bcrypt
- Protected API routes
- Role-based authorization
- Account suspension checks
- Catering manager approval checks

### Authentication Cookie

Cookie name:

```text
caterpro_token
```

Production cookies use secure settings and cross-site configuration where required.

### Manager Approval

New catering managers require administrator approval before accessing protected manager features.

### Admin Security

Public registration should not allow arbitrary admin account creation. Initial admin registration is protected by the configured admin registration mechanism.

---

## 8. API Configuration

Main Express application:

```text
src/app.ts
```

Main API router:

```text
src/routes/index.ts
```

Production API base URL:

```text
https://caterpro-server-mu.vercel.app/api
```

### Main API Routes

| Module | Endpoint |
|---|---|
| Authentication | `/api/auth` |
| Users | `/api/users` |
| Categories | `/api/categories` |
| Packages | `/api/packages` |
| Bookings | `/api/bookings` |
| Payments | `/api/payments` |
| Reviews | `/api/reviews` |
| Activities | `/api/activities` |
| Menus | `/api/menus` |
| Favorites | `/api/favorites` |
| AI Assistant | `/api/ai` |

### Authentication Endpoints

```text
POST /api/auth/register
POST /api/auth/login
GET  /api/auth/me
```

Additional authentication endpoints depend on the implemented auth routes.

### AI Endpoint

```text
POST /api/ai/chat
```

The AI endpoint requires an authenticated customer account.

---

## 9. AI Catering Assistant

CaterPro integrates Google's Gemini API through the `@google/genai` package.

Main implementation:

```text
src/modules/ai/ai.controller.ts
src/modules/ai/ai.service.ts
src/modules/ai/ai.interface.ts
```

### AI Features

- Event planning assistance
- Catering recommendations
- Guest count-based estimates
- Budget guidance
- Food preference suggestions
- Available package recommendations
- Conversation history support

### AI Request Example

```json
{
  "message": "Help me plan a wedding for 200 guests.",
  "eventType": "Wedding",
  "budget": 40000,
  "guestCount": 200,
  "foodPreferences": [
    "Chicken",
    "Biryani",
    "Dessert"
  ],
  "history": []
}
```

### AI Security

- Package recommendations use database data.
- AI-generated package IDs are verified against available packages.
- Package budget calculations are checked by the backend.
- API keys remain on the server.
- Customer messages and conversation history are treated as untrusted input.

### AI Troubleshooting

Possible Gemini errors:

| Error | Meaning |
|---|---|
| 400 | Invalid request |
| 401 / 403 | Authentication or permission issue |
| 429 | Rate limit or quota exceeded |
| 503 | Temporary model unavailability |
| 502 | Backend reports an upstream AI failure |

A temporary Gemini 503 error may require retrying the request or checking Google's service availability.

---

## 10. Payment Integration

CaterPro supports:

- SSLCommerz
- Stripe Checkout

### Payment Security

- Payment amount is calculated from the stored booking.
- Only eligible customer bookings can be paid.
- Currency is BDT.
- Gateway verification is required.
- Payment status transitions are validated.
- Webhook events are processed securely.

### Stripe Webhook

```text
POST /api/payments/webhook/stripe
```

The Stripe webhook must receive the raw request body for signature verification.

Do not remove or move its raw-body middleware without checking the payment implementation.

### Important

Never mark a booking as paid only because the frontend reports payment success. Always verify the gateway response or webhook.

---

## 11. Email Integration

CaterPro uses Resend for email delivery.

Configuration:

```text
src/config/resend.ts
```

Email features may include account-related notifications and email verification workflows.

Keep email API credentials private.

---

## 12. Running the Project Locally

### Start Development Server

```bash
npm run dev
```

Default local backend URL:

```text
http://localhost:5000
```

### TypeScript Check

```bash
npm run type-check
```

### Build Project

```bash
npm run build
```

### Run Production Build Locally

Use the production start script defined in `package.json`.

To see all available scripts:

```bash
npm run
```

---

## 13. Vercel Deployment

CaterPro backend is deployed separately from the frontend.

### Production Backend

```text
https://caterpro-server-mu.vercel.app
```

### Vercel Entry Point

```text
api/index.ts
```

The serverless entry point exports the Express application.

```ts
import app from "../src/app.js";

export default app;
```

### Local Server

```text
src/server.ts
```

The local server handles database initialization, index creation, and `app.listen()`.

Do not add `app.listen()` to the Vercel serverless entry point.

### Deployment Steps

1. Push backend changes to GitHub.
2. Open the backend Vercel project.
3. Check Environment Variables.
4. Confirm the production deployment branch.
5. Deploy the latest commit.
6. Wait until deployment status is Ready.
7. Test the production health endpoint.
8. Test authentication and API endpoints.
9. Test AI and payment integrations.

### Production Environment

Configure the production environment variables in Vercel.

Important settings:

```env
NODE_ENV=production
CLIENT_URL=https://caterpro-client-wine.vercel.app
BETTER_AUTH_URL=https://caterpro-server-mu.vercel.app
DB_NAME=caterpro
```

Also configure the required database, JWT, AI, email, and payment credentials.

Ensure that MongoDB connections are initialized correctly for serverless execution. Do not rely on the local `server.ts` bootstrap being executed by Vercel.

---

## 14. Health Check

The backend provides a health endpoint:

```text
GET /health
```

Production URL:

https://caterpro-server-mu.vercel.app/health

Expected response:

```json
{
  "success": true,
  "message": "CaterPro API is running"
}
```

This confirms that the health endpoint is responding. It does not independently prove that MongoDB, Gemini, Stripe, or Resend are available.

---

## 15. CORS Configuration

The backend allows requests from the configured frontend origin.

Example:

```ts
app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
    methods: [
      "GET",
      "POST",
      "PUT",
      "PATCH",
      "DELETE",
      "OPTIONS"
    ],
    allowedHeaders: [
      "Content-Type",
      "Authorization"
    ]
  })
);
```

The frontend must use:

```ts
credentials: "include"
```

Do not use wildcard origins with credentialed requests.

---

## 16. Error Handling

CaterPro uses centralized error handling.

Common HTTP status codes:

| Status | Meaning |
|---|---|
| 200 | Successful request |
| 201 | Resource created |
| 400 | Bad request |
| 401 | Unauthorized |
| 403 | Forbidden |
| 404 | Resource not found |
| 409 | Conflict |
| 429 | Too many requests |
| 500 | Internal server error |
| 502 | Upstream service failure |
| 503 | Service temporarily unavailable |

When debugging production errors, inspect Vercel Runtime Logs and the relevant API response.

---

## 17. Security Guidelines

- Never commit `.env`.
- Never expose API secrets in frontend code.
- Use bcrypt for password hashing.
- Validate incoming request bodies.
- Protect private routes with authentication middleware.
- Enforce authorization on the backend.
- Do not trust client-submitted prices.
- Verify payment gateway callbacks.
- Protect admin registration.
- Do not expose private user information.
- Preserve production user accounts and database records.
- Use secure cookies in production.
- Keep dependencies updated.

---

## 18. Development Workflow

Recommended workflow:

1. Inspect the existing module before editing.
2. Make a focused code change.
3. Run TypeScript checks.
4. Run relevant tests.
5. Build the backend.
6. Commit changes to Git.
7. Push to GitHub.
8. Verify Vercel deployment.
9. Test the production API.

### Type Check

```bash
npm run type-check
```

### Build

```bash
npm run build
```

---

## 19. Frontend Integration

CaterPro frontend is maintained separately.

Frontend repository:

```text
caterpro-client
```

Production frontend:

https://caterpro-client-wine.vercel.app

The frontend communicates with the backend through:

```env
NEXT_PUBLIC_API_URL=https://caterpro-server-mu.vercel.app/api
```

The frontend should not contain private backend credentials.

---

## 20. Important Production Notes

- Keep production MongoDB data intact.
- Do not reset existing customer or administrator accounts.
- Verify environment variables before deployment.
- Ensure CORS matches the deployed frontend URL.
- Verify serverless database initialization.
- Test authentication after every auth-related deployment.
- Test Stripe webhooks after payment-related changes.
- Monitor Gemini API availability and quota.
- Review Vercel Runtime Logs when an API returns 500, 502, or 503.

---

## 21. Project Status

CaterPro backend includes the following major modules:

- Authentication and user management
- Categories
- Catering packages
- Bookings
- Payments
- Reviews
- Activities
- Menus
- Favorites
- AI Catering Assistant

Individual feature availability depends on the current production deployment and integration configuration.

---

## 22. License

This project is developed for the CaterPro platform.

All rights reserved unless otherwise specified.

---

**CaterPro – Delicious Moments, Together.**
