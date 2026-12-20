# Hasura setup

eFarm keeps its data in a Hasura-managed Postgres database. Every ID is a UUID.
Readable codes are separate columns: `animals.public_id` (for example `EF-DOG-0201`) and `orders.order_number`.

## Configuration

Set these in `.env` (never commit it, it is git-ignored). They are read only on the server.

| Variable | Purpose |
| --- | --- |
| `HASURA_GRAPHQL_ENDPOINT` | The `/v1/graphql` URL of the Hasura project |
| `HASURA_GRAPHQL_ADMIN_SECRET` | The admin secret. Never sent to the browser |
| `APP_SECRET` | Optional. Signs sessions and protects escrow codes. If unset, a key is derived from the admin secret. Set a long random value in production |

## Commands

```
npm run hasura:apply            create or update tables, functions, relationships and role permissions
npm run hasura:user             create an account (see Accounts and sign-in)
```

There is no sample data loader any more: every page reads real rows, so the app starts empty and fills as people register.

Schema changes go in a new numbered file in `hasura/migrations`. Each file is applied in order and written to be safe to run again.
The database also holds tables from another project. Nothing here touches them.

## How access works

- **Server only.** The browser never talks to Hasura. Pages and server actions call it through `src/server`.
- **Roles.** Reads run as `public`, `buyer`, `seller`, `vet` or `platform_admin`, with row-level rules in `hasura/permissions.mjs`.
  A buyer sees their own orders and animals. A seller sees their own orders and wallet. A vet sees an animal only after opening it by ID.
  (`admin` is Hasura's built-in superuser role, so the app's admin role is `platform_admin`.)
- **Writes.** No role can write directly. Every change is a server action that checks the session first.
- **Money and ownership.** `release_escrow`, `refund_escrow`, `record_failed_code_attempt` and `decide_order` do each change in one
  transaction. They can only be called with the admin secret.
- **Confirmation codes.** Stored as a keyed hash plus an encrypted copy. The columns are never exposed to any role.
  Checking a code happens on the server, and three wrong codes lock the payment until an admin decides.

## Accounts and sign-in

People create their own accounts at `/register` and sign in at `/login` with email and password.

- **Stored on the user:** email, full name, phone, country, city, district, role, status and a password hash.
  The password is hashed with scrypt and a random salt. The hash is never readable by any role, only by the server.
- **Roles and boards:** a buyer lands on `/dashboard`, a seller on `/seller/dashboard`, a vet on `/vet` and an admin on `/admin`.
  Opening another role's board sends the person back to their own.
- **Approval:** buyers and sellers can sign in straight away (a seller's profile stays pending until an admin verifies it).
  A veterinarian cannot sign in until an admin has approved them on the Veterinarians page.
- **Protection:** wrong email and wrong password give the same message and take the same time. Five wrong passwords lock the account for 15 minutes.
  Sessions are signed, HttpOnly cookies, re-checked against the database on every request.
- **Admins** cannot register themselves. Create one, or set a password on an existing account, from the command line:

```
npm run hasura:user -- --email you@example.com --name "Your Name"
```

  It asks for the password without showing it (or reads `NEW_USER_PASSWORD` for scripts).

To use Auth.js or an SSO provider instead, replace `authenticate` and `createSession`. Everything else reads `getSession()`.

## Forgot and reset password

- `/forgot-password` takes an email and always answers the same way, whether or not an account exists. The work runs after the answer is sent.
- The link holds a random token. Only its keyed hash is stored (`password_reset_tokens`), it works once, expires after 1 hour,
  and asking again closes earlier links. At most 3 links per account per hour.
- `/reset-password` sets a new password under the same rules as sign-up, closes every open link and clears any lock on the account.
- Emails go out through Resend (`src/server/mailer.ts`, plain REST call, no extra package). Set `RESEND_API_KEY`, `APP_URL` (the public address, used in links) and optionally
  `EMAIL_FROM` (default `eFarm <no-reply@efarm.rw>`, which must be on the domain verified in Resend) and `EMAIL_REPLY_TO`. Without a key nothing is sent: in development the message is
  printed to the server console and the forgot-password page shows a "Reset my password" button; in production it only logs a warning.
- Signing in on another device stays valid until its session expires (8 hours). Changing the password does not end those sessions yet.

## Email confirmation, notifications and payout details

- **Confirming an email.** Registering creates the account without signing it in and emails a 6-digit code (`email_verifications`: keyed hash only, 15 minutes, 5 wrong tries close it, 5 codes per hour).
  `/verify-email` takes the code. A buyer or seller is then signed in; a vet goes on to wait for approval. Signing in with an unconfirmed email sends a new code. Accounts that existed before were marked confirmed by migration 022; `hasura:user` accounts are confirmed too.
- **Notifications** (`src/server/notify.ts`, sent after the response so a slow mail service never slows a page): confirmation code, welcome, password reset, seller or vet approved or not,
  order requested / reserved / declined / expired / cancelled, payment received (buyer and seller or vet), vet booking confirmed / declined / cancelled, animal approved or not for sale,
  payout requested / paid / not approved, and a warning when payout details change. No email contains the code a buyer or customer gives the seller or vet after receiving an animal or a visit.
- **Payout details** (`payout_accounts`, one per seller or vet; Settings → Payouts for sellers, `/vet/settings` for vets): mobile money (MTN or Airtel number) or a bank account (bank, country, account number or IBAN, SWIFT/BIC, branch).
  Saving asks for the account password and is written to the audit log. A payout request copies the details it was made with (`payouts.method`, `payouts.bank_details`), so changing them later cannot redirect money already asked for.
  A bank payout is paid by hand: the admin approves it, makes the transfer with the details shown in Finance → Payouts (or on the person's page), then chooses **Transferred by hand**, which takes the money out of the wallet.
- **Who sends a payout (Admin → Settings → Payouts):**
  - A mobile money payout **below RWF 100,000** (`payoutAutoBelow`) is approved and sent by eFarm as soon as it is asked for, through the gateway taking mobile money, and the audit log says "System (automatic payout)". It only does this if the payout details were not changed in the last 24 hours and a gateway is ready; otherwise, or if sending fails, it waits for an admin like a bigger one.
  - From RWF 100,000 up, an admin approves it, then picks **Send with AzamPay**, **Send with PawaPay** (Airtel only with PawaPay), or **Sent by hand**.
  - eFarm never sends more than **RWF 2,000,000** (`payoutPlatformMax`) through a gateway in one payout. Above that, and for every bank or card payout, the admin makes the transfer outside eFarm and chooses Sent by hand. That takes the full amount out of the wallet with no fee.
- **Phone number** is required when registering as a buyer, seller or vet.

## Google

- **Place search** (`/api/places`, `src/server/places.ts`, `PlaceInput`): the navbar "Animals near" picker and the delivery and visit address boxes suggest places in Rwanda from Google Places (New). The key stays on the server (`GOOGLE_MAP_API`, or `GOOGLE_MAPS_API_KEY`); the browser only calls our own `/api/places`, which is limited to 12 searches per 10 seconds per address and only returns the text to show. Turn on **Places API (New)** for the key in Google Cloud. If there is no key, the boxes are plain text boxes. The navbar place is kept in this browser only and opens the marketplace filtered to that place.
- **Sign in with Google** (login only, not register): `GOOGLE_ID` and `GOOGLE_SECRET` are an OAuth client. The flow is authorization code with PKCE and a state check (`/api/auth/google`, `/api/auth/google/callback`). It only signs in an account that already exists with that email, only when Google says the email is confirmed (which also counts as confirming it here), and approvals and suspensions still apply. In Google Cloud add these **Authorised redirect URIs**: `http://localhost:3000/api/auth/google/callback` and `https://<your site>/api/auth/google/callback`.
- **Search Console** (`GOOGLE_SEO`): the verification text is added to every page as the `google-site-verification` meta tag (the `google-site-verification=` prefix is removed if present). `/sitemap.xml` lists the public pages, listings and vets, and `/robots.txt` keeps signed-in areas, receipts and payment pages out of search.

## Electronic receipts

- Every time money moves for a person, one receipt is issued (`receipts`, migration 024) and emailed as a PDF with a QR code: **payment** (buyer or customer pays, with the service fee shown), **earning** (a sale or visit is released to a seller's or vet's wallet, with eFarm's fee), **refund** (what came back and any cancellation fee kept) and **payout** (what was taken from the wallet, the payout fee and what was sent).
- Receipts are issued once per event and person (`unique (kind, ref_type, ref_id, user_id)`), so a repeated gateway callback never sends a second one.
- The PDF is made on the server with `pdf-lib` and `qrcode` (`src/server/receipts.ts`). The QR code opens `/verify/<token>` (public, not indexed). The token is 128 random bits, so a receipt cannot be guessed.
- The verification page shows the receipt as issued and, separately, its **status now** read from the real records (paid and held, completed, refunded, refund on its way, paid out, credited to wallet). An old PDF can therefore never claim more than the truth. The name and email are partly hidden.
- Links in emails and the QR code use `APP_URL`, so set it in production. The email header logo is `public/logo.png`, loaded from the same address.

## Health records on an animal's file

Owners (their own animals) and vets (animals they have opened) can add these records. A vet's entry is saved as verified, an owner's as not yet verified.

- **Sections:** an animal's file is split into Overview, Vaccines and Medical records. Opening an animal adds an "Animal" group to the
  sidebar (and switches the phone tab bar) with those three, for both vets (`/vet/animals/<id>`) and owners (`/dashboard/my-animals/<id>`).
  Vaccinations are added on the Vaccines page, and every other kind on the Medical records page.
- **Kinds:** note, weight, treatment, check-up, vaccination, medication prescribed, offspring (born and died) and procedure (for example an amputation).
- **Vaccine quick-pick:** the vaccine box suggests names already used on the platform, most used first, then a standard list. A name typed
  in different capitals is saved under the existing one, so the list stays tidy. Only names are shared, never another animal's data.
- **Vaccinations panel:** shows each vaccine, when it was given, whether a vet verified it, and the next dose with an overdue or soon marker.
- **Dangerous flag:** only a vet can flag an animal, with a note, or remove the flag. The owner cannot. The flag appears as a banner with the last
  vaccination, and each change is added to the history. Migration `008_health_details.sql`.
- **Offspring and the registry:** an Offspring record can register the young that are alive, for the same owner as the parent (migration `009_young_registration.sql`).
  Each category has a `young_registration` setting. Mammals (dogs, cats, small pets, goats, cows, sheep, pigs) register **one animal per young**, each with its own ID
  (up to 30). Chickens, ducks, fish and birds register **one batch** with one ID and a "born / hatched" quantity entry. Young are linked to their parent
  (`parent_animal_id`), shown under Family on both files, and start as pending, so an admin verifies them like any new registration.
- **Not shared publicly:** the flag is not shown on marketplace listings.

## Admin: Health & activity

`/admin/health` is the admin's view of everything above, built from live data (`src/server/dal/health.ts`), with charts.

- **Totals:** animals and head, records (and how many are not yet verified), vaccinations given, overdue and due-soon doses.
- **Births and deaths by month:** offspring records (born and died) plus group mortality and hatch entries. Young registered from an offspring
  record are not counted twice.
- **Vaccinations:** doses by month, verified against not verified, and the most used vaccines.
- **Records by type**, **vet bookings** (status, money held and released, urgent requests waiting), and a table of **each vet's activity**
  (records entered, files opened, open and finished visits, net earnings).
- **Flagged animals:** every animal a vet flagged as dangerous, with the reason and its last vaccination.

## Admin: Orders

`/admin/orders` lists every real order (not sample data). Search it, filter it (waiting, in progress, delivered, closed, disputes, payment held), and press
**Track** on a row to open a popup with the order's details and its activity.

- **Details:** item and price, delivery, buyer, seller and their contact, the animal's registry ID once it has moved, and the payment (amount, who
  released it, wrong-code count). A held payment links to Finance to release or refund it.
- **Activity:** when the order was placed, when the payment was held, its latest status and when it changed, release or refund, the seller wallet credit
  and platform fee, the ownership transfer, and any admin log entries for the order (for example viewing the confirmation code). Seller steps before
  the latest status are not logged one by one, so only the latest is shown.
- The sidebar badge counts orders under dispute.

## Admin: Categories

The **Add category** button opens a popup (Esc, the X, Cancel or a click outside closes it). Categories are still a demo view, so a new one is not saved.

## Admin: Finance

`/admin/finance` has tabs: **Overview**, **Held payments**, **Wallets**, **Payouts** and **Transactions**, with a period filter (last 30 days, this month, last month,
last 3 months, this year, all time, or any month).

- **Every action that moves money asks for the admin's password** (release or refund a held order or vet payment, approve or reject a payout, pay a wallet out).
  The password is checked on the server (`src/server/dal/reauth.ts`) with the same lockout as sign-in (5 wrong tries, locked 15 minutes). It is never stored.
- **Wallets** lists every seller and vet with what we owe (available), what is held, earned, fees, and paid out. **Pay out** is capped at the available balance.
- **Transactions** joins wallet entries, escrow movements, vet fees and gateway payments in one list with a `channel` (Wallet, Escrow, Gateway). Filter by type, channel or search, and export CSV.
- Migration `010_payouts_and_vet_payment_override.sql` adds `decide_payout`, `create_payout`, `wallet_available` and `admin_resolve_vet_booking` (payouts can belong to
  a seller or a vet; a locked vet booking can be released or refunded by an admin). The overview queue and the sidebar badge use real pending payouts.
- Sellers and vets ask for a payout from their wallet (`/seller/wallet`, `/vet/wallet`). Payouts and refunds go out through AzamPay or PawaPay: see **Payments (AzamPay)** and **Payment gateways and the PawaPay backup**.

## Payments (AzamPay)

Real money moves through the AzamPay Rwanda gateway (`src/server/azampay.ts`). Only the server talks to it; the credentials stay in `.env`.

- **Environment** (all required): `AZAMPAY_TOKEN_URL`, `AZAMPAY_API_BASE_URL` (the `/api/v3/rw` address), `AZAMPAY_APP_NAME`, `AZAMPAY_CLIENT_ID`, `AZAMPAY_CLIENT_SECRET` and
  `AZAMPAY_WEBHOOK_SECRET` (`whsec_…`). Set `APP_URL` to the public https address of the site so a card payer is sent back to the payment page. Without it a card payer
  stays on AzamPay's receipt page and opens the order again by hand. Payment pages never show a secret.
- **Methods:** MTN Mobile Money (v3 collections, the customer approves on their phone) and Visa or Mastercard (v2 payments, the customer enters the card on AzamPay's page and
  eFarm never sees it). AzamPay Rwanda does not support Airtel, so **Airtel Money goes through PawaPay**: see **Payment gateways and the PawaPay backup**.
- **Where it is used:** a buyer pays a reserved order from `/dashboard/orders`, and a customer pays a vet booking from `/vets/bookings`, both through `PayDialog`.
  The money is held (an escrow row, or a held booking fee) and the buyer gets the confirmation code, as before.
- **The rule that matters:** nothing is marked paid because the browser or a webhook said so. The server asks the gateway for the status, checks the amount, and only then calls
  the database function `settle_payment` (migration `015_payments.sql`), which applies the money once. Each try is a row in `payment_attempts` (no Hasura role can read it).
  If the order or booking was cancelled while the customer was paying, the attempt is marked for refund instead of being lost.
- **Status page:** `/pay/[id]` polls the server every few seconds and shows waiting, paid or failed. A waiting payment younger than 10 minutes is resumed, so a double tap never charges twice.
- **Webhook:** `POST /api/webhooks/azampay` checks the Standard Webhooks signature over the raw body (5 minute window), ignores repeats (`payment_events`), and then only uses the message to
  know which payment to look at. Set this address (`https://<your site>/api/webhooks/azampay`) as the callback URL on the AzamPay Developers page. It needs a public https address, so locally the
  status page's polling does the same job.
- **Orders are real now:** `placeOrder` (`src/server/dal/orders.ts`) reads the price, stock and delivery fee from the database, never from the request. The buyer asks, the seller reserves
  (`decide_order`), then the buyer pays. Free adoptions (total 0) can't be requested online yet, because there is nothing to hold.
- **Refunds:** an order or booking refunded in the database (admin refund, vet declines, customer cancels) also returns the money: a card payment is refunded through the card refund API, and
  an MTN payment is sent back to the same number as an MTN payout. A refund that fails stays visible in **Finance → Held payments → Refunds on their way back** with a Try again button.
- **Payouts:** a seller or vet asks from their wallet (MTN number, at least 1,000). An admin approves it, then **Send payout** sends it to the gateway (`start_payout`, `finish_payout`). The wallet is
  debited only when MTN confirms. A payout the gateway was too busy to take stays "Sending", is sent again under the same idempotency key when checked, and goes back to approved after 30 minutes.
- **Test numbers (sandbox):** the last digit of an MTN number decides the result (1 success, 2 rejected, 3 pending then success, 4 account not found, 5 timeout). Test cards are listed in AzamPay's docs
  (`4111 1111 1111 1111` approves).

## Payment gateways and the PawaPay backup

PawaPay (`src/server/pawapay.ts`, v2 API) is the second gateway. Admins watch both at **Admin → Payment gateways** (`/admin/gateways`).

- **Who does what:** cards and card refunds always use AzamPay. Airtel Money always uses PawaPay. MTN collections, payouts and refunds use AzamPay, and switch to PawaPay when AzamPay is
  down (see routing). A payment stays with the gateway that took it, including its refund. The pay dialog greys out a method that cannot be used right now (card while AzamPay is down, Airtel
  when PawaPay is not set up or is down).
- **Health:** every gateway call is recorded (`gateway_health`, `gateway_checks`, function `record_gateway_check`, migration `016_gateways.sql`). Three failures in a row (sign-in failures, timeouts, 5xx;
  not a customer's declined payment) mark a gateway **Down**; one success marks it healthy again. The admin page also probes both gateways (AzamPay: sign in and read the balance; PawaPay:
  `/v2/availability`), and **Check now** forces it. Optionally set `CRON_SECRET` and have a scheduler call `GET /api/cron/gateway-health` with `Authorization: Bearer <CRON_SECRET>` every few minutes.
- **Routing for MTN:** *Automatic* (default) uses AzamPay and moves to PawaPay while AzamPay is down, then moves back by itself. *Always AzamPay* and *Always PawaPay* are fixed choices an admin
  can make (password required, written to the audit log). If a gateway clearly refuses a payment or payout because it is unavailable, eFarm tries the other once.
- **Environment:** `PAWAPAY_API_TOKEN` (required, from the PawaPay Dashboard under System configuration, API tokens) and `PAWAPAY_API_BASE_URL` (optional: `https://api.sandbox.pawapay.io` by default,
  `https://api.pawapay.io` when live). Without a token PawaPay is simply off and Airtel is unavailable.
- **Callbacks:** in the PawaPay Dashboard (System configuration, Callbacks) set `https://<your site>/api/pawapay/deposits`, `/payouts`, `/refunds` and `/checkouts`. The older single address `/api/webhooks/pawapay` still works. Like AzamPay's, the message is never trusted: it only
  tells the server which payment to re-read from PawaPay. Polling covers the same ground when the site has no public address.
- **Ids:** PawaPay needs UUIDs. The attempt id is the `depositId`; a refund's or payout's UUID is kept in `refund_reference` / `merchant_reference`.
- **Payouts and refunds** to MTN or Airtel numbers (072, 073, 078, 079) are sent through the gateway chosen above; the payout row records which one (`payouts.gateway`).
- **Verified against:** the real sandboxes of both gateways (PawaPay: availability, a deposit, a partial refund and a payout; AzamPay: MTN, card and refund).
- **Environment names:** `PAWAPAY_API_KEY` is accepted as well as `PAWAPAY_API_TOKEN`. `PAWAPAY_API_BASE_URL` must be `https://api.sandbox.pawapay.io` (or `https://api.pawapay.io` live): the older `api.pawapay.com/v1` address does not serve this API.

## Fees, deposits and cancellation rules (Admin → Settings)

Every number below is set at **Admin → Settings** (`/admin/settings`), saved in the database (`platform_settings`, migration `018_settings_and_cancellations.sql`) and used on the very next payment, order, booking or payout. Saving asks for the admin's password and writes what changed to the audit log. The defaults and the rules themselves are in `src/lib/settings.ts`; the server reads them through `getSettings()` (`src/server/dal/settings.ts`). Migration `017_fees.sql` adds the payment columns.

- **Deposit:** a buyer or customer pays one of the allowed shares of the price (default 50% or 100%; 100 must always be allowed) through eFarm. Only the deposit goes into escrow or is held for the booking; the rest is paid in person.
- **Buyer service fee**, on top of the deposit and separate from the seller and vet fee: **0.4%** for an order (a RWF 20,000 order paid 50% is a RWF 10,000 deposit plus RWF 40, so the buyer pays RWF 10,040 and the seller sees RWF 10,000 held) and a flat **RWF 500** for a vet booking.
- **Seller and vet fee (5%)**, taken from the released deposit: the RWF 10,000 above becomes RWF 9,500 in the wallet. **The gateway's collection fee comes out of this 5%**, not on top of it: if the gateway takes 3%, eFarm keeps 2% of that sale, plus the buyer service fee.
- **Cancelling an order (buyer):** from `/dashboard/orders` while it is requested, reserved or paid. Nothing paid costs nothing. A paid order loses 5% of the deposit (`orderCancelPct`) and the rest is refunded through the gateway that took it; reserved stock goes back on sale. The buyer is told the fee before confirming (`cancel_order`, `src/server/dal/cancellations.ts`).
- **Pre-orders** (listings of type "upcoming"): the fine is `preorderCancelPct`. A pre-order made 30 days or more before the animals are ready (`preorderLongLeadDays`) cannot be cancelled once 30 days or fewer are left (`preorderLongLockDays`). A shorter one cannot be cancelled once 3 days or fewer are left (`preorderShortLockDays`).
- **Vet bookings:** a visit must start at least 4 hours from now (`bookingMinLeadHours`). A customer cannot cancel when the visit is 24 hours away or less (`bookingCancelLockHours`), or 2 hours or less when the booking was made for the same day (`bookingSameDayLockHours`). Cancelling outside those limits keeps `bookingCancelPct` (5%) of the deposit. This now also works after the vet has confirmed.
- **Payout fee:** what the gateway charges to send one payout, passed on to the seller or vet, by gateway and network (defaults: AzamPay RWF 200 flat for any payout; PawaPay Rwanda MTN RWF 60 + 1% and Airtel 1%, from pawapay.io/fees). It is shown in the withdraw dialog as the person types the amount, stored on the payout (`payouts.fee`), and re-priced when an admin sends it if the gateway changed. The wallet is debited the full amount and the person receives the amount minus the fee. The smallest payout is also a setting.
- **Tracking:** each payment stores the gateway's collection cost (`gateway_fee`), worked out from the collection rates in Settings (PawaPay Rwanda MTN 3.1% and Airtel 2.5% from their price list; the AzamPay figures are estimates until set from your AzamPay contract). **Admin → Finance → Overview → What eFarm earned** shows the seller and vet fees, the gateway cost taken out of them, the buyer service fees and cancellation fees, and what eFarm earned. Payout fees are passed through to the gateways, so they are shown but not counted as earnings.

## Vet bookings

Customers (buyer or seller accounts) book approved vets at `/vets`. Migration `006_vet_bookings.sql` adds `vet_services`, `vet_bookings`
and a vet side to `wallet_transactions`.

- **Speciality and fees:** a vet sets what they treat and their services at `/vet/services`. Customers see them in the directory.
- **Booking:** a day, a start time and a window of at most four hours (a database check enforces it too), the address, phone, an urgent flag,
  how many animals, and optionally a registry ID. The ID is accepted only if the animal belongs to the customer.
- **Payment and code:** the customer pays through AzamPay (see **Payments (AzamPay)**), the fee is held and the customer gets a confirmation code, the same way orders work. The vet confirms or declines
  (declining refunds, and the money goes back through the gateway). After the visit the vet enters the code, and `complete_vet_booking` moves the fee, less 5%, to the vet's wallet.
  Three wrong codes lock the booking.
- **A locked booking** (three wrong codes) has no admin screen yet.

## Becoming a seller

- **Buyers can upgrade, sellers are also buyers.** The navbar's Sell link takes an owner to `/sell`, which shows what eFarm charges (5%, with a worked example), how a sale
  becomes wallet money (the buyer pays, the money is held, the buyer gives the 6-digit confirmation code, the seller enters it, the money lands in the wallet) and the seller
  terms (`src/lib/seller-terms.ts`, a plain-language draft to have reviewed before launch). The owner must tick the box before the account is upgraded.
- The upgrade (`src/server/dal/seller-upgrade.ts`) creates the seller profile (pending verification) and changes the role in one request, saves the terms version and time
  (migration `013_seller_terms.sql`), and re-issues the sign-in cookie. There is no way back to buyer, and vets and admins can't become sellers.
- New seller sign-ups accept the same terms on the register form.

### Identity check at sign-up (sellers and vets)

- `/register` is a stepped form. Buyers: You, Password. Sellers: You, Business, Documents, Selfie, Password. Vets: You, Practice, Documents (ID or passport plus veterinary certificate), Selfie, Password.
- The selfie is taken with the live camera inside a circle (`SelfieCapture`), with a brightness check and, where the browser has `FaceDetector`, a face check. A phone camera-app
  fallback appears only when the camera cannot open. Pictures are shrunk in the browser (`src/lib/image.ts`) and the server-action body limit is 12 MB (`next.config.ts`).
- Files are stored in the private documents bucket under `users/<id>/` as `media_files` of kind `identity_document`, `selfie` and `vet_certificate` (migration `019_identity_checks.sql`).
  The ID type and number are in `identity_checks`. If saving fails the new account is deleted again, so nobody is left half-registered.
- Admins compare them at **Admin → Veterinarians** and **Admin → Sellers** ("Identity checks"). Vets still cannot sign in until approved; sellers sign in at once, and listings go live after verification.
- This is a human check. There is no liveness test or automatic face matching. The camera needs https or localhost.
- A seller keeps the buyer side: `/dashboard` (own pets, purchases, vet visits) works for sellers too, using the buyer database role (`personalActorOf`). A buyer who opens a
  seller page is sent to `/sell`. The seller dashboard now shows the seller's real wallet, orders and animals.

## Admin console

Every admin page reads and writes the database. There is no sample data and no "demo console" notice any more.

- **Sellers, Users, Listings, Health records, Categories** (`src/server/dal/adminData.ts`, actions in `src/app/actions/adminData.ts`): each action checks the caller is an admin, changes the
  row, writes an `audit_log` entry and refreshes the pages. A refused action shows its reason under the row. Suspending a seller flags their live listings. Admins can't change their own
  account or another admin's. Switching a category off hides its listings from the marketplace and stops new animals being registered in it.
- **Audit log** shows only what the server wrote. **Overview** queue, charts and the sidebar counts come from the database too (`getAdminStats`, `adminWaiting`).

## Order flow: request, reserve, pay

1. The buyer **requests** an animal. Nothing is charged, and the order starts as `requested` (the seller sees "To review").
2. The seller **reserves** or declines it. Reserving a batch moves its animals from available to reserved stock. Reserving a **single animal** is refused if another buyer already holds it, and it
   declines the other waiting requests for it. New requests for a held animal are refused until it is free again (migration `021_order_reservations.sql`).
3. The buyer **pays** from My orders within the time in **Admin → Settings → Order reservations** (48 hours by default, 0 for no limit). The order shows "Reserved, pay now" and a pay-by time.
4. A reservation that is not paid in time **expires**: stock goes back, the order shows "Expired", and the audit log says so. This runs whenever orders are read, a request is placed or a payment starts
   (`src/server/dal/reservations.ts`), so no scheduled job is needed.

## Account settings and registering animals

- **Only animals for sale are verified.** A private record or personal pet is `not_required` (no "pending" badge, nothing for admin to do). An animal a seller offers for sale
  (at registration, or later with "Offer for sale" and a price on **My animals**) is `pending` until an admin verifies it at **Admin → Animals** (or the overview queue).
  Verifying it creates an active listing (`animals.asking_price` becomes the unit price, migration `020_animal_sale_review.sql`), so it shows in Explore, on the home page and can be
  saved to favourites. The seller must be verified first. Rejecting or reopening takes the listing off. A seller can take a pending or rejected animal off sale.

- **Settings** (`/dashboard/settings` for owners, `/seller/settings` for sellers) load the signed-in user's own account (name, phone, country, city, district, and for sellers the
  business name, kind and about text) and save them through `src/server/dal/profile.ts`. The user is always the session's user. Email is shown but can't be changed here.
  A verified seller's business name and kind are locked.
- **Register an animal:** owners use `/dashboard/add-animal`, sellers use `/seller/animals/add` (list at `/seller/animals`). The form is `RegisterAnimalForm`, and
  `src/server/dal/animals.ts` creates the animal with a permanent ID. Photos are uploaded right after through `POST /media`.
- **Only sellers can offer an animal for sale.** The server ignores "for sale" from anyone else, so an owner's animals are always private records. New registrations start
  as pending until an admin verifies them. ID tag numbers (microchip, ear tag, ring, tattoo) are generated by the server (`src/server/identifiers.ts`) and a unique index
  (migration `012_unique_identifiers.sql`) guarantees no two animals share one. Photos of an animal for sale become public only once it is verified.

## Photos and documents (Supabase Storage)

Files live in two **private** Supabase buckets, `animal-photos` (images, 5 MB) and `animal-documents` (images and PDFs, 10 MB). Create them with
`node --env-file=.env scripts/supabase-buckets.mjs`. The server needs `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `.env`. The key never reaches the browser.

- Migration `011_media_files.sql` adds `media_files` (path, type, size, owner animal or seller). No Hasura role can read it. `src/server/dal/media.ts` decides who may see a file.
- **Upload:** `POST /media` (same-origin only). The real type is read from the file's first bytes (JPG, PNG, WebP, PDF), the stored name is generated, and there are
  per-animal limits. **View:** `GET /media/[id]` streams the file after checking the viewer, and answers 404 otherwise.
- **Who sees what:** photos of an animal that is for sale, adoption or listed are public. Everything else is for the owner, admins, and vets who looked the animal up.
  A seller's verification documents are for that seller and admins.
- **Who can add:** owners add photos, vaccination cards, certificates and medical documents. A vet who looked the animal up adds documents but not photos. Sellers add
  verification documents on `/seller/settings` and photos of their animals on `/seller/animals`. Admins only look: the animal file (`/admin/animals/[id]`) and `/admin/sellers` show everything.
- Where an animal has no photo, the emoji is shown (lists, cards, file header, marketplace).

## Still on sample data

Seller, listing, health-record, user, order-approval and payout moderation in the admin console, the owner's medical-records
and appointments screens, and the seller's listing management and dashboard still use the sample modules in `src/data`.
