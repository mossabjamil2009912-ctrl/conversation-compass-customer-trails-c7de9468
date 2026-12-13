<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- Quote-user RPCs carry the server-sealed session through a same-origin, memory-only header transport; never expose an admin session token. Why: embedded browsers may block cookies while quote ownership must remain enforced.
- Embedded or sw-bypassed pages neither restore nor persist app query snapshots, and delete only app snapshot keys. Why: stale fallback data must not conceal failed live reads or erase queued messages.
- Every dismissible UI layer (modal, drawer, sub-tab, or multi-step wizard past step 0) registers with `useBackLayer` from `src/lib/use-back-layer.ts`. Why: mobile hardware/gesture Back must step back inside the app and only exit from the root screen.
- Station card buttons use one full-width grid column with stretched children. Why: inherited button centering must not shift logos, status badges or value columns with name length.
- Private engineer-add page `/acts/add` (`acts_.add.tsx`, `acts-adder.functions.ts`) is guarded by `ENGINEER_ADDER_CODE`, separate from `DASHBOARD_PASSWORD`; it only inserts pending engineers (`added_via='adder'`) and edits those rows. Why: owner wants a shareable link with add-only rights.
- Typed-in extra locations/services/specialties persist in server-only `acts_options`; built-in lists live in `acts-data.ts` (`SERVICE_GROUPS`, `SPECIALTIES`). Why: new options must reappear for the next engineer.
- Retired public portal /acts and self-registration /acts/join redirect to /engineers; /acts remains an Outlet layout for existing review links. Why: the owner now uses the internal portal without losing stored profiles or reviews.
- Initialize self-registration forms from the completed live read before persisting drafts; only merge drafts with the same saved row ID and reload the ID after saving. Why: blank drafts must not mask existing data or turn edits into duplicate registrations.
- User-mode result windows (quote, PVsyst, feasibility, SLD, «ملف المنظومة») end with only `FileActions` (تحميل / مشاركة) sharing the PDF file itself via `file-share.ts`; PDFs are prepared before the tap so the share sheet keeps user activation. Quote and feasibility HTML → vector PDF via `dom-pdf.ts` (browser layout redrawn as real text/shapes with static Cairo TTFs `public/fonts/pdf-cairo-*.ttf`, never screenshots); system file merges parts with pdf-lib, SLD always light + portrait there. Why: owner wants file sharing, not links or print dialogs.
- HV systems with 2+ inverters offer an optional «بند لوحة AC Protection Grid» extra (next to grounding/lightning/mounts, `extra-bundles.ts`), never auto-added; the `grid_panels` item is picked by `pickGridPanel` (branches ≥ inverter count, main/branch MCCB ≥ `acBreakerAmps`); `Formulas.gridPanel` hides the option. Why: owner wants the panel optional like other extras.
- Study SMS builds its link on the fixed acte.lovable.app redirector (forwards /s/<code> to this app) from a validated file code in the server-only link helper; never use a caller-supplied origin or signed storage URL, and reject bodies over one Arabic segment. Why: one-segment messages without changing the app address.
- Customer link `/customer` (`customer-link.*`): quote-only session (`customer: true`, no team check); visibility is a server-saved list of hidden label ids in `app_settings.customer_visibility`, applied by `CustomerVisLayer` only there; editing lives in the CRM administrator section and is server-guarded by the dashboard password; bot links come from `/api/public/customer-link` (HMAC phone token). Why: owner controls what customers see without code changes.

- CRM sections share administrator authentication and only organize navigation; stored section selection is never an authorization boundary. Why: all three departments intentionally use the same password.
- Share CustomerExperience between the public customer route and CRM previews, but only public entry creates a customer session. Why: previews must not replace the administrator session.

- CRM engineers portal uses ActsAdmin for approved profiles and pending registration requests. Why: the staff portal manages engineers without exposing customer service workflows.
- The direct /engineers entry renders ActsAdmin in public read-only mode using actsListEngineers; private registrations and CRUD remain in authenticated CRM mode. Why: the shared link opens without credentials without exposing staff data or granting anonymous administrative access.
- Assistant dismissal stops voice input/output and clears its file layer; file dismissal returns to the existing conversation. Why: each close control must affect only its intended layer without sending speech after closing.
- Returning user entry shares remembered-user identity restoration through UserLoginForm and always revalidates with loginAccess; explicit user logout forgets it. Why: skip repeated entry without trusting browser storage as permission.
- Customer app install: `/customer` swaps the manifest link to `public/customer.webmanifest` (start/scope `/customer`, ACTES logo icons); SMS viewer app button always opens `/customer`. Why: customers install the customer-service app, not the staff system.
- Customer app support chat (`CustomerSupportChat.tsx`, `customer-support.functions.ts`) writes to CRM `messages` with `customers.app_chat=true` and opens a support ticket; `sendMessage` skips WhatsApp for app_chat customers (`support-channel.ts`); typed phones only see messages since `supportSince`. Why: replies must reach the app without exposing another number's history.
- Customer-service screens live only in «إدارة المسارات» (مسار العملاء + «إعدادات مسار العملاء»), never under «الخدمات والدعم الفني»; the preview reuses `CustomerExperience` from `/customer` with `customer-mode.ts` behaviour and a dashboard-password support chat (`preview` in `customer-support.functions.ts`). Why: owner removed the duplicate CRM button.
- Admin restore always opens the section-choice screen (no `actes_section` restore). Why: owner wants the app to open on the first screen.
- Support registration: name + phone (9 digits, 70/71/73/77/78 via `normalizeYemeniPhone`) are asked once per device and locked in server-only `support_devices` keyed by a browser device id (`support-phone.ts`); `supportSend` always uses the locked name. Why: owner wants customers unable to change them from the same phone.
- Support reply alerts: `SupportAlerts` polls `supportUnseen` outside the chat (toast + tone + badge, rule `shouldNotify`); CRM `sendMessage` to app chats also pushes via Firebase (`customer-push.server.ts`, tokens in `customer_push_tokens`, worker `public/firebase-messaging-sw.js` on its own scope so it never replaces `/sw.js`). Why: customers must notice replies while outside the chat.
- Team quote PDFs must await `saveQuote` through the per-builder `quote-autosave` cache and use its stored number; ownership remains derived from the server-verified session, not client IDs. Why: generated quotes must appear under their creator without duplicate rows on reopening.
- «إدارة المسارات» (`user` section, `PathsHub.tsx`) groups مسار الإدارة (team login), مسار العملاء (/customer), and admin-password-gated (3s hold) archives, customer-path settings and team; these no longer appear in CRM tabs or connection settings. Why: owner wants one place instead of scattered entries.
- AccessLogin renders the paths hub instead of the root section buttons, with separate Back layers for the hub and its selected entry. Why: navigation must replace the screen and return one level at a time.
- Sales opens an area picker; `SalesArea` filters dashboard views into conversations/orders/quotes or catalog, with a separate Back layer. Why: catalog navigation stays independent without changing shared administrator authorization.
- The customer path (`/customer`) shows its own Back button only when it was opened from inside «إدارة المسارات» (`customer-path.ts` flags) or while a back layer is open (`useBackLayerCount` in `use-back-layer.ts`); one tap closes the open layer and the last tap reopens the paths hub. Why: public customer entry must keep no way to leave the app, while staff return one step at a time.
- Product-library imports retain verified local asset pointers and a typed manifest shared by browsing and assistant delivery; staff replacements win. Why: source assets are project-scoped and missing storage files must not produce broken links.


- Deye station views fetch provider history and device measurements through deye.server/deye-data; normalize measured flow signs once, preserve raw keys, and never derive battery kWh capacity from live voltage. Why: complete monitoring without estimated values.
