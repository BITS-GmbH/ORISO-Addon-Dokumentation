# Architecture

One ORISO add-on (contract `oriso-addon/v1`, ADR-034) for the counselling documentation of
DigiSucht (delphi). It is separate from the Beratungstools add-on: different audience (only
counsellors write here), different access model (author and agency instead of the client's share).

## App and slots

One app, `documentation`, in two slots. Visibility is dynamic: counsellors only.

- `consultant.session` (side panel in the case view): the documentation of the case. The token
  for this slot carries the agency, the session and the client, verified by the AddonService;
  every `/api/case/**` route takes the case from the token.
- `consultant.navigation` ("Dokumentation" in the counsellor's navigation): "Meine
  Dokumentation", the overview across all cases (see below). The token has no case.

On hosts with add-on location support the open view is part of the host URL and history (prop
`location`, changed with `navigateApp`): back and forward move between views, a reload keeps the
view, and the navigation entry leads back to the main page. Older hosts pass no `location`; then
the view lives in component state. Paths, relative to the app (`''` is the list):

- `consultant.session`: `entry/<id>`, `entry/<id>/edit` (own entries only), `new`,
  `reminder/<id>` (a new entry prefilled from a pending reminder).
- `consultant.navigation`: `entry/<id>`, `entry/<id>/edit`.

Back buttons lead one level up; after saving or deleting, the list replaces the form's history
entry.

## Entries and access

`doc_entries` holds one row per counselling contact: tenant, agency, client (`asker_id`), session,
author (id and username at the time of writing), subject, date, optional time and duration, type of
counselling (`chat`, `video`, `onsite`, `mail`, `phone`, `groupchat`), notes and visibility.

- A counsellor reads entries of the token's client in the token's Träger that they wrote, plus those
  marked `agency` that were written in the token's agency.
- Only the author changes or deletes an entry; for anyone else the entry does not exist (404).
- The setting `teamAccess` presets the visibility of new entries per Träger or agency.
- `user.deleted` for a client deletes their documentation and the stored case and name snapshot. Entries of a deleted counsellor stay, with
  the author's name as written.
- Creating and deleting entries goes to ORISO's audit log through the host API.

## Notes

The observations (`notes`) are written in a rich text editor (TipTap on ProseMirror, bundled into
the UI; it needs no React of its own, so the host's React stays the only one): bold, italic,
underline, two heading levels, bullet and numbered lists, tables, undo and redo.

- `notes_format` says how `notes` is stored: `html` for entries saved with the editor, `text` for
  older ones. Text entries show as paragraphs (a blank line starts one, line breaks stay) and
  become HTML when they are next saved; nothing is migrated in place.
- The server sanitizes the HTML on every write and again on every read (sanitize-html, strict
  allowlist: `p`, `br`, `strong`, `em`, `u`, `h3`, `h4`, `ul`, `ol`, `li`, `table`, `thead`,
  `tbody`, `tr`, `th`, `td`, and on cells only numeric `colspan` and `rowspan`), whatever the
  client sends. The read-only view parses the HTML into an inert document and rebuilds only those
  elements as React elements, so it never sets `innerHTML`.
- Limits: 20,000 characters of text and 200,000 characters of HTML. Empty markup is stored empty.
- Search in the list and the length limit use a plain-text projection (`shared/notes.ts`). The
  statistics count entries only, and audit entries never carry notes.

## Overview across cases

`GET /api/overview?q=&kind=&from=&to=` and `GET /api/overview/entries/<id>` serve "Meine
Dokumentation". Access follows the rule of the case view, applied to every case the counsellor can
open, and is checked on the server for every request:

- Which cases: the sessions in `GET /host/context?subject=self` with the navigation token (the
  sessions UserService lists for the counsellor, with their agencies, and the counsellor's
  agencies), cached 30 seconds per counsellor. Nothing the browser sends names a case or a client.
- Which client a session belongs to: the context has no client ids, so the add-on remembers it in
  `doc_cases` (tenant, session, client, agency) whenever a verified case token reaches it (opening
  the documentation, saving an entry). Migration 005 fills it from the entries that already have a
  session. A session the add-on has never seen in a case token adds nothing to the overview.
- What is shown: per such case, the counsellor's own entries about its client, and entries marked
  `agency` written in the case's agency when the counsellor belongs to that agency. Own entries
  about a client whose cases the counsellor can no longer open are not shown, as in the case view.
- Each entry links to one case: the session it was written in when that one grants access,
  otherwise the most recently seen case of the client that does.
- Search covers subject and notes text: `doc_entries.notes_text` is the plain-text projection of
  the notes, written with every entry and filled at start for older entries (until then the raw
  notes are searched). It also matches the stored client name. Kind and period filter in SQL; the
  answer has at most 1000 entries (newest first) and says when there are more. The list carries no
  notes; the detail route returns one entry with notes after the same check.
- `PUT /api/overview/entries/<id>` changes an own entry from the overview. It runs the same
  check as the detail route (the entry must be readable in a case the counsellor can open per the
  host context and `doc_cases`, else 404), then requires the counsellor to be the author (else
  403), and validates and sanitizes the body with the case route's `entryBody`. Client, agency and
  session are those stored on the entry; ids in the body are ignored. Changes are not audited,
  neither here nor in the case.
- Delete stays in the case: the case writes `documentation.deleted` to the audit log with subject
  `asker`, which the AddonService resolves from the token's client; a navigation token has none,
  so the overview could only audit without the client. The UI says so ("Löschen können Sie den Eintrag im Gespräch.").
- The tools import works in the overview's edit form too, through
  `GET /api/overview/entries/<id>/tools?lang=` and `GET /api/overview/entries/<id>/tools/<tool>/text?lang=`.
  Both run the detail route's check first (else 404) and honour the `toolsImport` setting (else
  404; the detail says `toolsImport`). They pass Beratungstools only the session of the case the
  entry opens in, taken from the stored entry and the access check, never from the request; see
  "Reading from Beratungstools".
- The web app asks for the last 30 days by default (`from`), sorts newest first again on the
  client (date, time with timeless entries last on their day, creation time), and groups clients
  by their newest entry. Pending reminders come regardless of the period and stay on top.
- Pending reminders are those of all the counsellor's sessions (the same rule as in the case),
  limited to the sessions in the host context, each with the session to open.

Client names: without a case token the add-on cannot ask the host for the client's profile, so it
stores a snapshot. Whenever the documentation of a case is opened (`GET /api/case/profile`) or an
entry is saved, it takes the client's display name, or the username when there is no display name,
from `clientProfile` of `/host/context?subject=asker` (the same master data the Stammdaten card
shows) and stores it in `doc_cases.client_label`. The overview shows the newest stored name of a
client; clients whose case has not been opened since then appear as "Ratsuchende Person" with a hint.
The snapshot is deleted with the client (`user.deleted`) or the session (`session.deleted`), and a
renamed display name shows after the next opening of the case.

The case link is `/sessions/consultant/sessionView/session/<id>?addon=dokumentation/documentation/consultant.session`,
the same form the Beratungstools profile tile uses.

## Reading from Beratungstools

The product owner decided that this add-on reads from the Beratungstools add-on directly inside the
cluster, not through the AddonService (ADR-034 has no add-on to add-on route). How it stays safe:

- This add-on passes on the token the AddonService issued for the counsellor's request
  (`aud: dokumentation`, with tenant, agency, session and client).
- Beratungstools accepts such tokens only on its `/internal/**` routes and only for audiences in its
  `TRUSTED_READERS`; all its other routes still require its own audience. It checks the case and the
  client's share itself, exactly as for its own counsellor view, so a tool appears only while the
  client shares it.
- Outside a case (the overview) the token is a navigation token without session or client. This
  add-on then adds `sessionId=<id>` of the entry's case, and Beratungstools authorizes it with the
  rule of its own "Meine Ratsuchenden": the session must be the counsellor's own per its host
  context, the client comes from its own session mapping (404 when unknown or not the
  counsellor's), and then the same share check as in the case.
- `GET /internal/case/tools?lang=` lists the readable tools, `GET /internal/case/tools/<id>/text?lang=`
  returns the content of the tool's counsellor export as plain text and, since Beratungstools
  offers it, as formatted HTML (`html`, with tables where they fit). Neither marks entries as seen.
- This add-on sanitizes that HTML with the notes' allowlist and the editor inserts it at the
  cursor under the tool's title as heading; from an older Beratungstools without `html` it
  inserts the text as paragraphs.
- The NetworkPolicy of the add-on namespace allows exactly this one connection (from
  `addon-dokumentation` to `addon-beratungstools`).

This is a deviation from ADR-034 (section 7: add-ons talk only to the AddonService). If ORISO adds
add-on to add-on reads to the contract, this client is the one place to change (`server/src/tools.ts`).

## Reminders

The add-on subscribes to `session.interaction` (ADR-034). For `appointment`, `call` and `video_call`
(not `message`) it stores one row in `doc_reminders` per tenant, session, counsellor, interaction
type and `occurredAt`, with the day and time in `TIME_ZONE` (default `Europe/Berlin`); a redelivered
event is ignored by the unique key. The Träger comes from the service token, not the payload.

- A reminder is pending while it is not dismissed, not older than 30 days, and the counsellor has no
  entry for that session on that day. Resolution is a query, not a write: an entry dated otherwise
  leaves it pending, deleting the entry brings it back.
- `GET /api/case/entries` returns the counsellor's pending reminders of the token's session;
  `POST /api/case/reminders/<id>/dismiss` hides one.
- `/visibility` reports the number of pending reminders as the app's `badge`: of the token's session
  when there is one, otherwise of all the counsellor's sessions. The AddonService caches the answer
  for its `cache-ttl`.
- For appointments `occurredAt` is the start (UserService sends the event after the end). The
  optional `durationMinutes` (1 to 1440) and `appointmentKind` (`onsite`, `video`, `phone`, `chat`)
  are stored on the reminder (migration 003) and prefill the entry's duration and type of
  counselling; an invalid value is ignored, reminders stored before keep both empty.
- For `appointment` the add-on then notifies the counsellor (`POST /host/notifications` with the
  event's delivery token, recipient `event-consultant`, slot `consultant.session`, `important`),
  unless the setting `appointmentNotification` (default on, read with the token's agency) is off.
  The AddonService sends it at most once per event and only while the counsellor is assigned to the
  session (OpenResilienceInitiative/ORISO-AddonService#9). Title and text name only date and time,
  since the notification may go out by e-mail. Any refusal or failure (older AddonService: 400 or
  403; reassigned: 422; already sent: 409) is logged at info and never fails the event, so the
  reminder is kept and the event not redelivered for it.
- The notification carries two `actions`, "Ja, dokumentieren" and "Nein, hat nicht stattgefunden",
  both to `consultant.session` with the params `{reminder: <id>, answer: yes|no}` (ids only: the
  feed stores params in plain text). The host passes them to the app as the prop `params`; `DocsApp`
  opens the prefilled form for `yes` (replacing the URL with `reminder/<id>`) and dismisses the reminder for `no` ("Erinnerung
  ausgeblendet"), each only for a pending reminder of the counsellor in this case, and answers each
  params object once. Unknown or old ids are ignored and the list is shown. Older AddonServices
  ignore `actions`; the host then shows one button to the app.
- `session.deleted` deletes the session's reminders, `user.deleted` those of a deleted counsellor;
  reminders older than 30 days are deleted when the next interaction arrives.

## Master data

The documentation starts with a collapsible, read-only "Stammdaten" card: the client's master data
as the counsellor's client profile in ORISO shows it (username, display name, topic, postcode,
age, state) and a link to that profile (`/sessions/consultant/sessionView/session/<id>/userProfile`).

- The manifest asks for it with `context: ["client.profile"]`; the AddonService then adds
  `clientProfile` to `/host/context?subject=asker` for a counsellor's token with a session
  (OpenResilienceInitiative/ORISO-AddonService#6). Without the opt-in, older AddonService versions
  ignore the field and the card shows only the link.
- `GET /api/case/profile` passes it on only for the token's session and stores nothing.
- Age and state are registration codes; the web app reads them like ORISO's profile
  (`web/src/core/MasterData.tsx`, consulting type 0 age groups, otherwise U25 ages).

## Statistics

`/stats` returns the number of entries per Träger, in total and per type of counselling, for the
tiles in ORISO-Admin.

## Not yet

- Duration and kind of an appointment in its reminder: `session.interaction` carries neither, and
  the AddonService narrows the payload to ids, type and time.
