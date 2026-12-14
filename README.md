<div align="center">
  <img src="public/campus-nexus-logo.png" alt="Campus Nexus Logo" width="128" height="128" style="border-radius: 20px; border: 1px solid #e2e8f0; background: #ffffff; padding: 6px;" />

  # Campus Nexus
  ### *The Modern, Encrypted Student Operating System*

  [![Live App](https://img.shields.io/badge/Live_Website-campus.deepindersingh.me-4F46E5?style=for-the-badge&logo=vercel&logoColor=white)](https://campus.deepindersingh.me/)
  [![React](https://img.shields.io/badge/React-18.3-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
  [![TypeScript](https://img.shields.io/badge/TypeScript-5.5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
  [![Vite](https://img.shields.io/badge/Vite-5.4-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
  [![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
  [![Supabase](https://img.shields.io/badge/Supabase-Postgres_%26_PKCE_Auth-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
  [![Encryption](https://img.shields.io/badge/Encryption-AES--256--GCM-059669?style=for-the-badge&logo=letsencrypt&logoColor=white)](#security--encryption-architecture)
  [![Zod](https://img.shields.io/badge/Validation-Zod_Schemas-3E67B1?style=for-the-badge)](https://zod.dev/)
  [![PWA Ready](https://img.shields.io/badge/PWA-Installable-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white)](https://web.dev/progressive-web-apps/)

  <br />

  [Live App (`campus.deepindersingh.me`)](https://campus.deepindersingh.me/) • [Features](#key-features) • [Architecture](#architecture--data-flow) • [Security & Encryption](#security--encryption-architecture) • [Mobile & PWA](#mobile-first--pwa-experience) • [Tech Stack](#tech-stack) • [Getting Started](#getting-started) • [Project Structure](#project-structure)

</div>

---

## Overview

**Campus Nexus** ([https://campus.deepindersingh.me/](https://campus.deepindersingh.me/)) is a full-stack academic and personal productivity web application built for college students. It unifies coursework tracking, study heatmaps, CGPA forecasting, Pomodoro focus cycles, task boards, multi-currency budgeting, and authenticated campus chat inside a fast, mobile-first light/dark interface backed by client-side **AES-256-GCM encryption** and **Supabase Row-Level Security**.

---

## Key Features

| Module | Highlights |
| :--- | :--- |
| **Overview Dashboard** | Real-time clock & greeting, academic metrics grid, task execution progress bar, consecutive study streak counter, and 7-day study duration area chart. |
| **365-Day Study Heatmap & Trends** | Live stopwatch timer, GitHub-style 365-day activity matrix, encrypted session notes, and weekly/monthly Recharts breakdowns. |
| **CGPA Calculator & Target Simulator** | Auto-loads enrolled courses or accepts custom subjects on a 10.0 grade-point scale, plus a target GPA simulator for remaining credits. |
| **Course Manager** | Stores course codes, credit totals, instructors, class schedules, locations, and encrypted syllabus notes. |
| **Pomodoro Focus Hub** | Circular SVG countdown ring with validated work/short-break/long-break durations, Web Audio completion chime, and daily session tally. |
| **Task & Assignment Board** | Grid & Kanban views, priority/status filtering, overdue indicators, and encrypted task titles and descriptions. |
| **Budget & Expense Manager** | Multi-currency support (`USD`, `INR`, `EUR`, `GBP`, `JPY`), custom color-coded categories, budget plans, progress bars, and encrypted expense descriptions. |
| **Campus Community Chat** | Real-time authenticated channel via Supabase Realtime with client-side burst rate limiting and message deletion. |
| **Command Palette (`Cmd/Ctrl + K`)** | Instant keyboard navigation across all tabs, quick actions, theme switching, and sign-out. |
| **Profile & Security Center** | Encrypted student PII, Canvas-compressed avatar uploads, live password updater, one-click legacy record encryption, and global session revocation. |

---

## Architecture & Data Flow

### 1. High-Level System Architecture

```mermaid
flowchart TD
  User["Student Browser / Installed PWA"]

  subgraph Edge["Edge & Offline Delivery"]
    Vercel["Vercel CDN + Security Headers (CSP, HSTS, X-Frame-Options)"]
    SW["Service Worker (campus-nexus-v2 static cache)"]
  end

  subgraph Client["React 18 + Vite + Tailwind Client"]
    subgraph Modules["Feature Modules"]
      Overview["Overview & Recharts Analytics"]
      Academics["Tasks, Courses & CGPA Simulator"]
      Productivity["Budget Manager & Pomodoro Hub"]
      Chat["Campus Community Chat"]
      SecurityUI["Profile & Security Center"]
    end

    subgraph SecurityCore["Client Security Core"]
      Zod["Zod Schemas, Sanitizer & Canvas Avatar Strip"]
      Crypto["AES-256-GCM Field Crypto (PBKDF2 310k iters)"]
      Vault["IndexedDB Keystore -> Encrypted localStorage"]
    end
  end

  subgraph Backend["Supabase Cloud Backend"]
    Auth["Supabase Auth (PKCE Flow)"]
    DB["PostgreSQL + Strict RLS & CHECK Constraints"]
    RT["Supabase Realtime (WebSockets)"]
  end

  User --> Vercel --> Client
  User <--> SW
  Modules --> Zod --> Crypto --> DB
  Modules --> Auth
  Chat <--> RT
  Auth <--> Vault
```

### 2. Client-Side AES-256-GCM Encryption & Token Vault Flow

```mermaid
sequenceDiagram
  autonumber
  participant U as Student UI
  participant V as Zod Validator
  participant K as PBKDF2 / AES-256-GCM (crypto.ts)
  participant IDB as IndexedDB + localStorage Vault
  participant SB as Supabase Postgres (RLS)

  Note over U,IDB: Session Token Protection
  SB-->>IDB: PKCE Session Tokens
  IDB->>IDB: Encrypt with non-extractable AES-256-GCM key ("enc:ls:v1:")

  Note over U,SB: Encrypted Write Path
  U->>V: Submit Task / Profile PII / Expense / Study Note
  V->>K: Sanitized & schema-validated payload
  K->>K: Derive per-user CryptoKey (SHA-256, 310,000 iters)
  K->>K: Generate 96-bit IV + AAD ("userId:table:field")
  K->>SB: Store "enc:v1:<iv>.<ciphertext>" (RLS auth.uid() check)

  Note over U,SB: Authenticated Read Path
  SB-->>K: Return stored row (encrypted or legacy plaintext)
  alt Prefix starts with "enc:v1:"
    K->>K: Verify GCM tag + AAD & decrypt in browser
  else Legacy plaintext row
    K-->>U: Pass through transparently (upgradeable in 1 click)
  end
  K-->>U: Render plaintext in UI
```

### 3. Relational Database Schema (PostgreSQL + RLS)

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "1:1 (handle_new_user)"
  AUTH_USERS ||--o{ COURSES : "owns"
  AUTH_USERS ||--o{ TASKS : "owns"
  AUTH_USERS ||--o{ STUDY_SESSIONS : "logs"
  AUTH_USERS ||--o{ BUDGET_CATEGORIES : "defines"
  AUTH_USERS ||--o{ BUDGETS : "sets"
  AUTH_USERS ||--o{ EXPENSES : "records"
  AUTH_USERS ||--o{ COMMUNITY_MESSAGES : "posts"
  BUDGET_CATEGORIES ||--o{ BUDGETS : "cascades"
  BUDGET_CATEGORIES ||--o{ EXPENSES : "categorizes"

  PROFILES {
    uuid id PK
    text full_name
    text student_id "AES-256-GCM"
    text phone "AES-256-GCM"
    text address "AES-256-GCM"
    text bio "AES-256-GCM"
    decimal gpa
    text avatar_url
  }

  TASKS {
    uuid id PK
    uuid user_id FK
    text title "AES-256-GCM"
    text description "AES-256-GCM"
    date due_date
    text priority
    text status
  }

  COURSES {
    uuid id PK
    uuid user_id FK
    text code
    text name
    int credits
    text description "AES-256-GCM"
  }

  BUDGET_CATEGORIES {
    uuid id PK
    uuid user_id FK
    text name
    text color
    text icon
  }

  BUDGETS {
    uuid id PK
    uuid user_id FK
    uuid category_id FK
    decimal amount
    text period
    date start_date
    date end_date
  }

  EXPENSES {
    uuid id PK
    uuid user_id FK
    uuid category_id FK
    decimal amount
    text description "AES-256-GCM"
    date date
  }

  STUDY_SESSIONS {
    uuid id PK
    uuid user_id FK
    date date
    int duration_minutes
    text notes "AES-256-GCM"
  }

  COMMUNITY_MESSAGES {
    uuid id PK
    uuid user_id FK
    text user_name
    text message
  }
```

### 4. Automated Uptime Monitor & Keep-Alive Pipeline

```mermaid
flowchart LR
  Trigger["GitHub Actions (cron every 3h / Manual Run)"] --> Site["Check campus.deepindersingh.me (HTTP 200 + Title)"]
  Site --> AuthHealth["Ping Supabase /auth/v1/health"]
  AuthHealth --> RestPing["Ping Supabase /rest/v1/profiles (RLS-safe query)"]
  RestPing --> Summary["Write Latency & Status Table to Step Summary"]
  RestPing -->|Any check fails| Alert["Fail Run & Trigger GitHub Notification"]
  Summary --> Prune["Auto-Prune Old Runs (Keep Latest 5 via GITHUB_TOKEN)"]
  Alert --> Prune
```

---

## Security & Encryption Architecture

Campus Nexus follows a defense-in-depth security model across the browser, network headers, and PostgreSQL database:

1. **Client-Side AES-256-GCM Field Encryption (`src/lib/crypto.ts`)**
   - Sensitive fields — task `title` & `description`, course `description`, expense `description`, study session `notes`, and profile PII (`student_id`, `phone`, `address`, `bio`) — are encrypted in the browser before leaving the client.
   - Keys are derived per user via **PBKDF2 (SHA-256, 310,000 iterations)** into a non-extractable 256-bit `AES-GCM` `CryptoKey`.
   - Every write uses a fresh 96-bit random IV and Additional Authenticated Data (`${userId}:${context}`) to prevent ciphertext tampering or cross-record substitution.
   - Backward-compatible: legacy unencrypted rows remain readable and can be upgraded in one click from **Settings → Security & Encryption Center → Encrypt Legacy Records**.

2. **Encrypted Browser Token & Preference Vault (`src/lib/secureStorage.ts`)**
   - Generates a browser-local **non-extractable AES-256-GCM key** stored in IndexedDB (`campus-nexus-keystore`).
   - Encrypts Supabase session tokens and saved preferences (`theme`, `currency`, heartbeat timestamp) at rest in `localStorage` (`enc:ls:v1:`).

3. **Authentication & Session Protection (`src/integrations/supabase/client.ts`, `src/components/AuthPage.tsx`, `src/components/Dashboard.tsx`)**
   - Enforces HTTPS Supabase endpoints and uses **PKCE auth flow** (`flowType: 'pkce'`), with zero hardcoded credentials in source or CI workflows.
   - Strong password policy (8+ chars, upper, lower, number, special character) with live strength meter, non-enumerating auth errors, 5-attempt / 30-second brute-force cooldown, and Forgot Password reset flow.
   - 60-minute inactivity lock, **Sign Out All Devices** (`scope: 'global'`), and full cleanup of in-memory keys, encrypted storage, React Query cache, and Service Worker cache on sign-out.

4. **Input Validation, XSS Defense & HTTP Security Headers**
   - All forms are validated and sanitized through centralized **Zod schemas** (`src/lib/validation.ts`).
   - Avatar uploads only allow raster images (`PNG`, `JPEG`, `WebP`), strip EXIF/polyglot payloads via `<canvas>` resizing (`<= 256×256`), and block `javascript:`, `http:`, and `data:image/svg+xml` URLs.
   - [vercel.json](vercel.json) enforces `Strict-Transport-Security`, `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and `Cross-Origin-Opener-Policy`.
   - Production builds disable source maps (`sourcemap: false` in [vite.config.ts](vite.config.ts)).

5. **PostgreSQL Row-Level Security & Constraints (`supabase/full_schema.sql`)**
   - RLS enabled across all tables with `USING` and `WITH CHECK` policies scoped to `auth.uid()`, authenticated-only `community_messages` reads, `SET search_path = ''` functions, `updated_at` triggers, and SQL `CHECK` constraints.

---

## Mobile-First & PWA Experience

- **Thumb-Friendly Mobile Navigation**: Fixed bottom navigation bar (`Home`, `Tasks`, `Focus`, `Budget`, `More`) paired with a scroll-locked slide-in drawer (`100dvh`) and `Escape` dismissal.
- **Responsive Layouts**: Adaptive header search trigger on phones, wrapping 2×2 tabs in Budget Manager, 2-row subject rows in CGPA Calculator, `16px` mobile inputs to prevent iOS Safari zoom, accessible pinch-zoom (`viewport-fit=cover`), and safe-area inset support.
- **Installable PWA**: Light-theme minimalistic brand icons (`512×512`, `192×192`, SVG, multi-res `.ico`), updated [manifest.json](public/manifest.json), and hardened offline Service Worker (`campus-nexus-v2` in [sw.js](public/sw.js)) that caches static assets while excluding API/auth endpoints.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18.3, TypeScript 5.5, Vite 5.4, React Router 6 |
| **UI & Styling** | Tailwind CSS 3.4, Radix UI / shadcn/ui, Lucide Icons, Sonner |
| **State & Charts** | TanStack React Query 5, Recharts 2.12, date-fns |
| **Security & Validation** | Web Crypto API (AES-256-GCM + PBKDF2), IndexedDB Keystore, Zod 3.23 |
| **Backend & Hosting** | Supabase (PostgreSQL, Auth PKCE, Realtime), Vercel |

---

## Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) v18+ (tested with Node v24)
- [Supabase](https://supabase.com/) project

### Local Setup

1. **Clone the repository**
   ```bash
   git clone https://github.com/Singh08042007/college-life-managment-app.git
   cd college-life-managment-app
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   Copy `.env.example` to `.env` and fill in your credentials:
   ```env
   VITE_SUPABASE_PROJECT_ID="your_supabase_project_id"
   VITE_SUPABASE_URL="https://your-supabase-project-id.supabase.co"
   VITE_SUPABASE_PUBLISHABLE_KEY="your_supabase_publishable_key"
   VITE_ENCRYPTION_KEY="generate_a_strong_32_char_random_secret_here"
   ```

4. **Set up the Supabase database**
   - For a **new database**, run [supabase/full_schema.sql](supabase/full_schema.sql) in the Supabase SQL Editor.
   - For an **existing deployment**, apply [supabase/migrations/20261213000000_security_hardening.sql](supabase/migrations/20261213000000_security_hardening.sql) to add the latest RLS, trigger, and `CHECK` constraint upgrades.

5. **Run locally**
   ```bash
   npm run dev
   ```
   Open `http://localhost:8080`.

6. **Build for production**
   ```bash
   npm run build
   ```

### Deployment Notes (Vercel & GitHub Actions)
- Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, and `VITE_ENCRYPTION_KEY` in your Vercel project environment variables.
- If using the keep-alive workflow ([.github/workflows/keep-alive.yml](.github/workflows/keep-alive.yml)), configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in GitHub Actions Repository Secrets.

---

## Project Structure

```text
college-life-managment-app/
├── .github/workflows/
│   └── keep-alive.yml                             # 3h Uptime Monitor, Supabase keep-alive & run auto-pruner
├── public/
│   ├── campus-nexus-logo.png                      # 512x512 light-theme minimalistic PNG logo
│   ├── logo.png                                   # 512x512 logo copy
│   ├── icon-192.png                               # 192x192 PWA icon
│   ├── pwa-icon.svg                               # Vector light-theme app icon
│   ├── favicon.ico                                # Multi-resolution favicon (16/32/48)
│   ├── manifest.json                              # PWA manifest
│   └── sw.js                                      # Offline Service Worker (campus-nexus-v2)
├── src/
│   ├── components/
│   │   ├── dashboard/
│   │   │   ├── DashboardHeader.tsx                # Responsive header, clock & mobile search trigger
│   │   │   ├── OverviewTab.tsx                    # Analytics bento grid & 7-day study chart
│   │   │   └── Sidebar.tsx                        # Collapsible desktop sidebar & mobile drawer
│   │   ├── ui/                                    # Radix / shadcn UI primitives
│   │   ├── AuthPage.tsx                           # PKCE Sign In/Up, strength meter, lockout, reset modal
│   │   ├── BudgetManager.tsx                      # Categories, budgets & encrypted expense tracker
│   │   ├── CGPACalculator.tsx                     # GPA calculator & target score simulator
│   │   ├── CommandPalette.tsx                     # Cmd/Ctrl+K quick navigation palette
│   │   ├── Community.tsx                          # Rate-limited realtime campus chat
│   │   ├── CourseManager.tsx                      # Course schedule & encrypted syllabus notes
│   │   ├── CurrencySelector.tsx                   # Multi-currency selector
│   │   ├── Dashboard.tsx                          # Root dashboard, idle lock & mobile bottom nav
│   │   ├── PomodoroTimer.tsx                      # Configurable focus & break timer
│   │   ├── ProfileManager.tsx                     # Encrypted PII, avatar compression & Security Center
│   │   ├── PWAInstallPrompt.tsx                   # Install prompt banner
│   │   ├── StudySummaryCharts.tsx                 # Weekly/monthly study charts
│   │   ├── TaskManager.tsx                        # Grid/Kanban task board with encrypted tasks
│   │   ├── ThemeSelector.tsx                      # Light/Dark mode toggle
│   │   └── YearlyTracker.tsx                      # 365-day study heatmap & encrypted session notes
│   ├── hooks/                                     # useTheme, use-mobile, use-toast
│   ├── integrations/supabase/                     # Hardened Supabase client & generated DB types
│   ├── lib/
│   │   ├── crypto.ts                              # AES-256-GCM + PBKDF2 field encryption helpers
│   │   ├── secureStorage.ts                       # IndexedDB-backed encrypted localStorage adapter
│   │   ├── validation.ts                          # Zod schemas, sanitization & avatar compression
│   │   ├── currency.ts                            # Shared currency symbols & metadata
│   │   └── pingSupabase.ts                        # Authenticated keep-alive ping
│   └── pages/                                     # Index & NotFound routes
├── supabase/
│   ├── full_schema.sql                            # Full hardened schema & RLS policies
│   └── migrations/
│       └── 20261213000000_security_hardening.sql  # Idempotent security hardening migration
├── index.html                                     # SEO, Open Graph & PWA metadata
├── vercel.json                                    # Security headers, CSP & SPA rewrites
└── vite.config.ts                                 # Vite config (sourcemap disabled in prod)
```

---

<div align="center">
  <sub>Live at <a href="https://campus.deepindersingh.me/">https://campus.deepindersingh.me/</a> • Distributed under the <b>MIT License</b></sub>
</div>
