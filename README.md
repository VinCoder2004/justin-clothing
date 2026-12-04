# Daily Moods Clothing — Storefront

Your Figma storefront, connected to the SAME Supabase project as the admin.
Stack: React 19 + Vite + Tailwind 4 + Supabase. Deploy as its own Vercel project.

## Setup
1. In Supabase SQL Editor run `002_storefront.sql` (found in the admin project: `supabase/002_storefront.sql`). Run it ONCE.
2. Auth → Providers → Email: for a smooth demo, turn OFF "Confirm email" so sign-ups can check out right away.
3. `cp .env.example .env` and use the SAME URL + anon key as the admin.
4. `npm install && npm run dev`
5. Auth → URL Configuration: add both the store and admin URLs to the redirect list.

## How it stays in sync
- Buying calls the `place_order` database function: it checks stock, takes prices from the DB, deducts the size's stock and creates the order in one step. The admin's Orders/Inventory/Dashboard update live.
- Cancelling (by you or the customer) or letting an unpaid online order expire (15 min) returns the stock exactly once.
- Admin edits (price, status Active/Inactive, new products) appear in the store live.
- Payments are simulated: GCash / Maya / Card open a demo gateway (Approve/Decline); Cash on Delivery skips it.

## Two apps, two URLs
Deploy `daily-moods-admin` and this store as separate Vercel projects, same env vars. Customers who sign up at the store are blocked from the admin (role check).
