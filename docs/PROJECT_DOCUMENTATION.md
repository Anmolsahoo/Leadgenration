# LeadSphere — Comprehensive Project Documentation

> **Version:** 1.0.0  
> **Architecture:** MERN Modular-Monolith with BullMQ Background Workers  
> **Author / Organization:** Oditech Global  
> **Last Updated:** September 2026  

---

## Table of Contents

1. [Executive Summary & Project Overview](#1-executive-summary--project-overview)
2. [System Architecture & Technology Stack](#2-system-architecture--technology-stack)
3. [Monorepo Directory & Package Structure](#3-monorepo-directory--package-structure)
4. [Security, Authentication & Role-Based Access Control (RBAC)](#4-security-authentication--role-based-access-control-rbac)
5. [Database Architecture & Data Models (MongoDB & Redis)](#5-database-architecture--data-models-mongodb--redis)
6. [Core Functional Modules & Workflows](#6-core-functional-modules--workflows)
   - [6.1 B2B Lead Discovery & Enrichment Engine](#61-b2b-lead-discovery--enrichment-engine)
   - [6.2 Enterprise CRM & Lead Pipeline Management](#62-enterprise-crm--lead-pipeline-management)
   - [6.3 Field Operations & Geolocation Attendance Punch-In/Out](#63-field-operations--geolocation-attendance-punch-inout)
   - [6.4 Field Visit Management & Route Execution](#64-field-visit-management--route-execution)
   - [6.5 Automated Multi-Channel Visit Reminders & Alerts](#65-automated-multi-channel-visit-reminders--alerts)
   - [6.6 Data Export & Reporting Engine](#66-data-export--reporting-engine)
7. [Comprehensive REST API Reference](#7-comprehensive-rest-api-reference)
8. [Frontend Architecture & Mobile Responsiveness](#8-frontend-architecture--mobile-responsiveness)
9. [Background Workers & Queue Infrastructure (BullMQ)](#9-background-workers--queue-infrastructure-bullmq)
10. [Configuration & Environment Variables Reference](#10-configuration--environment-variables-reference)
11. [Testing, Verification & Quality Assurance](#11-testing-verification--quality-assurance)
12. [Production Deployment & Operational Runbook](#12-production-deployment--operational-runbook)

---

## 1. Executive Summary & Project Overview

**LeadSphere** is an enterprise-grade, full-stack B2B Lead Intelligence, CRM, and Field Operations platform. It bridges the gap between digital prospecting and physical ground sales execution. 

### Key Capabilities:
1. **B2B Lead Discovery**: Enables businesses to discover, geocode, and qualify local B2B prospects across defined geographic radii using OpenStreetMap (Overpass & Nominatim) or Google Places API (New).
2. **Intelligent Lead Scoring & Deduplication**: Scores leads from 0 to 100 based on contact availability (phone, website, email, physical address) and prevents duplicate lead creation through fuzzy matching.
3. **Enterprise CRM Pipeline**: Tracks leads through customizable stages (`LEAD`, `CONTACTED`, `QUALIFIED`, `PROPOSAL`, `NEGOTIATION`, `WON`, `LOST`) with priority tiers, assignment queues, and custom activity logs.
4. **Field Operations Management**: Equips field executives with mobile GPS attendance punch-in/out, scheduled client visits, meeting minute logs, photo proof uploads, and outcome tracking.
5. **Proactive Multi-Channel Reminders**: An automated background worker triggers notifications at **exact 1-hour** and **exact 30-minute** intervals before scheduled client visits, accompanied by audio chimes, native Web Push notifications (laptop and smartphone), and 1-tap WhatsApp and phone dialing.
6. **Mobile-First Responsive Design**: Optimized for smartphones (iOS & Android) and laptops, featuring dynamic viewport height (`dvh`) keyboard handling, touch-compliant hit targets (44px), and adaptive card/table views.

### User Roles & Personas:
- **Administrators (`ADMIN`)**: Full platform control, user and manager provisioning, audit log inspection, system-wide analytics, and database export controls.
- **Lead Executive Managers (`LEAD_EXECUTIVE_MANAGER`)**: Team oversight, territory management, lead assignment, daily visit quotas, and executive performance monitoring.
- **Field Executives (`FIELD_EXECUTIVE` / `MEMBER`)**: Mobile ground operations, GPS attendance check-in/out, client visit execution, lead status updates, and scheduled follow-ups.
- **Standard Users (`USER`)**: Search discovery, lead qualification, manual lead capture, and CRM pipeline tracking.

---

## 2. System Architecture & Technology Stack

LeadSphere is engineered as a **modular monolith** inside a Turborepo monorepo, separating frontend presentation, backend REST API, background worker processes, and shared contracts.

```
┌────────────────────────────────────────────────────────────────────────┐
│                        LEADSPHERE SYSTEM TOPOLOGY                      │
└────────────────────────────────────────────────────────────────────────┘

              CLIENT DEVICES (Laptops, Tablets, Smartphones)
                                    │
               ┌────────────────────┴───────────────────┐
               ▼                                        ▼
      Desktop Browser (React SPA)             Mobile Browser / PWA
      (Data Tables, Analytics)                (Touch Cards, GPS, Dialers)
               │                                        │
               └────────────────────┬───────────────────┘
                                    │ HTTPS / Cookies (CORS + CSRF)
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                          APPS / SERVER (PORT 4000)                     │
│  Express.js API Layer · Helmet · Pino Logger · Rate Limiter · Argon2id  │
├────────────────────────────────────────────────────────────────────────┤
│  Modules:                                                              │
│  ├── /auth           ├── /locations       ├── /searches                │
│  ├── /leads          ├── /field-ops       ├── /notifications           │
│  ├── /exports        ├── /dashboard       ├── /places                  │
└──────────────────┬─────────────────────────────────┬───────────────────┘
                   │                                 │
                   ▼                                 ▼
┌───────────────────────────────────┐   ┌────────────────────────────────┐
│         DATABASE LAYER            │   │      BACKGROUND WORKER         │
│                                   │   │      (apps/server worker.ts)   │
│  MongoDB (Replica Set / Standalone)│   │                                │
│  • 25 Mongoose Collections        │   │  BullMQ Workers (Redis 7):     │
│  • GeoJSON 2dsphere Indexes       │   │  1. Search Discovery Worker    │
│  • Token Family & Expiry Indexes  │   │  2. Field Visit Overdue Worker │
│                                   │   │  3. 1-Hr & 30-Min Reminder     │
│  Redis 7 (In-Memory)              │   │     Worker (Every 30s Cron)    │
│  • Token Revocation Blocklist     │   │                                │
│  • Rate Limiting & OSM Cache      │   │  Dispatchers:                  │
│  • BullMQ Job Queues & Events     │   │  • Web Push (VAPID / RFC 8291) │
└───────────────────────────────────┘   │  • In-App Notifications DB     │
                                        │  • Audio Chime & Deep Links    │
                                        └────────────────────────────────┘
```

### Technology Matrix:
| Layer | Technologies Used |
| :--- | :--- |
| **Frontend App (`apps/web`)** | React 19, TypeScript, Vite, Tailwind CSS v4, TanStack Query (React Query v5), React Router v6, Lucide React, Radix UI Primitives, Web Audio API, Service Worker / Web Push API |
| **Backend API (`apps/server`)** | Node.js 22+, Express.js, TypeScript, Mongoose 8+, Argon2id, jsonwebtoken, Helmet, CORS, Compression, Cookie-Parser, Pino & Pino-HTTP, ExcelJS, web-push |
| **Background Processing** | BullMQ v5, Redis 7 (ioredis), Node.js standalone worker process |
| **Shared Packages** | `packages/contracts` (Zod schemas, inferred TypeScript types), `packages/config` (shared constants) |
| **Database & Cache** | MongoDB (Port 27017/27018), Redis (Port 6379/6380) |
| **Monorepo Tooling** | Turborepo, pnpm workspaces, ESLint 9, Prettier, Vitest, Supertest |

---

## 3. Monorepo Directory & Package Structure

```
LeadSphere/
├── apps/
│   ├── server/                         # Express API & BullMQ Worker
│   │   ├── src/
│   │   │   ├── app.ts                  # Express application setup & middleware
│   │   │   ├── server.ts               # HTTP server listener (Port 4000/4100)
│   │   │   ├── worker.ts               # BullMQ worker bootstrap & cron jobs
│   │   │   ├── config/                 # Environment validation (env.ts)
│   │   │   ├── infrastructure/         # DB (MongoDB), Cache (Redis), Logger, Queues
│   │   │   ├── modules/                # Domain modules:
│   │   │   │   ├── admin/              # Audit logging & admin controllers
│   │   │   │   ├── auth/               # Argon2id, JWT, Google OAuth, Access Codes
│   │   │   │   ├── dashboard/          # Aggregated metrics & analytics
│   │   │   │   ├── exports/            # ExcelJS XLSX streaming exports
│   │   │   │   ├── field-ops/          # Attendance, Visits, Teams, Routes, Codes
│   │   │   │   ├── health/             # /health endpoint (MongoDB + Redis check)
│   │   │   │   ├── leads/              # Saved leads, notes, tags, follow-ups
│   │   │   │   ├── locations/          # Nominatim / Google geocoding & autocomplete
│   │   │   │   ├── notifications/      # Reminder cron worker, Web Push, in-app alerts
│   │   │   │   ├── places/             # Details enrichment & provider adapters
│   │   │   │   ├── providers/          # OSM (Overpass) & Google Places adapters
│   │   │   │   ├── searches/           # Asynchronous search worker & repositories
│   │   │   │   └── users/              # User repository & profile services
│   │   │   └── shared/                 # Error handler, CSRF middleware, Auth guards
│   │   └── test/                       # Vitest & Supertest suite (80 passing tests)
│   │
│   └── web/                            # React 19 Frontend Client (Vite)
│       ├── public/                     # Icons, site.webmanifest, chime.mp3
│       ├── src/
│       │   ├── app/                    # React Router configuration & layouts
│       │   ├── components/             # AppShell, NotificationBell, GlobalCheckInOut, UI
│       │   ├── features/               # Feature pages & components:
│       │   │   ├── auth/               # Login, Register, Executive Code Login
│       │   │   ├── dashboard/          # Executive dashboard & metrics
│       │   │   ├── exports/            # Export history & XLSX download
│       │   │   ├── field-ops/          # Attendance, Visits, Teams, Managers, Access Codes
│       │   │   ├── leads/              # SavedLeadsPage, LeadDetailDrawer, ManualLeadModal
│       │   │   └── search/             # SearchPage, SearchResultsPage, LeadMap
│       │   ├── lib/                    # API client, Audio chime player, Push subscriber
│       │   └── service-worker.ts       # Background push notification handler
│       └── test/                       # Web unit tests (49 passing tests)
│
├── packages/
│   ├── config/                         # Central constants, scoring weights, categories
│   └── contracts/                      # Zod runtime schemas & TypeScript types
│
├── docs/                               # System documentation & setup guides
│   ├── API.md                          # API specifications
│   ├── DATA_POLICY.md                  # Data compliance & provider terms
│   ├── GOOGLE_MAPS_SETUP.md            # Google Places & Maps provisioning
│   ├── GOOGLE_OAUTH_SETUP.md           # Google OAuth credentials guide
│   └── OPENSTREETMAP_SETUP.md          # Free OSM / Overpass configuration
│
├── docker-compose.yml                  # MongoDB & Redis container definitions
├── turbo.json                          # Turborepo task pipeline configuration
└── pnpm-workspace.yaml                 # pnpm workspace definition
```

---

## 4. Security, Authentication & Role-Based Access Control (RBAC)

LeadSphere implements defense-in-depth security engineered for sensitive corporate CRM and field operations data.

### 4.1 Multi-Cookie Authentication Architecture
Web browser requests authenticate via three cryptographic cookies:

| Cookie | Type | JavaScript Access | Scope / Path | Lifecycle | Purpose |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `ls_access` | Signed JWT | `HttpOnly` | `/` | 15 Minutes | Grants short-lived access to API routes |
| `ls_refresh`| Opaque UUID | `HttpOnly` | `/api/v1/auth` | 7 Days | Rotating refresh token family |
| `ls_csrf` | Random Hex | `Readable` | `/` | Session | Double-submit CSRF token |

- **Refresh Token Family Rotation**: Refresh tokens are single-use. When a refresh token is used, it is revoked and replaced with a new token within the same family ID. If a previously consumed refresh token is presented (potential replay attack), the entire family is immediately revoked, forcing re-authentication.
- **Database Hashing**: Refresh tokens are never stored in plaintext. MongoDB stores only the `SHA-256` hash of the token.
- **Passwords**: All passwords are encrypted using **Argon2id** with high memory-cost parameters (`timeCost: 3, memoryCost: 65536`).

### 4.2 Executive Access Code Login
Field executives can log in without typing complex passwords on mobile devices:
1. Managers or Admins generate a **6-character alphanumeric Access Code** (e.g., `EX-8K9P`) tied to the executive's profile.
2. The executive taps **"Executive Access Code"** on the login screen, enters their 6-character code, and is authenticated instantly.
3. Access codes support expiry dates, max-use limits, and immediate revocation.

### 4.3 Inactivity Session Timeout
To protect unattended devices:
- Browser sessions track mouse movement, keyboard strokes, touch gestures, and window visibility.
- If no user interaction occurs for **25 minutes** (configured via `VITE_SESSION_IDLE_TIMEOUT_MINUTES`), the session expires, local storage is cleared, and the user is redirected to `/login`.

### 4.4 Role-Based Access Control (RBAC) Matrix

| Resource / Action | `ADMIN` | `LEAD_EXECUTIVE_MANAGER` | `FIELD_EXECUTIVE` / `MEMBER` | `USER` |
| :--- | :---: | :---: | :---: | :---: |
| **Search B2B Leads** | ✅ | ✅ | ✅ | ✅ |
| **Save & Qualify Leads** | ✅ | ✅ | ✅ | ✅ |
| **View Unassigned Queue** | ✅ | ✅ | ❌ | ❌ |
| **Assign Leads to Executives** | ✅ | ✅ | ❌ | ❌ |
| **Self-Claim Leads** | ✅ | ✅ | ✅ | ❌ |
| **GPS Attendance Punch-In/Out** | ✅ | ✅ | ✅ | ❌ |
| **Execute Field Visits** | ✅ | ✅ | ✅ | ❌ |
| **Assign Daily Work / Quotas** | ✅ | ✅ | ❌ | ❌ |
| **Manage Teams & Access Codes**| ✅ | ✅ | ❌ | ❌ |
| **User & Manager Provisioning** | ✅ | ❌ | ❌ | ❌ |
| **Export Data to XLSX** | ✅ | ✅ (Own team) | ❌ | ✅ (Own searches)|

---

## 5. Database Architecture & Data Models (MongoDB & Redis)

LeadSphere utilizes **MongoDB** as its primary system of record (25 Mongoose collections) and **Redis 7** for caching, rate limiting, and queue orchestration.

### 5.1 MongoDB Collections Overview

#### 1. Identity & Access
* `users`: Primary account records (email, Argon2id password hash, role, displayName, teamId, status).
* `refreshsessions`: Token family tracking, SHA-256 refresh hashes, device metadata, rotation counters.
* `accesscodes`: 6-character executive login codes, manager association, expiration timestamps.

#### 2. Lead Discovery & Geocoding
* `searches`: User search queries, center coordinates, radius (meters), category, progress percent, status (`QUEUED`, `IN_PROGRESS`, `COMPLETED`, `PARTIAL`, `FAILED`, `CANCELLED`).
* `searchplaces`: Normalized B2B business results linked to searches (provider ID, name, phone, email, website, coordinates, address components, lead score, data quality).

#### 3. CRM & Lead Management
* `savedleads`: Persistent CRM leads. Stores lead status, priority, stage, assigned executive, manager, estimated revenue, next follow-up date, and location source (`search` or `manual`).
* `leadnotes`: Chronological timestamped notes recorded against leads.
* `leadtags`: Categorical organizational tags.
* `leadactivities`: Activity logs (calls, emails, meetings, status changes).
* `leadfollowups`: Scheduled future follow-up reminders with status (`SCHEDULED`, `COMPLETED`, `OVERDUE`).
* `leadassignments`: Audit history of lead ownership transfers.
* `workassignments`: Daily targets, routes, and quotas assigned by managers to field staff.

#### 4. Field Operations & Attendance
* `attendances`: Daily punch-in/out records. Stores punch-in timestamp, punch-out timestamp, punch-in GPS (`latitude`, `longitude`, `accuracy`), punch-out GPS, total working duration in minutes, and status (`PUNCHED_IN`, `COMPLETED`).
* `fieldvisits`: Scheduled or ad-hoc client visits. Stores lead reference, executive reference, manager reference, scheduled start/end times, check-in GPS coordinates, check-out GPS coordinates, visit outcome (`COMPLETED`, `CANCELLED`, `RESCHEDULED`, `IN_PROGRESS`, `SCHEDULED`, `PENDING`), meeting minutes, and contact person.
* `visitattachments`: Photo proof, signed receipts, and visit documentation.
* `teams`: Field operations teams grouping executives under managers.

#### 5. Notifications & Alerts
* `notifications`: Persistent in-app notifications. Stores user reference, title, message body, type (`VISIT_REMINDER_1H`, `VISIT_REMINDER_30M`, `LEAD_ASSIGNED`, `ATTENDANCE_ALERT`), read status (`isRead`), action URL, visit ID, and client phone.
* `pushsubscriptions`: Browser Web Push subscriptions conforming to the W3C Push API (endpoint, P-256 curve public key, auth secret).

#### 6. Exports & Auditing
* `exportjobs`: Asynchronous XLSX generation records and downloadable file paths.
* `adminauditlogs`: Immutable audit trails recording administrative actions.

---

## 6. Core Functional Modules & Workflows

### 6.1 B2B Lead Discovery & Enrichment Engine
1. **Initiation**: The user selects a location (via Nominatim or Google Places Autocomplete), picks a business category (e.g., `Retail`, `Healthcare`, `Hospitality`), selects business types, and defines a search radius (1km to 10km).
2. **Asynchronous Job Dispatch**: The Express API persists a `Search` record and pushes a job to the `search-queue` in BullMQ. The client receives `HTTP 202 Accepted` with the search ID.
3. **Worker Execution**: The `SearchWorker` checks Redis for cached results. If uncached, it queries the active provider:
   - **OpenStreetMap Mode**: Generates an Overpass QL bounding query filtering tagged nodes, ways, and relations within the coordinate radius.
   - **Google Places Mode**: Invokes Google Places API (New) Nearby Search.
4. **Data Normalization & Scoring**: Results are parsed into a uniform schema. The Lead Scoring algorithm computes a score from 0 to 100:
   - **Phone Available**: +30 points
   - **Website Available**: +25 points
   - **Full Street Address**: +20 points
   - **Verified Operating Hours / Category Match**: +15 points
   - **Data Quality Completeness**: +10 points
5. **Real-Time Progress Tracking**: The client polls or listens to progress updates (`0%` -> `100%`) until the search reaches `COMPLETED`.

### 6.2 Enterprise CRM & Lead Pipeline Management
* **Manual Lead Capture**: Field executives or office staff can manually add leads with a single click (`ManualLeadModal`). Features dynamic GPS location capture, automatic reverse geocoding, and duplicate detection.
* **Duplicate Detection**: Before saving a lead, the system inspects existing leads using fuzzy string distance on `businessName` and exact match on `phoneNumber`. If a match is found, a warning banner alerts the user, requiring explicit override acknowledgment.
* **Lead Assignment Queue**:
  - Unassigned leads enter the **Assignment Queue**.
  - Managers can assign batches of leads to specific field executives.
  - Field executives can self-claim available leads in their territory.
* **Lead Detail Drawer**: Provides a single-pane-of-glass slide-over view with live stage updates, contact actions (1-tap Call, WhatsApp, Google Maps), chronological activity logs, and follow-up scheduling.

### 6.3 Field Operations & Geolocation Attendance Punch-In/Out
* **Global Header Attendance**: Field staff have access to `GlobalCheckInOut` in the application header on both desktop and mobile.
* **GPS Capture**: Clicking **"Punch In"** invokes HTML5 Geolocation (`navigator.geolocation.getCurrentPosition`) with high accuracy enabled. Latitude, longitude, and accuracy radius are recorded alongside the timestamp.
* **Live Shift Counter**: While punched in, an active badge pulses green and displays the real-time elapsed shift duration (e.g., `04h 12m`).
* **Punch Out**: Upon completing work, clicking **"Punch Out"** records exit coordinates, calculates total active minutes, and commits the attendance record to the database.

### 6.4 Field Visit Management & Route Execution
* **Visit Scheduling**: Visits can be scheduled against existing CRM leads or directly for walk-in clients.
* **Visit Lifecycle**:
  - `SCHEDULED`: Scheduled for a future date/time.
  - `IN_PROGRESS`: Executive has checked in at the client's location via GPS.
  - `COMPLETED`: Meeting concluded, meeting notes logged, and exit GPS recorded.
  - `RESCHEDULED` / `CANCELLED`: Updated with mandatory reason notes.
  - `PENDING`: Overdue visits where scheduled time passed without check-in (automatically updated by the 5-minute status worker).

### 6.5 Automated Multi-Channel Visit Reminders & Alerts
To ensure field executives never miss a client appointment, LeadSphere operates a multi-tier reminder system:

```
Scheduled Visit Time (T)
     │
     ├── T - 60 Minutes ──► 1-Hour Reminder Triggered
     │                       • In-App Notification Bell & Badge (+1)
     │                       • Audio Alert Chime (chime.mp3)
     │                       • Web Push Notification (Desktop & Mobile Lockscreen)
     │                       • Direct 1-Tap Call & WhatsApp Deep Links
     │
     └── T - 30 Minutes ──► 30-Minute Reminder Triggered
                             • High-Priority Alert
                             • Web Push Dispatched
                             • Audio Alert Chime
```

1. **30-Second Cron Worker**: In `worker.ts`, BullMQ runs the `process-reminders` job every 30 seconds.
2. **Predictive Window Filtering**: Queries upcoming `SCHEDULED` visits where the scheduled time falls within the 1-hour window (`[now + 57m, now + 63m]`) or 30-minute window (`[now + 27m, now + 33m]`).
3. **Idempotency Guard**: Ensures each reminder tier (`1H` or `30M`) is sent **exactly once per visit**, preventing duplicate alerts.
4. **Universal Web Push Notifications**: Uses the standard Web Push protocol (VAPID keys). When LeadSphere is open on a laptop and mobile, or even when the browser tab is closed in the background, registered devices receive the alert.
5. **Instant Contact Actions**: Every reminder card in the notification drawer includes 1-tap buttons:
   - **Call (`tel:<phone>`)**: Launches native smartphone dialer.
   - **WhatsApp (`https://wa.me/<phone>?text=...`)**: Opens WhatsApp with a pre-filled client greeting.
   - **Navigate (`maps.google.com`)**: Opens Google Maps turn-by-turn directions.

### 6.6 Data Export & Reporting Engine
* **ExcelJS Streaming**: Users can export qualified lead datasets to `.xlsx` workbooks.
* **Filtering & Selection**: Exports can be generated for all filtered results or specifically checked items.
* **Compliance & Attribution**: Exports generated from OpenStreetMap include proper OSM ODbL source attribution headers.

---

## 7. Comprehensive REST API Reference

Base URL: `http://localhost:4000/api/v1`  
All state-changing requests (`POST`, `PATCH`, `PUT`, `DELETE`) require `X-CSRF-Token` and authentication cookies.

### 7.1 Authentication Endpoints (`/auth`)
| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :---: |
| `POST` | `/auth/register` | Register new user account with email & password | No |
| `POST` | `/auth/login` | Authenticate with email & password; sets cookies | No |
| `POST` | `/auth/executive-login` | Authenticate with 6-char Executive Access Code | No |
| `POST` | `/auth/refresh` | Rotate refresh token and issue new access JWT | Cookie |
| `POST` | `/auth/logout` | Revoke active refresh session and clear cookies | Yes |
| `GET` | `/auth/me` | Fetch currently authenticated user profile & role | Yes |
| `GET` | `/auth/google` | Initiate Google OAuth 2.0 redirect flow | No |
| `GET` | `/auth/google/callback`| Handle Google OAuth callback | No |

### 7.2 Locations & Searches (`/locations`, `/searches`)
| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :---: |
| `GET` | `/locations/search?q=:query` | Autocomplete location via Nominatim / Places | Yes |
| `POST` | `/searches` | Queue new B2B lead discovery search job | Yes |
| `GET` | `/searches/:id` | Get search status, progress %, and paginated places | Yes |
| `POST` | `/searches/:id/cancel` | Cancel in-progress background search job | Yes |
| `GET` | `/searches` | Get search query history for current user | Yes |

### 7.3 CRM Leads (`/leads`)
| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :---: |
| `GET` | `/leads` | List all saved CRM leads with filters (stage, status) | Yes |
| `POST` | `/leads` | Save lead to CRM (from search or manual entry) | Yes |
| `GET` | `/leads/:id` | Get full lead details, activities, notes, followups | Yes |
| `PATCH` | `/leads/:id` | Update lead status, priority, stage, revenue | Yes |
| `DELETE` | `/leads/:id` | Remove lead from saved CRM | Yes |
| `POST` | `/leads/:id/notes` | Add timestamped note to lead | Yes |
| `POST` | `/leads/:id/follow-up` | Schedule or reschedule follow-up reminder | Yes |
| `POST` | `/leads/:id/assign` | Assign or reassign lead to field executive | Manager/Admin |
| `POST` | `/leads/check-duplicate` | Check if lead name/phone already exists | Yes |

### 7.4 Field Operations (`/field-ops`)
| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :---: |
| `POST` | `/field-ops/attendance/punch-in` | Punch in daily attendance with GPS coordinates | Yes |
| `POST` | `/field-ops/attendance/punch-out`| Punch out attendance, calculate duration | Yes |
| `GET` | `/field-ops/attendance/status` | Get current day punch-in status & elapsed time | Yes |
| `GET` | `/field-ops/visits` | List scheduled field visits with date filters | Yes |
| `POST` | `/field-ops/visits` | Schedule new field client visit | Yes |
| `PATCH` | `/field-ops/visits/:id/status` | Update visit status (Check-in, Complete, Cancel) | Yes |
| `POST` | `/field-ops/teams` | Create new operational team | Manager/Admin |
| `GET` | `/field-ops/teams` | List operational teams and assigned members | Yes |
| `POST` | `/field-ops/access-codes` | Generate new 6-char Executive Access Code | Manager/Admin |
| `GET` | `/field-ops/access-codes` | List active access codes with usage counts | Manager/Admin |

### 7.5 Notifications & Reminders (`/notifications`)
| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :---: |
| `GET` | `/notifications` | List user in-app notifications and unread count | Yes |
| `PATCH` | `/notifications/:id/read` | Mark individual notification as read | Yes |
| `POST` | `/notifications/read-all` | Mark all notifications as read | Yes |
| `DELETE`| `/notifications/clear-all`| Clear all notifications from user drawer | Yes |
| `POST` | `/notifications/push/subscribe` | Register browser Web Push subscription | Yes |
| `POST` | `/notifications/push/unsubscribe`| Unregister Web Push subscription | Yes |
| `POST` | `/notifications/test-reminder` | Trigger test 1H or 30M reminder alert | Yes |
| `POST` | `/notifications/test-push` | Dispatch test background push alert | Yes |

---

## 8. Frontend Architecture & Mobile Responsiveness

The web client (`apps/web`) is built with **React 19**, **Vite**, and **Tailwind CSS v4**.

### 8.1 Key Frontend Design Patterns:
* **Code-Splitting with Suspense**: All top-level routes are loaded lazily via `React.lazy()`, reducing the initial bundle size.
* **Server State Management**: Handled entirely through **TanStack Query (React Query v5)** with automatic background refetching, query invalidation, and cache garbage collection.
* **Component Modularity**: UI primitives (Button, Card, Input, Modal, Drawer) are built upon accessible Radix UI patterns.

### 8.2 Mobile-First Responsiveness Architecture:
1. **Dynamic Viewport Height (`dvh`)**: All modal dialogs (such as `ManualLeadModal` and `StartVisitModal`) use `max-h-[92dvh]`. When virtual keyboards open on iOS or Android, the modals resize dynamically without pushing action buttons off-screen.
2. **Touch-Compliant Hit Targets**: Input fields, buttons, and select dropdowns use `h-11` (44px height), complying with Apple Human Interface Guidelines and Google Material Design.
3. **Adaptive Card / Table Views**:
   - On desktop screens (`lg:block`), dense multi-column data tables render complete record information.
   - On mobile screens (`lg:hidden`), tables are replaced with responsive vertical card stacks (`BusinessCard`) featuring 1-tap touch actions.
4. **AppShell Mobile Navigation**: The desktop sidebar collapses into a slide-over drawer (`w-[min(86vw,320px)]`) accessible via a sticky topbar hamburger menu with body scroll lock (`overflow: hidden`).
5. **Native Device Deep Linking**:
   - Phone numbers format as `tel:+1234567890`.
   - WhatsApp buttons deep-link to `https://wa.me/<number>?text=<encoded_msg>`.
   - GPS links launch Google Maps turn-by-turn navigation directly.

---

## 9. Background Workers & Queue Infrastructure (BullMQ)

LeadSphere delegates asynchronous and recurring workloads to **BullMQ** backed by **Redis 7**. The worker runs as a dedicated process (`pnpm dev:worker` or `node dist/worker.js`).

### Queue Topologies:

```
┌────────────────────────────────────────────────────────────────────────┐
│                        BULLMQ WORKER TOPOLOGY                          │
└────────────────────────────────────────────────────────────────────────┘

 1. SEARCH DISCOVERY QUEUE ("search-queue")
    ┌────────────────────────┐
    │  Job: "execute-search" │ ──► Queries Overpass / Google Places API
    └────────────────────────┘     Calculates lead scores, saves places to DB.

 2. VISIT STATUS QUEUE ("field-visit-status-queue")
    ┌────────────────────────┐
    │  Repeatable: 5 Minutes │ ──► Scans scheduled visits. If scheduled time
    │  Job: "transition-overdue"│   has passed and executive hasn't checked in,
    └────────────────────────┘     transitions status to "PENDING".

 3. APPOINTMENT REMINDER QUEUE ("appointment-reminder-queue")
    ┌────────────────────────┐
    │  Repeatable: 30 Seconds│ ──► Scans upcoming visits.
    │  Job: "process-reminders" │   Triggers exact 1-Hour and 30-Minute alerts.
    └────────────────────────┘     Dispatches Web Push + in-app records.
```

### Worker Resilience & Graceful Shutdown:
- The worker listens for `SIGINT` and `SIGTERM` signals.
- Upon receiving a termination signal, in-flight jobs are allowed to complete, BullMQ queues and workers are safely closed, and MongoDB/Redis connections are gracefully terminated.

---

## 10. Configuration & Environment Variables Reference

LeadSphere manages configuration through strongly-typed Zod schemas in `apps/server/src/config/env.ts` and Vite client environment variables.

### 10.1 Backend Environment Variables (`apps/server/.env`)

```env
# Application & Environment
NODE_ENV=development                    # development | production | test
PORT=4000                               # API server listening port
APP_URL=http://localhost:3000           # Frontend client URL for CORS & redirects
API_URL=http://localhost:4000           # Backend API URL

# Database & Cache
MONGODB_URI=mongodb://localhost:27018/leadsphere  # MongoDB connection string
REDIS_URL=redis://localhost:6380                  # Redis connection string

# JWT & Cookie Security
JWT_ACCESS_SECRET=your-secure-access-secret-32-chars-minimum
JWT_REFRESH_SECRET=your-secure-refresh-secret-32-chars-minimum
COOKIE_SECRET=your-secure-cookie-secret-32-chars-minimum

# Provider Configuration
BUSINESS_DATA_PROVIDER=osm              # osm | google
OSM_USER_AGENT=LeadSphere/1.0 (contact@oditechglobal.com)
NOMINATIM_BASE_URL=https://nominatim.openstreetmap.org
OVERPASS_INTERPRETER_URL=https://overpass-api.de/api/interpreter

# Google Cloud APIs (Optional in OSM mode, Required for Google mode)
GOOGLE_PLACES_API_KEY=AIzaSy...
GOOGLE_MAPS_BROWSER_KEY=AIzaSy...
GOOGLE_CLIENT_ID=...apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-...

# Web Push Notification (VAPID Keys)
VAPID_PUBLIC_KEY=B...
VAPID_PRIVATE_KEY=...
VAPID_SUBJECT=mailto:admin@oditechglobal.com
```

### 10.2 Frontend Environment Variables (`apps/web/.env`)

```env
VITE_API_URL=http://localhost:4000/api/v1
VITE_GOOGLE_MAPS_API_KEY=AIzaSy...
VITE_SESSION_IDLE_TIMEOUT_MINUTES=25
VITE_ENABLE_PUSH_NOTIFICATIONS=true
```

---

## 11. Testing, Verification & Quality Assurance

LeadSphere maintains an automated test suite executed via **Vitest** and **Supertest**.

### Test Suite Summary:
* **Total Automated Tests**: **132 Passing Tests**
  * `apps/server`: **80 Passing Tests** (Authentication, CSRF, Lead CRUD, RBAC, Geocoding, Field Ops, Reminders)
  * `apps/web`: **49 Passing Tests** (Components, AppShell, Drawers, Navigation, Formatters)
  * `packages/contracts`: **3 Passing Tests** (Zod contract validation)
* **Execution Command**:
  ```powershell
  pnpm test
  ```
* **Typecheck Verification**:
  ```powershell
  pnpm typecheck
  ```
* **Production Build Verification**:
  ```powershell
  pnpm build
  ```
  *(Builds all 4 monorepo packages in ~1 minute 18 seconds without errors)*.

---

## 12. Production Deployment & Operational Runbook

### 12.1 Pre-Deployment Checklist (15-Point Verification)
1. [x] **Git Production Branch**: `main` or `release` branch tested and passing CI.
2. [x] **Production Server**: Ubuntu 22.04 LTS / Debian 12 with Node.js 22+ & PM2 or Docker.
3. [x] **Domain / DNS**: Registered domain with `A` records pointing to server IP (e.g. `app.leadsphere.com` and `api.leadsphere.com`).
4. [x] **SSL / HTTPS**: Let's Encrypt certificates provisioned via Certbot or Cloudflare.
5. [x] **Environment Variables**: Production `.env` configured with strong secrets and `NODE_ENV=production`.
6. [x] **Production Database**: MongoDB Replica Set (Atlas or self-hosted) with authentication enabled.
7. [x] **Database Backup**: Automated `mongodump` cron jobs pushing encrypted backups to object storage (S3 / Cloud Storage).
8. [x] **File Storage**: Local persistent disk or S3 bucket for visit photo attachments.
9. [x] **API Configuration**: Reverse proxy (Nginx or Caddy) configured with rate limiting and gzip/brotli.
10. [x] **Frontend Build**: Optimized static bundle generated via `pnpm --filter @leadsphere/web build`.
11. [x] **Security Checks**: CORS restricted to production domain; secure, HttpOnly, SameSite cookies active.
12. [x] **Functional Testing**: Full manual and automated smoke tests verified.
13. [x] **Monitoring & Logging**: Health check monitoring (`GET /health`) and PM2 / Datadog process monitoring.
14. [x] **Deployment Procedure**: Zero-downtime rolling deployment script via PM2.
15. [x] **Rollback Procedure**: Tested rollback plan pointing to previous release tag.

### 12.2 Production Start Commands (via PM2)

```bash
# 1. Install dependencies & build
pnpm install --frozen-lockfile
pnpm build

# 2. Start API Server with PM2
pm2 start apps/server/dist/server.js --name "leadsphere-api" -i max

# 3. Start BullMQ Background Worker with PM2
pm2 start apps/server/dist/worker.js --name "leadsphere-worker" -i 1

# 4. Serve Web Frontend
# Serve apps/web/dist via Nginx or Cloudflare Pages
```

---

## Conclusion

LeadSphere is an enterprise-ready, reliable, and mobile-friendly B2B sales intelligence and field operations platform. With strict type safety, cryptographic session security, robust background job processing, and native mobile device integration, LeadSphere empowers both field teams and office management to maximize sales productivity.
