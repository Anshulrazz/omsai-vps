# OM SAI INSTITUTE OF IT & MANAGEMENT — Official Website & Portal

Full-stack web platform for **OM SAI INSTITUTE OF IT & MANAGEMENT** (Established 2013, Sidhpura, Kasganj, Uttar Pradesh).

## Core Stack
- **Framework:** Next.js 16 (App Router, TypeScript)
- **Styling & UI:** Tailwind CSS v4, Radix UI primitives, Lucide React, Framer Motion
- **Forms & Validation:** React Hook Form + Zod (client and server)
- **Database:** MongoDB + Mongoose
- **Authentication:** Signed HTTP-only JWT session cookies (`jose`) + `bcryptjs` password hashing + `src/proxy.ts` route protection
- **Media & Email:** Cloudinary (with safe local disk fallback) + Nodemailer SMTP
- **Analytics:** Recharts (live MongoDB aggregations)

## Public Pages
- `/` — Landing page (Hero, Institute Overview, Verified Statistics, Popular Courses, Why Choose Us, Learning Areas, Campus Diary Preview, Faculty Preview, CTA, Contact & Map)
- `/about` — Institute story (Est. 2013), founders, mission, vision, training philosophy & areas
- `/courses` & `/courses/[slug]` — Searchable, filterable directory of all 10 published courses with exact fees, durations, syllabi, apply modal & enquiry form
- `/campus-diary` — Filterable masonry gallery with accessible lightbox
- `/faculty` & `/faculty/[slug]` — Administrator-managed faculty directory
- `/contact` — Contact details, quick actions (Call, WhatsApp, Email), Google Maps, and validated enquiry form
- `/signup`, `/login`, `/forgot-password`, `/reset-password`, `/verify-email`

## Dashboards
- **Student Dashboard (`/student/dashboard`)**: Profile management, course applications, admission status tracking, enquiry history, notifications, password change.
- **Admin Dashboard (`/admin/dashboard`)**: Real-time KPIs & Recharts charts, course CRUD & publishing, student account & admission approval management, enquiry follow-ups, faculty CRUD, campus diary uploads, website CMS settings, and audit logging.

## Local Development Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and fill in `MONGODB_URI`, `AUTH_SECRET`, and admin credentials.

3. **Start MongoDB:**
   If you have MongoDB installed locally, start `mongod`. Otherwise, start the included persistent local MongoDB runner in a separate terminal:
   ```bash
   npm run db:mem
   ```

4. **Seed the database (10 courses, default settings, starter gallery, admin account):**
   ```bash
   npm run seed
   ```

5. **Run the development server:**
   ```bash
   npm run dev
   ```

## Scripts
- `npm run dev` — Start Next.js development server
- `npm run build` — Build production bundle
- `npm run start` — Start production server
- `npm run lint` — Run ESLint
- `npm run seed` — Seed MongoDB idempotently
- `npm run db:mem` — Start persistent in-project MongoDB instance for local development

## Deployment
See [DEPLOYMENT.md](./DEPLOYMENT.md) for complete Ubuntu VPS, MongoDB, PM2, Nginx, HTTPS, and backup instructions.
