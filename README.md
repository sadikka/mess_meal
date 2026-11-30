# Smart Mess Management System (Bangladesh)

A full-stack, multi-tenant Mess Management Platform built for Bangladesh with **NestJS**, **Next.js 15 App Router**, **Prisma ORM**, **PostgreSQL**, **Socket.IO**, and **Decimal-safe Accounting**.

## Architecture

- `apps/api`: NestJS REST API + Socket.IO real-time gateway + Swagger (`/docs`)
- `apps/web`: Next.js 15 App Router frontend matching the Google Stitch design system (`#005d42` Emerald / `#faf8ff` Surface)
- `packages/types`: Shared TypeScript types and role enums
- `packages/shared`: Decimal-safe accounting engine (`decimal.js`) + Bangladesh localization (`BDT ৳`, `Asia/Dhaka`, `DD-MM-YYYY`)
- `prisma/`: Normalized PostgreSQL schema & Bangladeshi seed data
- `stitch/html/`: Extracted Google Stitch reference HTML screens

## Quick Start

1. Copy `.env.example` to `.env` and configure `DATABASE_URL` (PostgreSQL).
2. Install dependencies:
   ```bash
   npm install
   ```
3. Generate Prisma client, push schema, and seed demo data:
   ```bash
   npm run prisma:generate
   npm run prisma:push
   npm run prisma:seed
   ```
4. Run both API and Web in development:
   ```bash
   npm run dev
   ```
5. Run tests & production build:
   ```bash
   npm test
   npm run build
   ```

## Demo Credentials (Password: `SmartMess@2026`)
- **Super Admin**: `admin@smartmess.bd`
- **Mess Manager**: `tanvir@satata-mess.bd`
- **Meal Manager**: `rakib@satata-mess.bd`
- **Mess Member**: `elias@satata-mess.bd`
- **Mess Invitation Code**: `SATATA2026`
