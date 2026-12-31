# Alderwell Hospital

Single-hospital development project. Use fictional data only. The credentials-free preview has shared, selectable test identities. Never expose demo mode as a real service. No live hospital, staff credentials, fees, emergency numbers, facilities or results have been verified.

## Try it

Use **Patient Portal** on the homepage. Pick Patient, Doctor, Super Administrator or expand Other staff and doctors. Use Sign out to switch roles. In the hosted demo, switch roles in the same tab to see changes. A newly booked cardiology visit is visible to the first doctor and to administration. The demo payment action records a simulation and never collects card details.

1. Try Find a Doctor, filter by language, open a profile and book. Enter a fictional phone number such as 555 0100.
2. Under Appointments, change or cancel a future visit. The status of the old entry remains visible.
3. Sign in as the relevant doctor. Use Records to write a synthetic visit summary, or request a test in Laboratory. The assigned technician can submit a result. The ordering doctor must release it before it appears to the patient.
4. Under Super Administrator, open Website. Edit a headline, save the draft, verify the public homepage is unchanged, then publish. The sections field accepts specialties, about, doctors, facilities, locations, articles and faq. Navigation labels are ordered and separated with a vertical bar. Doctors controls medical profile content, fees, availability, approval policy and days off. The site uses the Africa/Lagos clock and US dollars (USD). Fees and invoices accept cents. The contact numbers are fictional examples.

## Preview on Vercel

Import this repository at the root with the Next.js preset and the default build script. A fresh deployment with no hospital or Firebase settings runs a fictional demo. On Vercel, explicit `HOSPITAL_MODE=demo` also uses this preview. For an existing project, redeploy after changing environment variables. Do not copy the localhost origin to Vercel.

The public pages render from sample data. Portal sign-in, simulated payments, bookings and edits run in the browser using session storage. Refreshing the tab keeps changes, closing it ends the demo. The server does not accept private requests or writes in this mode. Do not enter real patient details. Setting `HOSPITAL_MODE=firebase` selects the separate staging setup below. A Firebase error never activates the demo.

## Local Next.js

Use Node.js 24 and npm. From the project root run `npm ci`, copy `.env.example` to `.env.local` and run `npm run dev`. Open http://localhost:3000. The example explicitly selects demo mode. If changing port or host, update APP_ORIGIN to the matching origin without a trailing slash. The demo stores its synthetic data in alderwell.sqlite using an immediate transaction. For a fresh run, stop the server and set SQLITE_PATH to an unused local filename. Keep every SQLite file and local secret outside version control.

- `npm run lint`, `npm run typecheck` and `npm test` check code and business rules.
- For the separate browser suite, install Playwright Chromium with `npx playwright install chromium`. Start the demo locally. In a second shell run `npm run test:e2e`. TEST_URL may point to a different isolated demo. Never target a production instance. This suite writes test appointments.
- `npm run build` creates the Next.js build. This distribution contains the stand-alone Next.js project. The hosted preview uses a separate Worker. `npm start` runs the Next.js server. The Worker is a separate React browser build with the same components, synthetic authentication and the shared domain rules. The managed preview uses a D1 database and drizzle/0000_hospital.sql with compare-and-swap revision checks. This compact storage adapter is for a small demo only. Do not serve its bundle as the Firebase application.
- The initial implementation uses Next.js 16, React 19, strict TypeScript, Tailwind CSS 4, custom controls, Lucide, React Hook Form, Zod, Framer Motion, FullCalendar and Recharts. Local photos and fonts are in public. See PHOTOGRAPHY.md and the font licence files.

## Configured staging

Use a dedicated, access-controlled Firebase staging project with synthetic data. Configure email/password, verified email, allowed domains and Firestore. Connect a private Vercel Blob store to the hospital project. Keep BLOB_READ_WRITE_TOKEN server-only and isolate production from preview and development stores. Set HOSPITAL_MODE=firebase and APP_ORIGIN to an HTTPS staging origin. Copy the NEXT_PUBLIC_FIREBASE_* fields in .env.example from your Firebase web app. The measurement ID does not enable analytics. Keep HOSPITAL_MODE=demo on Vercel while preparing Firebase. With server credentials present, Vercel builds also check access to Firebase without connecting demo visitors to the database. Do not use a public web API key as an Admin credential. Restrict the web key to the required domains and APIs. Keep all other values in server secrets. Use a dedicated service identity via server-only client_email and private_key, Application Default Credentials or FIREBASE_SERVICE_ACCOUNT JSON. Give the runtime only the access needed for its database and Auth checks.

To verify a new Blob connection, set BLOB_CHECK_COMMIT to the exact Git SHA for one production build. The check writes, reads and removes a synthetic image and report with fresh random IDs.

For synthetic testing set NEXT_PUBLIC_HOSPITAL_STAGING=true. To add just the APP_ORIGIN hostname to Firebase Auth on one production build, set FIREBASE_DOMAIN_SETUP to the exact hostname followed by @ and the full Git commit SHA. This opt-in preserves existing domains and only applies to that commit.

Use the default npm run build script on Vercel. It checks the Firebase Auth project and domain when web configuration is present, without creating an account. In Firebase mode the build also runs the public Firestore queries before deploying. An empty Firestore project has no doctors or test accounts. Provision staff and populate the directory before inviting users.

Deploy the supplied Firebase rules and indexes with the Firebase CLI for your explicit staging project. The Firestore rules deny direct client data access. Admin SDK operations run behind the server authorization layer. All Blob objects are private. The media route streams only published WebP images to visitors. Use only cleared publicity images. The report route checks the session and record permissions on each request and streams the PDF as a non-cacheable download. PDF uploads need a quarantine and malware-scanning service before real use.

### Staff provisioning

1. A trusted operator must verify employment, identity, role and clinical privileges outside this project. Use a separate staff-only Auth account. Register and verify its email. Finish provisioning before the first hospital sign-in. Existing patient identities cannot be promoted by the script.
2. From a trusted operator environment set STAFF_UID, STAFF_EMAIL and STAFF_ROLE alongside the server settings. Use the matching Firebase UID and verified email. Bootstrap with the role `Super Administrator`. Run `node scripts/provision.mjs` with those variables injected. The script requires an active account with a matching verified email, checks for an existing user, and writes an audit entry. Sign in with the verified email and password. Remove provisioning privileges after use.
3. For a doctor, first add a profile via Doctors. Create the matching Firebase Auth account with that exact profile ID as UID using the Admin SDK in an authorized provisioning environment. Complete email verification, then provision using the Doctor role. Staff permissions and enabled status are checked server-side. Deactivate staff in the portal and revoke their Firebase sessions during offboarding.

### Provider connections

- Paystack is restricted to test secrets. Set PAYSTACK_SECRET, PAYSTACK_WEBHOOK_SECRET and APP_ORIGIN. Register the HTTPS /api/webhook endpoint with timestamped Paystack-Signature signing enabled. Checkout opens the hosted provider page. The return URL never settles an invoice. The server checks the signature, provider verification, reference, amount and currency. Duplicate receipts are idempotent. The scheduler can hold a slot for 10 minutes. Late payments are flagged for refund review. Real refunds require an operator at the provider. Reconcile unmatched/duplicate payments and expired checkouts before considering any live integration.
- For notification testing use RESEND_KEY, FROM_EMAIL and/or an approved HTTPS SMS_ENDPOINT accepting JSON fields to and text, bearer SMS_KEY and an Idempotency-Key header. Restrict to sandbox recipients. Use CRON_SECRET and schedule a server call to /api/reminders with a bearer token. This queues next-day reminders and drains up to ten opted-in notifications per run. In-app notices work independently. Email and SMS contain a generic portal link only. Delivery failure handling, opt-out suppression and provider callbacks need operational testing.
- Video sessions use a clinician-supplied HTTPS meeting link tied to a confirmed virtual appointment. The app has no embedded video transport. The conferencing provider must enforce room access and expiration separately. Do not paste reusable or public meeting URLs.
- For a Vercel staging deployment, import the Next.js root, use Node 24, install with npm ci and set the build command to `npm run build`. Set all staging variables in the correct environment and use a dedicated project and domain per hospital. Keep preview protection enabled. Never set demo mode on a live deployment. Only enable PUBLISH_VERIFIED_DIRECTORY=yes after independently verifying the directory, institutional details and consent for public listings.

## Architecture and release boundaries

The App Router catch-all serves public pages and the private portal shell. Public SSR returns published settings, enabled clinicians and availability. No private documents are rendered into public HTML. The browser refreshes calendars every 15 seconds. The server recomputes availability at commit. It checks local weekday, opening hours, holidays, visit length, conflicts and reservations. Each Firestore slot is protected by a deterministic clinician/date/quarter-hour document. Set the time zone before taking bookings. Existing invoices retain their issued currency.

Firestore uses websiteSettings/current for the published site and draft including departments, locations, articles and FAQs. Users contains patients and staff roles. Doctors includes weekly availability. Appointments, appointmentSlots, invoices, sessions, events and audit hold scheduling, accounting and operations. Typed entries hold versioned clinical records, prescriptions, labs, messages, inventory and ward activity. Transactions currently hydrate collections for private operations and write changes. This single-hospital staging model needs scoped queries, pagination, immutable audit retention, independent payment/refund and consent ledgers, and load tests before scale. There is no multi-tenant isolation layer. Use isolated deployments.

Security and operational review remain mandatory before use with patients. Replace every sample page, privacy statement, synthetic record, image, qualification, fee and contact. Validate all integrations end to end. Review consent and retention by data class, implement deletion and legal holds, use a shared rate limiter and security monitoring, replace inline script allowances with nonces, check all file handling, validate time zones and access expiry, and audit appointment assignment, medication and dispensing workflows with clinical personnel. Confirm vendor agreements, hosting regions, encryption, independent security testing, accessibility testing, regulatory applicability and incident response. No HIPAA, GDPR or NDPA compliance is claimed.

Before go-live establish encrypted Firestore exports and point-in-time recovery, private object versioning, and separate access-controlled backup storage with an approved retention period. Test restoring into an isolated project, reconcile slot locks and payments against provider records, invalidate sessions, and check audit and attachment access before cutover. No automated backup schedule, external monitoring or recovery drill is active in this demo.

