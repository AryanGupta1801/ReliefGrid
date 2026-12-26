# Running ReliefGrid

Use Node.js 24 and npm. From the repository root, run `npm ci`. The app starts with `npm run dev` at <http://localhost:3300>. For the optimized Express build, run `npm run build` followed by `npm start`. Set `PORT` to change the listening port.

## Data sources

Copy `.env.example` to `.env` for local development. All settings are optional locally.

| Server variable | Purpose |
| --- | --- |
| `FIRMS_MAP_KEY` | [Request a NASA FIRMS key](https://firms.modaps.eosdis.nasa.gov/api/map_key/). The API fetches the last three calendar days of VIIRS NOAA-20 near-real-time detections in the fixed regional bounding box. |
| `MONGODB_URI` | Connection string with database name, for example `mongodb://127.0.0.1:27017/reliefgrid`. Enables geospatial search and persistent workspaces. |
| `BLOB_READ_WRITE_TOKEN` | Alternative workspace persistence for a private Vercel Blob store. MongoDB takes precedence when both variables exist. |

Keep all three variables in server configuration. A `VITE_` prefix would expose values in the browser build. Never commit the local environment file.

The NASA adapter normalizes acquisition times such as `724` to 07:24 UTC. A warm server instance caches a successful request for 15 minutes and backs off for two minutes on failure. Stale results and archived observations are labelled. The fallback archive is static, so a narrow time window on a new report can legitimately return no archived matches. Sample exercise observations are placed relative to the start of the scenario.

The Express API gives each browser a random, HTTP-only workspace cookie. It expires seven days after the last change. MongoDB uses expiry indexes on workspaces and observations. Private Blob files have an eight-day lifetime. Local SQLite removes expired workspaces on startup. Clearing the cookie starts a separate exercise.

## Tests

```sh
npm test
TEST_MONGODB_URI=mongodb://127.0.0.1:27017 npm test
```

The first command runs the domain and importer suite. The second includes a live MongoDB test using a randomly named test database. That test creates and removes its own database. Use a development instance. Each Vercel build runs the tests before bundling the app. The database integration test runs when a test database is configured. An [optional GitHub Actions template](check.yml.example) runs the full suite against MongoDB 8 and builds both editions. To enable it, copy the template to `.github/workflows/check.yml`.

The geospatial fixture contains three distinct observations. Only one falls within a kilometre of the incident and within half an hour of its timestamp. Reimporting the rows inserts zero additional observations. The reservation tests cover depleted stock, rollback, confirmation, concurrent requests and partial delivery.

## Deploy the full app on Vercel

1. Import the repository as a Vite project with Node.js 24. Keep the root directory at the repository root. The checked-in configuration builds `dist/` and serves Express at `/api/desk`.
2. Configure either a MongoDB database reachable by the deployment or a private Vercel Blob store connected to the project. Vercel functions require persistent storage for the full edition.
3. Add `FIRMS_MAP_KEY` to the production server environment for automatic satellite updates. Keep secrets out of preview environments that run untrusted code.
4. Deploy. Open **NASA FIRMS** and check the timestamp. Reserve Hill Road’s 20 kits, reload and check the inventory. Reset from **Demo workspace**.

## Static edition

`npm run build:standalone` creates `standalone/` for a static host at the domain root. It ships the dated satellite archive, stores an independent exercise in browser storage for seven days and uses the Web Locks API where available. The same allocation and validation functions run in this edition. This build makes no API calls for reports or satellite data. Map tiles outside the included terrain area require network access.

## Manual walkthrough

![Hill Road with two proposed allocations](hill-road.png)

Try **New report**, set a pin and enter a fictional field note. Confirm the report, request kits, reserve the proposed split, dispatch each load and mark it delivered. **Activity** records each step. Use a second tab to exercise the revision check. The second write from an old view will reload the current inventory.
