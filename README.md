# Dokumentation (ORISO add-on)

Counselling documentation for ORISO as an add-on (contract `oriso-addon/v1`, ADR-034), behind the
[AddonService](https://github.com/OpenResilienceInitiative/ORISO-AddonService). Counsellors
document each counselling contact of a case: subject, date, time, duration, type of counselling
and observations, private or visible to colleagues of the same agency. "Meine Dokumentation" in the
counsellor's navigation lists every entry they may see across all their cases. Shared content from the
[Beratungstools](https://github.com/BITS-GmbH/ORISO-Addon-Beratungstools) add-on can be inserted
into an entry, in the case and in the overview. Design: [ARCHITECTURE.md](ARCHITECTURE.md). Description for admins:
[docs/README.md](docs/README.md).

## Layout

| Path | What |
|---|---|
| `server/src` | Fastify API (Node 24 runs the TypeScript directly), migrations in `db/migrations` |
| `web/src` | UI bundle (React, the host's web kit) |
| `shared` | API types, texts in six languages |
| `web/dev` | kit stand-in and the local preview |
| `tooling/vite-plugin-oriso-addon` | copy of the AddonService's Vite plugin |

## Development

```sh
npm install
npm run db:up             # MariaDB on localhost:3308 (compose.yaml)
npm run preview           # http://localhost:5180/dev/preview.html: two counsellors of one agency, one of another, and the overview
npm test                  # unit tests, server and web
npm run test:integration  # against MariaDB (database dokumentation_test)
npm run lint && npm run typecheck
npm run build             # dist/ui/entry.js
```

The preview runs the real API with locally signed tokens, a host stand-in and a stand-in for the
Beratungstools add-on; "Beispieldaten" fills in a case.

| Variable | Default | |
|---|---|---|
| `DATABASE_URL` | (required) | `mariadb://user:password@host:3306/dokumentation` |
| `ADDONSERVICE_URL` | `http://addonservice:8090` | JWKS and host API |
| `ADDONSERVICE_ISSUER` | `oriso-addonservice` | |
| `TOOLS_URL` | (off) | Beratungstools inside the cluster, e.g. `http://addon-beratungstools.addons.svc.cluster.local:8080` |
| `TIME_ZONE` | `Europe/Berlin` | day and time of the counselling contacts to remind of |
| `PORT` | `8080` | |
| `ADDON_VERSION` | version from `package.json` | set per image build; manifest version and bundle path `/ui/<version>/entry.js` |

Images: `harbor.mybits.dev/digisucht/addon-dokumentation:0.1.0-<sha7>`, built by
`.github/workflows/build.yml` on pushes to main.
