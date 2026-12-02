# Response to the Website Growth, Consent & About Us Brief

Status of each deliverable in section 11 of the brief, for the build in this repository.

| # | Deliverable | Status |
|---|---|---|
| 1 | Consent banner and preference centre | **Done and tested.** First layer: "Alle akzeptieren", "Alle ablehnen", "Einstellungen", accept and reject equal; nothing preselected; Imprint and Privacy usable while the banner is open; choice stored with version + timestamp; "Cookie-Einstellungen" in every footer reopens it; withdrawal deletes the analytics cookies. Self-hosted (no CMP vendor, so no extra processor). The banner appears as soon as a GA4 ID is configured. |
| 2 | GA4 with Consent Mode v2 | **Implemented, waiting for the property.** Basic implementation: no Google tag before consent; ad signals always denied; analytics_storage granted only after "Analyse". Events: page_view, click_contact_email, click_phone, contact_form_start, contact_form_submit, never form contents or personal data; Google signals and ad personalisation off. Tested with a dummy ID. **Needed:** the company creates the GA4 property under its own Google account and sends the measurement ID (G-…). |
| 3 | Search Console | **Prepared.** Sitemap with German and English URLs and hreflang, robots.txt, canonicals, one H1 and unique titles/descriptions on every page, ProfessionalService structured data (only confirmed facts). **Needed:** the company verifies the domain in Search Console (DNS TXT record in Cloudflare DNS, preferred) and submits `https://www.consultaxis.de/sitemap.xml`. |
| 4 | Google Business Profile | **Assessed (see below); not created.** |
| 5 | Contact form data flow | **Done** (see below). Retention period still to be decided by the company. |
| 6 | Privacy Policy DE + EN | **Rewritten** for Cloudflare, the Worker form, Email Routing, consent management and GA4 (the GA4 sections appear automatically once an ID is set). Open: mailbox provider and location, deletion period, DPO decision, Cloudflare log retention, confirmation that the Cloudflare and Google data processing terms are accepted. Legal review before launch. |
| 7 | About Us | **Done** with the approved German copy and an English translation; no founder profile, staff numbers or references. |
| 8 | Technical inventory | Updated: `TECH-INVENTORY.md`. |
| 9 | Account ownership | GA4, Search Console and Cloudflare must belong to the company's accounts; the developer gets invited roles only. No credentials in this repository. |
| 10 | Staging + test report | Tested on Cloudflare's local runtime (wrangler dev): 28 pages at 1440/1024/768/390, no overflow, no external requests, form, consent and analytics flows. Test on the real staging after deploy. |

## Contact form data flow (Cloudflare)

Browser → HTTPS POST `/api/contact` → Cloudflare Worker (`_source/worker/index.js`: same-origin check, honeypot, minimum fill time, validation) → Cloudflare Email Routing `send_email` → mailbox info@consultaxis.de. Nothing is stored by the website: no database, no file, no CRM. Enquiries then live only in the mailbox; the company must set a deletion rule (suggestion: unsuccessful enquiries deleted 6–12 months after the last contact). No CRM has been selected; if one is introduced, it must be added to the inventory and the Privacy Policy first.

**Setup in Cloudflare (once):** Email → Email Routing → enable for consultaxis.de (Cloudflare adds the MX/SPF records), add and verify `info@consultaxis.de` as destination address. The Worker sends from `website@consultaxis.de`. Without this, the form shows its error message with the email address.

## Google Business Profile: eligibility

A profile is only allowed for businesses that meet customers in person at a location they staff, or that travel to customers. ConsultAxis may qualify **as a service-area business** if consultations genuinely take place at clients' premises or properties, with the address hidden. It does **not** qualify on the basis of the registered address alone if customers are not received there, and a virtual office is not allowed. Decision needed from the company: Are clients received at Dorfstraße 14 during staffed hours? Do consultants travel to clients? Only if one is true, create the profile under the company's Google account with the exact name "ConsultAxis UG (haftungsbeschränkt)", phone +49 1522 8387089, website and a consulting category.
