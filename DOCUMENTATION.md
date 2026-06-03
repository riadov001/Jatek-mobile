# Jatek Food Delivery Platform — Full Technical & Functional Documentation

> **Last updated:** June 2026  
> **Version:** 1.0.0  
> **Platform:** Oujda, Morocco

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Monorepo Structure](#2-monorepo-structure)
3. [Tech Stack](#3-tech-stack)
4. [Architecture Overview](#4-architecture-overview)
5. [Database Schema](#5-database-schema)
6. [API Reference](#6-api-reference)
7. [Apps & Screens](#7-apps--screens)
   - [API Server](#71-api-server)
   - [Customer Web App](#72-customer-web-app-food-delivery)
   - [Admin Dashboard](#73-admin-backend-dashboard)
   - [Client Mobile App](#74-client-mobile-app-jatek)
   - [Merchant Mobile App](#75-merchant-mobile-app-separate-project)
   - [Driver Mobile App](#76-driver-mobile-app-separate-project)
8. [Authentication & Authorization](#8-authentication--authorization)
9. [Real-Time (SSE)](#9-real-time-sse)
10. [Push Notifications](#10-push-notifications)
11. [File Storage](#11-file-storage)
12. [Internationalization](#12-internationalization)
13. [Environment Variables](#13-environment-variables)
14. [Development Commands](#14-development-commands)
15. [Known Issues & Status](#15-known-issues--status)

---

## 1. Project Overview

Jatek is a full-stack food delivery platform serving Oujda, Morocco. It connects four types of users:

| Role | Description |
|---|---|
| **Customer** | Browses restaurants, places orders, tracks delivery in real time |
| **Restaurant Owner / Merchant** | Manages menu, receives and processes incoming orders |
| **Driver** | Accepts deliveries, updates location, completes drop-offs |
| **Admin / Staff** | Manages the entire platform — orders, users, content, promotions |

The platform consists of:
- A REST API server (Express 5)
- A customer-facing web app (React + Vite)
- An admin backend dashboard (React + Vite)
- A customer mobile app (Expo / React Native)
- A merchant mobile app *(separate Replit project)*
- A driver mobile app *(separate Replit project)*

---

## 2. Monorepo Structure

```
/
├── artifacts/
│   ├── api-server/          Express 5 REST API
│   ├── food-delivery/       Customer web app (React + Vite)
│   ├── backend-dashboard/   Admin dashboard (React + Vite)
│   ├── jatek-mobile/        Customer mobile app (Expo)
│   ├── tawsila-mobile/      (Reserved / stub)
│   └── mockup-sandbox/      UI component preview server (Vite)
├── lib/
│   ├── api-spec/            OpenAPI 3.0 spec (openapi.yaml) — source of truth
│   ├── api-client-react/    Orval-generated React Query hooks
│   ├── api-zod/             Orval-generated Zod validation schemas
│   ├── db/                  Drizzle ORM schema + client
│   └── object-storage-web/  S3-compatible object storage helpers
├── scripts/                 Build and deployment scripts
├── pnpm-workspace.yaml
└── package.json
```

---

## 3. Tech Stack

| Layer | Technology |
|---|---|
| **Runtime** | Node.js 24 |
| **Language** | TypeScript 5.9 |
| **Package Manager** | pnpm (workspaces monorepo) |
| **API Framework** | Express 5 |
| **Database** | PostgreSQL |
| **ORM** | Drizzle ORM |
| **Validation** | Zod v4, drizzle-zod |
| **API Spec** | OpenAPI 3.0 (YAML) |
| **API Codegen** | Orval (generates hooks + Zod from OpenAPI) |
| **Build** | esbuild (CJS bundle for API) |
| **Web Frontend** | React, Vite, Tailwind CSS, shadcn/ui, wouter, TanStack Query |
| **Mobile** | Expo (React Native), Expo Router |
| **Maps** | Google Maps API (fallback: OpenStreetMap / Leaflet) |
| **Real-time** | Server-Sent Events (SSE) |
| **Push Notifications** | Expo Push Notifications (expo-server-sdk) |
| **SMS / OTP** | Twilio |
| **Internationalization** | i18next (EN, FR, AR + RTL support) |
| **Auth** | JWT (Bearer tokens) |

---

## 4. Architecture Overview

```
┌────────────────────────────────────────────────────────────┐
│                      Clients                               │
│  Web App   Admin Dashboard   Mobile App   (Merchant/Driver)│
└─────────────────────┬──────────────────────────────────────┘
                      │ HTTPS REST + SSE
┌─────────────────────▼──────────────────────────────────────┐
│                  Express 5 API Server                       │
│  /api/...  (auth, restaurants, orders, drivers, backend...) │
│  Middleware: requireAuth, requireRole, rate-limiting         │
└──────────┬──────────────────────────┬───────────────────────┘
           │                          │
    ┌──────▼──────┐           ┌───────▼────────┐
    │  PostgreSQL  │           │  Object Storage │
    │  (Drizzle)   │           │  (S3-compat.)   │
    └─────────────┘           └────────────────┘
```

**Key Design Principles:**
- **API-First**: `lib/api-spec/openapi.yaml` is the single source of truth. All frontend hooks and Zod schemas are generated from it via Orval.
- **RBAC**: Role-based access control enforced at the middleware level (`requireRole`).
- **Isolated auth sessions**: Customers use `jatek_token`; staff use `jatek_backend_token`.
- **Real-time via SSE**: Order tracking and driver location are pushed via Server-Sent Events, not polling.

---

## 5. Database Schema

All tables are managed by Drizzle ORM. Schema files are in `lib/db/src/schema/`.

| Table | Description |
|---|---|
| `users` | All platform users (customer, driver, restaurant_owner, admin). Includes `expo_push_token`. |
| `restaurants` | Restaurant / merchant profiles, linked to an owner user |
| `menuItems` | Menu items belonging to a restaurant, with dietary tags and categories |
| `categories` | Global food categories (e.g. Burgers, Pizza, Groceries) |
| `orders` | Orders from customers, with status lifecycle |
| `addresses` | Saved delivery addresses per user |
| `favorites` | Customer-saved favorite restaurants |
| `reviews` | Two-way ratings (customer ↔ driver / restaurant) |
| `drivers` | Driver profile extension (vehicle, status, current location) |
| `driverEarnings` | Per-trip earnings records for drivers |
| `chatMessages` | In-order chat between customer and driver |
| `notifications` | In-app notification inbox per user |
| `notificationPrefs` | Per-user notification preference toggles |
| `otpCodes` | Temporary OTP codes for phone-based auth |
| `promoCodes` | Discount codes with usage limits and expiry |
| `referrals` | Referral codes and reward tracking |
| `quotes` | Service quotes (for non-food delivery / logistics) |
| `ads` | Marketing banner ads shown in apps |
| `shorts` | Short-form video content (like reels) |
| `paymentMethods` | Saved payment methods per user |
| `supportTickets` | Customer support ticket threads |
| `userConsents` | GDPR/privacy consent records |
| `dashboardTodos` | Internal task list for admin staff |

**Order Status Lifecycle:**
```
pending → confirmed → preparing → ready → picked_up → delivered
                                                    ↘ cancelled
```

---

## 6. API Reference

All routes are prefixed with `/api`. Authentication uses `Authorization: Bearer <token>` except where noted.

### 6.1 Health
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/healthz` | None | Server health check |

### 6.2 Authentication
| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/auth/register` | None | Register new customer account |
| POST | `/auth/login` | None | Login with email/password |
| POST | `/auth/logout` | Required | Invalidate session |
| POST | `/auth/send-otp` | None | Send OTP to phone (via Twilio) |
| POST | `/auth/verify-otp` | None | Verify OTP and receive token |
| POST | `/auth/forgot-password` | None | Request password reset email |
| POST | `/auth/reset-password` | None | Reset password with token |
| GET | `/auth/me` | Required | Get current user profile |
| PATCH | `/auth/update-name` | Required | Update display name |
| DELETE | `/auth/me` | Required | Delete own account |

### 6.3 Restaurants
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/restaurants` | Optional | List restaurants (filter: `businessType`, `category`, `search`) |
| GET | `/restaurants/featured` | None | Featured/promoted restaurants |
| GET | `/restaurants/:id` | Optional | Get restaurant detail |
| GET | `/restaurants/:id/stats` | Owner | Revenue and click stats |
| POST | `/restaurants` | Admin | Create restaurant |
| PATCH | `/restaurants/:id` | Owner/Admin | Update restaurant info |
| DELETE | `/restaurants/:id` | Admin | Delete restaurant |
| POST | `/restaurants/:id/track-click` | None | Log a click (analytics) |
| POST | `/restaurants/:id/complete-profile` | Owner | Mark profile complete |

### 6.4 Menu Items
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/restaurants/:restaurantId/menu` | Optional | List menu items for a restaurant |
| POST | `/restaurants/:restaurantId/menu` | Owner/Admin | Add a menu item |
| GET | `/menu/:id` | Optional | Get single menu item |
| PATCH | `/menu/:id` | Owner/Admin | Update menu item |
| DELETE | `/menu/:id` | Owner/Admin | Delete menu item |

### 6.5 Orders
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/orders` | Required | List current user's orders |
| GET | `/orders/active` | Driver | Active orders for driver |
| GET | `/orders/available` | Driver | Available orders to pick up |
| GET | `/orders/:id` | Required | Get order detail |
| POST | `/orders` | Customer | Create a new order |
| POST | `/orders/:id/reorder` | Customer | Reorder a past order |
| POST | `/orders/:id/accept-delivery` | Driver | Accept delivery assignment |
| POST | `/orders/:id/confirm-delivery` | Driver | Confirm delivery completed |
| PATCH | `/orders/:id/status` | Owner/Admin | Update order status |
| GET | `/orders/:id/tracking` | Required | Get live tracking data |
| GET | `/orders/:id/receipt` | Required | Get order receipt |
| GET | `/orders/:id/invoice` | Required | Get invoice (PDF-ready) |
| POST | `/orders/:id/rate-driver` | Customer | Rate the driver |
| POST | `/orders/:id/rate-customer` | Driver | Rate the customer |

### 6.6 Drivers
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/drivers` | Admin | List all drivers |
| GET | `/drivers/:id` | Required | Get driver profile |
| PATCH | `/drivers/:id` | Driver/Admin | Update driver profile |
| PATCH | `/drivers/:id/location` | Driver | Push GPS location update |
| GET | `/drivers/:id/location` | Required | Get driver's current location |
| POST | `/drivers/:id/heartbeat` | Driver | Keep driver online status active |
| GET | `/drivers/:id/earnings` | Driver | Get current earnings summary |
| GET | `/drivers/:id/earnings/history` | Driver | Get earnings history |
| POST | `/drivers/:id/complete-profile` | Driver | Complete driver onboarding |

### 6.7 Users
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/users` | Admin | List all users |
| GET | `/users/:id` | Admin | Get user detail |
| PATCH | `/users/:id` | Admin/Self | Update user |
| DELETE | `/users/:id` | Admin | Delete user |
| POST | `/users/me/push-token` | Required | Register Expo push token |
| DELETE | `/users/me/push-token` | Required | Remove push token |

### 6.8 Addresses
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/addresses` | Required | List saved addresses |
| POST | `/addresses` | Required | Add address |
| PATCH | `/addresses/:id` | Required | Update address |
| DELETE | `/addresses/:id` | Required | Delete address |

### 6.9 Favorites
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/favorites` | Required | List favorited restaurants |
| POST | `/favorites` | Required | Add to favorites |
| DELETE | `/favorites/:restaurantId` | Required | Remove from favorites |

### 6.10 Reviews
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/reviews` | Optional | List reviews |
| POST | `/reviews` | Required | Post a review |
| DELETE | `/reviews/:id` | Required/Admin | Delete a review |

### 6.11 Promo Codes
| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/promo-codes/validate` | Required | Validate a promo code |
| GET | `/promo-codes` | Admin | List all promo codes |
| POST | `/promo-codes` | Admin | Create promo code |
| PATCH | `/promo-codes/:id` | Admin | Update promo code |
| DELETE | `/promo-codes/:id` | Admin | Delete promo code |

### 6.12 Notifications
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/notifications` | Required | Get notification inbox |
| PATCH | `/notifications/:id/read` | Required | Mark notification read |
| PATCH | `/notifications/read-all` | Required | Mark all read |
| DELETE | `/notifications/:id` | Required | Delete notification |

### 6.13 Chat
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/orders/:id/chat` | Required | Get chat messages for an order |
| POST | `/orders/:id/chat` | Required | Send a chat message |

### 6.14 Quotes
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/quotes` | Required | List quotes |
| POST | `/quotes` | Required | Request a quote |
| PATCH | `/quotes/:id` | Required | Update quote |
| GET | `/quotes/:id/pdf` | Required | Download quote as PDF |

### 6.15 Referrals & Rewards
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/referrals/my-code` | Required | Get personal referral code |
| POST | `/referrals/apply` | Required | Apply a referral code |
| GET | `/rewards/my` | Required | Get rewards / wallet balance |

### 6.16 Content
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/categories` | None | List food categories |
| GET | `/ads` | None | List active ad banners |
| GET | `/shorts` | None | List short videos |

### 6.17 Support & Consent
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/support-tickets` | Required | List support tickets |
| POST | `/support-tickets` | Required | Open a ticket |
| PATCH | `/support-tickets/:id` | Required | Update ticket |
| DELETE | `/support-tickets/:id` | Admin | Delete ticket |
| GET | `/notification-prefs` | Required | Get notification preferences |
| PATCH | `/notification-prefs` | Required | Update preferences |
| GET | `/consents` | Required | Get consent records |
| PATCH | `/consents` | Required | Update consent |
| POST | `/consents/accept-all` | Required | Accept all |
| GET | `/me/export` | Required | Export personal data (GDPR) |

### 6.18 Storage
| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/storage/upload` | Required | Upload a file |
| GET | `/storage/public-objects/*` | None | Serve public file |
| GET | `/storage/objects/*` | Required | Serve private file |

### 6.19 Backend Dashboard Routes
All under `/backend`, require backend staff auth (`jatek_backend_token`).

| Method | Path | Description |
|---|---|---|
| POST | `/backend/login` | Admin/staff login |
| GET | `/backend/me` | Current staff user |
| GET | `/backend/dashboard` | KPIs, charts, stats |
| GET | `/backend/orders` | All orders (filterable) |
| GET | `/backend/orders/:id` | Order detail |
| GET | `/backend/products` | All products |
| GET | `/backend/shops` | All restaurants |
| GET | `/backend/staff` | Staff list |
| POST | `/backend/staff` | Create staff |
| PATCH | `/backend/staff/:id` | Update staff |
| DELETE | `/backend/staff/:id` | Delete staff |
| GET | `/backend/customers` | Customer list |
| GET | `/backend/deliverymen` | Driver list |
| POST | `/backend/drivers` | Create driver account |
| PATCH | `/backend/drivers/:id` | Update driver |
| DELETE | `/backend/drivers/:id` | Delete driver |
| GET | `/backend/reviews` | All reviews |
| GET | `/backend/categories` | Category list |
| POST | `/backend/categories` | Create category |
| PATCH | `/backend/categories/:name` | Update category |
| DELETE | `/backend/categories/:name` | Delete category |
| GET | `/backend/reports` | Platform reports |
| GET | `/backend/wallets` | Wallet balances |
| POST | `/backend/notifications/send` | Broadcast push notification |

### 6.20 Real-Time Events (SSE)
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/events?channels=...&token=<jwt>` | Token param | SSE stream. Auth via `?token=` query param (EventSource does not support headers) |

**Available Channels:**
- `order:{id}` — order status updates and driver location (for customer tracking)
- `restaurant:{id}` — new incoming orders (for merchant app)
- `driver:{id}` — delivery assignments (for driver app)

---

## 7. Apps & Screens

### 7.1 API Server

**Location:** `artifacts/api-server/`  
**Entry point:** `src/index.ts`  
**Build:** esbuild → CJS bundle  
**Port:** 5000 (default)

Key middleware:
- `requireAuth` — validates JWT, injects `req.user`
- `requireRole(...roles)` — checks `req.user.role`
- Rate limiting on auth routes
- CORS configured for all origins in development

---

### 7.2 Customer Web App (food-delivery)

**Location:** `artifacts/food-delivery/`  
**Framework:** React + Vite + Tailwind + shadcn/ui  
**Router:** wouter  
**State:** TanStack Query

| Route | Page | Description |
|---|---|---|
| `/` | Home | Categories, featured restaurants, search |
| `/restaurants/:id` | Restaurant | Menu, reviews, add to cart |
| `/cart` | Cart | Items, promo code, checkout |
| `/orders` | Orders | Order history list |
| `/orders/:id` | Order Detail | Real-time tracking, chat, invoice |
| `/search` | Search | Search restaurants by name/category |
| `/rewards` | Rewards | Wallet balance and referral code |
| `/login` | Login | Email/password login |
| `/register` | Register | New customer registration |
| `/forgot-password` | Forgot Password | Password reset flow |
| `/profile` | Profile | Account settings |
| `/legal` | Legal | Terms, privacy policy |
| `/admin/dashboard` | Admin | Platform stats (admin role) |
| `/admin/orders` | Admin Orders | Order management (admin role) |
| `/admin/restaurants` | Admin Restaurants | Restaurant management |
| `/admin/drivers` | Admin Drivers | Driver management |
| `/admin/users` | Admin Users | User management |
| `/admin/settings` | Admin Settings | Platform settings |
| `/admin/support` | Admin Support | Support tickets |
| `/restaurant/dashboard` | Restaurant Dashboard | Owner stats |
| `/restaurant/menu` | Restaurant Menu | Owner menu management |
| `/driver/dashboard` | Driver Dashboard | Driver task list |

---

### 7.3 Admin Backend Dashboard

**Location:** `artifacts/backend-dashboard/`  
**Framework:** React + Vite + Tailwind + shadcn/ui  
**Router:** wouter  
**Auth token:** `jatek_backend_token` in localStorage

| Route | Page | Status |
|---|---|---|
| `/` | Overview | KPIs, charts, todos — ✅ Functional |
| `/orders` | Orders | List + detail side-sheet — ✅ Functional |
| `/products` | Products | Global product catalog — ✅ Functional |
| `/categories` | Categories | Category CRUD — ✅ Functional |
| `/shops` | Shops | Restaurant list — ✅ Functional |
| `/customers` | Customers | Customer user list — ✅ Functional |
| `/staff` | Staff | Staff management + roles — ✅ Functional |
| `/deliverymen` | Deliverymen | Driver management — ✅ Functional |
| `/roles` | Roles | Role management — ✅ Functional |
| `/reviews` | Reviews | Review moderation — ✅ Functional |
| `/promotions` | Promotions | Promo codes + ad banners — ✅ Functional |
| `/tracking` | Tracking | Live map (requires Google Maps key) — ✅ Functional |
| `/settings` | Settings | Delivery fees, maintenance mode — ✅ Functional |
| `/notifications` | Notifications | Broadcast push — ⚠️ Placeholder |
| `/reports` | Reports | Analytics reports — ⚠️ Placeholder |
| `/wallets` | Wallets | Wallet balances — ⚠️ Placeholder |
| `/login` | Login | Staff login page — ✅ Functional |

**RBAC Roles supported:** `super_admin`, `admin`, `manager`, `restaurant_owner`, `employee`

---

### 7.4 Client Mobile App (Jatek)

**Location:** `artifacts/jatek-mobile/`  
**Framework:** Expo (React Native), Expo Router  
**Version:** 1.0.0  
**Slug:** `jatek-mobile`

#### Tab Screens
| Screen | Description | Key API Calls |
|---|---|---|
| `(tabs)/index` | Home — search, categories, featured, restaurants | `useListRestaurants`, `useGetFeaturedRestaurants` |
| `(tabs)/orders` | Order history | `useListOrders` |
| `(tabs)/favoris` | Saved favorites | `listFavorites` |
| `(tabs)/restaurants` | Restaurant browser | `useListRestaurants` |
| `(tabs)/profile` | Account profile | `useGetMe` |
| `(tabs)/manage` | Restaurant management (owner) | Restaurant + menu endpoints |
| `(tabs)/deliver` | Driver dashboard | `GET /orders/available` |

#### Auth Screens
| Screen | Description |
|---|---|
| `(auth)/welcome` | Onboarding / welcome |
| `(auth)/login` | Email or phone login |
| `(auth)/otp` | OTP verification |

#### Detail Screens
| Screen | Description | Key API Calls |
|---|---|---|
| `restaurant/[id]` | Restaurant menu + favorites | `useGetRestaurant`, `useListMenuItems` |
| `order/[id]` | Live order tracking + chat + invoice | `useGetOrder`, SSE `/api/events` |
| `category/[slug]` | Category restaurant list | `useListRestaurants` |
| `cart` | Cart, address, promo, checkout | `useCreateOrder` |
| `quote/new` | Request a logistics quote | `POST /api/quotes` |
| `driver-onboarding` | Driver profile completion | `POST /drivers/:id/complete-profile` |
| `restaurant-onboarding` | Restaurant profile completion | `POST /restaurants/:id/complete-profile` |
| `earnings-history` | Driver earnings history | `GET /drivers/:id/earnings/history` |

#### Profile Sub-Screens
| Screen | Description |
|---|---|
| `profile/addresses` | Saved delivery addresses |
| `profile/favorites` | Favorite restaurants |
| `profile/notifications` | Notification inbox |
| `profile/reorder` | Quick reorder past orders |
| `profile/coupons` | My promo codes |
| `profile/payments` | Payment methods |
| `profile/reviews` | My reviews |
| `profile/support` | Contact support |
| `profile/help` | FAQ / help center |
| `profile/language` | Change language |
| `profile/legal` | Terms & privacy |
| `profile/privacy` | Privacy settings |
| `profile/feedback` | Send app feedback |
| `profile/report` | Report a problem |
| `profile/info` | About the app |

---

### 7.5 Merchant Mobile App *(Separate Project)*

The merchant app does not exist in this repository. It must be created as a **new Replit project**. Here is the complete setup guide:

#### Setup Steps

1. **Create a new Replit project** (Node.js, blank)
2. **Copy the mobile base** — download `artifacts/jatek-mobile` from this project and upload it into the new Repl
3. **Update `app.json`:**
   ```json
   {
     "expo": {
       "name": "Jatek Merchant",
       "slug": "jatek-merchant",
       "version": "1.0.0",
       "ios": { "bundleIdentifier": "com.jatek.merchant" },
       "android": { "package": "com.jatek.merchant" }
     }
   }
   ```
4. **Set Replit Secrets:**
   - `EXPO_PUBLIC_DOMAIN` = URL of the deployed API (e.g. `https://your-api.replit.app`)
   - `EXPO_PUBLIC_GOOGLE_MAPS_KEY`
   - `EXPO_PUBLIC_GOOGLE_PLACES_KEY`
5. **Install dependencies:** `pnpm install` (or `npm install`)
6. **Start:** `npx expo start`

#### Screens to Build

| Screen | API Endpoints |
|---|---|
| Login | `POST /api/auth/login` (role: `restaurant_owner`) |
| Dashboard / Stats | `GET /api/restaurants/:id/stats` |
| Incoming Orders | `GET /api/orders` + SSE `restaurant:{id}` |
| Order Detail | `GET /api/orders/:id` |
| Accept / Reject Order | `PATCH /api/orders/:id/status` |
| Menu List | `GET /api/restaurants/:restaurantId/menu` |
| Add Menu Item | `POST /api/restaurants/:restaurantId/menu` |
| Edit Menu Item | `PATCH /api/menu/:id` |
| Delete Menu Item | `DELETE /api/menu/:id` |
| Restaurant Profile | `GET /api/restaurants/:id` + `PATCH /api/restaurants/:id` |
| Upload Images | `POST /api/storage/upload` |
| Notifications | `GET /api/notifications` |

#### Real-Time
Subscribe to SSE channel `restaurant:{restaurantId}` to receive new order alerts instantly without polling.

---

### 7.6 Driver Mobile App *(Separate Project)*

Same as merchant — create a **new Replit project**.

#### Setup Steps

1. **Create a new Replit project** (Node.js, blank)
2. **Copy the mobile base** — download `artifacts/jatek-mobile`
3. **Update `app.json`:**
   ```json
   {
     "expo": {
       "name": "Jatek Driver",
       "slug": "jatek-driver",
       "version": "1.0.0",
       "ios": { "bundleIdentifier": "com.jatek.driver" },
       "android": { "package": "com.jatek.driver" }
     }
   }
   ```
4. **Set Replit Secrets:**
   - `EXPO_PUBLIC_DOMAIN` = API URL
   - `EXPO_PUBLIC_GOOGLE_MAPS_KEY`
   - `EXPO_PUBLIC_GOOGLE_PLACES_KEY`
5. **Install & start:** `pnpm install && npx expo start`

#### Screens to Build

| Screen | API Endpoints |
|---|---|
| Login | `POST /api/auth/login` (role: `driver`) |
| Onboarding | `POST /api/drivers/:id/complete-profile` |
| Available Orders | `GET /api/orders/available` |
| Accept Delivery | `POST /api/orders/:id/accept-delivery` |
| Active Order (map) | `GET /api/orders/:id/tracking` + SSE `driver:{id}` |
| Confirm Delivery | `POST /api/orders/:id/confirm-delivery` |
| Rate Customer | `POST /api/orders/:id/rate-customer` |
| Earnings | `GET /api/drivers/:id/earnings` |
| Earnings History | `GET /api/drivers/:id/earnings/history` |
| Location Updates | `PATCH /api/drivers/:id/location` (every ~5 seconds) |
| Stay Online | `POST /api/drivers/:id/heartbeat` (every 30 seconds) |
| Chat | `GET /api/orders/:id/chat` + `POST /api/orders/:id/chat` |
| Notifications | `GET /api/notifications` |
| Order History | `GET /api/orders` |

#### Real-Time
Subscribe to SSE channel `driver:{driverId}` to receive delivery assignments instantly.

---

## 8. Authentication & Authorization

### Customer Auth Flow
1. `POST /api/auth/send-otp` — sends SMS OTP via Twilio
2. `POST /api/auth/verify-otp` — verifies and returns JWT
3. Store token as `jatek_token` in `SecureStore` (mobile) or `localStorage` (web)
4. All requests send `Authorization: Bearer <token>`

### Staff / Admin Auth Flow
1. `POST /api/backend/login` — email + password
2. Store token as `jatek_backend_token` in localStorage
3. All backend requests send `Authorization: Bearer <token>`

### User Roles

| Role | Access |
|---|---|
| `customer` | Own orders, addresses, favorites, profile |
| `driver` | Available/active orders, own earnings, location updates |
| `restaurant_owner` | Own restaurant menu, incoming orders |
| `employee` | Basic dashboard access |
| `manager` | Extended dashboard access |
| `admin` | Full platform access |
| `super_admin` | Full access including staff management |

### SSE Authentication
EventSource (browser/native) does not support custom headers. Token must be passed as:
```
GET /api/events?channels=order:5&token=<jwt>
```

---

## 9. Real-Time (SSE)

The API exposes a single SSE endpoint that multiplexes multiple channels:

```
GET /api/events?channels=order:42,driver:7&token=<jwt>
```

**Events emitted per channel:**

| Channel | Event Types | Payload |
|---|---|---|
| `order:{id}` | `order_status` | `{ status, updatedAt }` |
| `order:{id}` | `driver_location` | `{ lat, lng }` |
| `restaurant:{id}` | `new_order` | Order summary object |
| `driver:{id}` | `order_assigned` | Order + pickup details |

Client usage (React Native example):
```typescript
const { useSSE } = require('./hooks/useSSE');
useSSE(['order:42'], (event) => {
  if (event.type === 'order_status') setStatus(event.data.status);
  if (event.type === 'driver_location') updateMapPin(event.data);
});
```

---

## 10. Push Notifications

- Driver push tokens stored in `users.expo_push_token`
- Server uses `expo-server-sdk` to send pushes
- Token registration: `POST /api/users/me/push-token`
- Token removal: `DELETE /api/users/me/push-token`
- Admin broadcast: `POST /api/backend/notifications/send`

Mobile apps must call the push token registration endpoint on every app launch after auth.

---

## 11. File Storage

Uses S3-compatible object storage via `lib/object-storage-web`.

| Operation | Endpoint |
|---|---|
| Upload file | `POST /api/storage/upload` (multipart/form-data) |
| Get public file | `GET /api/storage/public-objects/<path>` |
| Get private file | `GET /api/storage/objects/<path>` (auth required) |

Used for: restaurant cover images, menu item photos, user avatars, short videos, ad banners.

---

## 12. Internationalization

**Web app** (`artifacts/food-delivery`):
- Translation files: `src/locales/en.json`, `fr.json`, `ar.json`
- RTL support included for Arabic
- Language persisted in localStorage

**Mobile app** (`artifacts/jatek-mobile`):
- Uses i18next with Expo-compatible loader
- Same three languages (EN, FR, AR)
- Language selection screen at `app/profile/language.tsx`
- RTL layout toggles automatically for Arabic

---

## 13. Environment Variables

### API Server
| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `JWT_SECRET` | Yes | Secret for signing JWTs |
| `ADMIN_SEED_EMAIL` | Production | Email for core admin account |
| `ADMIN_SEED_PASSWORD` | Production | Password for core admin account |
| `TWILIO_ACCOUNT_SID` | Yes (OTP) | Twilio account SID |
| `TWILIO_AUTH_TOKEN` | Yes (OTP) | Twilio auth token |
| `TWILIO_PHONE_NUMBER` | Yes (OTP) | Twilio sender phone |

### Mobile App (Expo)
| Variable | Required | Description |
|---|---|---|
| `EXPO_PUBLIC_DOMAIN` | Production | Full API URL (e.g. `https://api.jatek.app`) |
| `EXPO_PUBLIC_GOOGLE_MAPS_KEY` | Yes | Google Maps SDK key |
| `EXPO_PUBLIC_GOOGLE_PLACES_KEY` | Yes | Google Places API key |

> **EAS Build note:** For production/preview builds, set `EXPO_PUBLIC_GOOGLE_MAPS_KEY` and `EXPO_PUBLIC_GOOGLE_PLACES_KEY` as **EAS Secrets** in the Expo dashboard, not just locally.

---

## 14. Development Commands

```bash
# Install all dependencies
pnpm install

# Run full typecheck
pnpm run typecheck

# Build all packages
pnpm run build

# Start API server (dev mode, hot reload)
pnpm --filter @workspace/api-server run dev

# Push DB schema changes (dev only — never run in production)
pnpm --filter @workspace/db run push

# Regenerate API hooks and Zod schemas after editing openapi.yaml
pnpm --filter @workspace/api-spec run codegen

# Start customer web app
pnpm --filter @workspace/food-delivery run dev

# Start admin dashboard
pnpm --filter @workspace/backend-dashboard run dev

# Start mobile app (Expo)
pnpm --filter @workspace/jatek-mobile run start
```

---

## 15. Known Issues & Status

| Issue | Severity | Location | Notes |
|---|---|---|---|
| Reports page is a placeholder | Medium | `backend-dashboard/src/pages/reports.tsx` | API endpoint exists (`GET /backend/reports`), UI not built |
| Wallets page is a placeholder | Medium | `backend-dashboard/src/pages/wallets.tsx` | API endpoint exists (`GET /backend/wallets`), UI not built |
| Notifications broadcast page is a placeholder | Low | `backend-dashboard/src/pages/notifications.tsx` | API endpoint exists (`POST /backend/notifications/send`), UI not built |
| Merchant mobile app not built | High | Separate project needed | Full spec provided in section 7.5 |
| Driver mobile app not built | High | Separate project needed | Full spec provided in section 7.6 |
| Tracking page requires Google Maps key | Low | `backend-dashboard/src/pages/tracking.tsx` | Works once `EXPO_PUBLIC_GOOGLE_MAPS_KEY` is set |
| Dead placeholder file | None | `food-delivery/src/pages/admin/placeholder.tsx` | Not imported anywhere, safe to delete |

---

*Generated from codebase analysis — June 2026*
