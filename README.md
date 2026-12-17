# Juniper & Stone digital menu

A mobile-first restaurant menu built with React, Vite, Tailwind CSS, and Supabase. Customers can open a table-specific link such as `/menu?table=5` directly in their phone browser; no login or app is required.

## Run locally

```sh
npm install
npm run dev
```

Without Supabase credentials the app uses an included sample menu, so the interface is ready to preview immediately.

## Connect Supabase

1. Create a Supabase project and run [`supabase/schema.sql`](./supabase/schema.sql) in its SQL editor.
2. Copy `.env.example` to `.env.local`.
3. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from the project's API settings.
4. Set `VITE_WHATSAPP_NUMBER` to the restaurant's WhatsApp number with country code and digits only (for example, `919876543210`, with no `+`).
5. Enable Email provider sign-in in **Authentication → Providers**.
6. Restart the Vite dev server. Menu prices are entered and displayed in Indian Rupees (INR).

The customer menu reads all menu items so unavailable dishes can be shown as sold out. Keep Supabase's anon key in the client only with row-level security enabled; do not put a service-role key in the frontend.

## Set up the admin panel

1. In Supabase, open **Authentication → Users → Add user** and create the owner's email/password account. Confirm the account if email confirmation is enabled.
2. Add that user's UUID to the admin allow-list by running this in the Supabase SQL editor (replace the email):

   ```sql
   insert into public.menu_admins (user_id)
   select id from auth.users where email = 'owner@example.com'
   on conflict do nothing;
   ```

3. Configure the project URL and anon key in `.env.local`, restart the app, and visit `/admin`. Sign in with the account created above.
4. The schema script creates the `menu-photos` public-read bucket and Storage policies. Public/anonymous users can read menu items, categories, and photos; only signed-in users listed in `menu_admins` can add, edit, or delete menu data or upload photos. Do not grant the service-role key to the browser.
5. Use the admin panel to add categories and menu items, set availability, reorder categories, and upload photos. Images are resized and compressed in the browser before upload.
6. In **Restaurant settings**, set the customer-facing restaurant name, optional logo, and WhatsApp number. A blank restaurant WhatsApp number uses `VITE_WHATSAPP_NUMBER`.
7. Open **Table QR codes** at `/admin/qr`, enter your deployed site URL and number of tables, then generate, download, or print the codes.

The customer menu polls Supabase every 15 seconds, so item availability, prices, and category changes appear without a manual refresh. Without Supabase credentials the customer menu continues to use sample data; `/admin` shows a demo-mode setup banner and requires Supabase before sign-in or saving changes.

## Table QR codes

Each QR code can point to the deployed app with a distinct table query, for example:

```text
https://your-domain.example/menu?table=5
```

The page reads and displays the table number without requiring an account. Generate one QR code per table URL using the restaurant's preferred QR-code tool.

## Test the cart and WhatsApp order

1. Copy `.env.example` to `.env.local`, configure `VITE_WHATSAPP_NUMBER`, then run `npm run dev`.
2. Open a table URL such as `http://localhost:5173/menu?table=5`.
3. Add dishes, use the quantity controls, and open the sticky cart bar. Cart contents and item notes persist through a page refresh.
4. Optionally add a customer name and special instructions, then choose **Place Order**.
5. WhatsApp opens with an encoded order summary addressed to the configured number. Review and send it in WhatsApp; the menu then shows its order confirmation.

The order button stays disabled if the cart is empty, the table number is missing, or the WhatsApp number is not configured. If no table is shown, reopen the menu by scanning the table's QR code.

## Deploy to Vercel

1. Push the project to a GitHub repository. If it is not already a Git repository, run these commands from the project folder:

   ```sh
   git init
   git add .
   git commit -m "Build restaurant menu app"
   git branch -M main
   git remote add origin https://github.com/YOUR-USER/YOUR-REPOSITORY.git
   git push -u origin main
   ```

2. Sign in to Vercel, choose **Add New → Project**, import the GitHub repository, and keep the detected Vite settings (`npm run build`, output directory `dist`).
3. In the Vercel project settings, add these environment variables for the Production environment (and Preview if needed):

   ```text
   VITE_SUPABASE_URL
   VITE_SUPABASE_ANON_KEY
   VITE_WHATSAPP_NUMBER
   ```

   Use the Supabase project URL and anon/public key, and the restaurant WhatsApp number with country code and digits only. Never add a Supabase service-role key to Vercel client-side environment variables.

4. Choose **Deploy**. The included [`vercel.json`](./vercel.json) rewrites menu and admin paths to the Vite app so routes such as `/menu?table=5`, `/admin`, and `/admin/qr` work when opened or refreshed directly.
5. After deployment, open `/admin/qr`, enter the deployed `https://...vercel.app` URL and table count, generate the QR codes, then download or print them. If you change environment variables, redeploy for them to take effect.

## Public QR preview (development only)

`/qr-preview` is a public development route that does not require login. It accepts a base URL and renders table QR codes 1–12:

```text
https://your-domain.example/qr-preview?base=https://mycafe.vercel.app
```

Each code points to `https://mycafe.vercel.app/menu?table=N`. Use its **Print** button for a print layout. This route is intentionally public for previewing and must be removed or protected before production go-live.

## Go-live checklist

- [ ] Place a test order from a real phone using a table QR code.
- [ ] Confirm the prefilled WhatsApp message arrives at the restaurant number after it is sent.
- [ ] Print one QR code and scan it at its intended table; verify the table number is correct.
- [ ] Toggle an item to sold out in `/admin`, then confirm the customer menu labels it and disables Add.
- [ ] Remove or protect `/qr-preview` before launch.
