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
  returns the content of the tool's counsellor export as plain text. Neither marks entries as seen.
- The NetworkPolicy of the add-on namespace allows exactly this one connection (from
  `addon-dokumentation` to `addon-beratungstools`).

This is a deviation from ADR-034 (section 7: add-ons talk only to the AddonService). If ORISO adds
add-on to add-on reads to the contract, this client is the one place to change (`server/src/tools.ts`).

## Statistics

`/stats` returns the number of entries per Träger, in total and per type of counselling, for the
tiles in ORISO-Admin.

## Not yet

- Master data from the registration: the host API (`/addons/host/context`) has sessions and
  counsellors, not the client's registration data.
- Reminder after a booked appointment with the appointment data taken over: needs the appointment
  management (Los 3).
