# Architecture

One ORISO add-on (contract `oriso-addon/v1`, ADR-034) for the counselling documentation of
DigiSucht (delphi). It is separate from the Beratungstools add-on: different audience (only
counsellors write here), different access model (author and agency instead of the client's share).

## App and slot

One app, `documentation`, in the slot `consultant.session` (side panel in the case view). Visibility
is dynamic: counsellors only. The token for this slot carries the agency, the session and the
client, verified by the AddonService; every route takes the case from the token.

## Entries and access

`doc_entries` holds one row per counselling contact: tenant, agency, client (`asker_id`), session,
author (id and username at the time of writing), subject, date, optional time and duration, type of
counselling (`chat`, `video`, `onsite`, `mail`, `phone`, `groupchat`), notes and visibility.

- A counsellor reads entries of the token's client in the token's Träger that they wrote, plus those
  marked `agency` that were written in the token's agency.
- Only the author changes or deletes an entry; for anyone else the entry does not exist (404).
- The setting `teamAccess` presets the visibility of new entries per Träger or agency.
- `user.deleted` for a client deletes their documentation. Entries of a deleted counsellor stay, with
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

## Reading from Beratungstools

The product owner decided that this add-on reads from the Beratungstools add-on directly inside the
cluster, not through the AddonService (ADR-034 has no add-on to add-on route). How it stays safe:

- This add-on passes on the token the AddonService issued for the counsellor's request
  (`aud: dokumentation`, with tenant, agency, session and client).
- Beratungstools accepts such tokens only on its `/internal/**` routes and only for audiences in its
  `TRUSTED_READERS`; all its other routes still require its own audience. It checks the case and the
  client's share itself, exactly as for its own counsellor view, so a tool appears only while the
  client shares it.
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
