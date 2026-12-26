# ReliefGrid

**A disaster response exercise for Karnataka’s Western Ghats.** ReliefGrid helps a coordinator answer three different questions. Where did a satellite detect heat? What did someone on the ground report? Which depots can supply the response?

**[Open the live dashboard](https://reliefgrid-aryan.vercel.app/)** · [Project background](https://heyaryan.vercel.app/projects/reliefgrid/) · [Engineering note](https://heyaryan.vercel.app/writing/nasa-firms/) · [Run and deploy](docs/running.md)

![ReliefGrid operations overview with the Bhadra Reservoir, active incidents and kit inventory](docs/overview.jpg)

## One request, two depots

Open **Hill Road fire** on the map. Twenty households need kits. Lakkavalli, the nearest depot, has only twelve.

| Depot | Starting stock | Reserved | Still available |
| --- | ---: | ---: | ---: |
| Lakkavalli | 12 | 12 | 0 |
| Tarikere | 18 | 8 | 10 |

Choose **Reserve 20 kits**. Cancel before dispatch and both depots recover their original stock. Dispatch either shipment and cancellation locks. The request stays in transit until both deliveries arrive.

The two outcomes exercise the same inventory rule. A kit already on a truck cannot be promised to another team. **Demo workspace → Reset exercise** restores the scenario.

## From a detection to a decision

- **Inspect heat detections.** The map overlays NASA FIRMS NOAA-20 VIIRS readings on local reports. Each observation includes acquisition time in UTC, coordinates, confidence and fire radiative power.
- **Review field reports.** Filter by distance and time around a report. Link several overpasses to one incident. A coordinator confirms the report before requesting aid.
- **Allocate stock.** A preview ranks depots by great-circle distance. A reservation succeeds only when the combined stock covers the entire request.
- **Follow the response.** Track individual shipments, restock depots, resolve incidents and export incident, inventory, dispatch and activity records as CSV.

This is an independent portfolio project by [Aryan Gupta](https://heyaryan.vercel.app/). Field reports, exercise readings, depots, images and deliveries are simulated. The NASA panel identifies the source and date of satellite readings. No report reaches emergency services.

## Engineering decisions

| Concern | Implementation |
| --- | --- |
| Repeated satellite passes | The importer builds a stable ID from satellite, instrument, UTC acquisition time and coordinates. MongoDB upserts repeated rows. Importing a reading has no path to the request workflow. |
| Spatial accuracy | GeoJSON stores longitude first. A MongoDB `2dsphere` index supports a `$nearSphere` search with a time window. The local and Blob adapters apply the same filters using the Haversine formula. |
| Concurrent reservations | A workspace holds requests, depot balances and recent events together. The API checks the client revision and commits one conditional write. A competing tab gets HTTP 409 and reloads the winning state. |
| Reviewable demo | Each visitor gets an isolated exercise. A fixed regional query keeps the FIRMS key on the server. The feed cache coalesces concurrent requests and falls back to a dated archive if NASA is unreachable. |
| Map performance | The initial Leaflet view uses a locally rendered terrain mosaic. The overview needs no external map tiles at its starting extent. Wider views and satellite imagery load on demand. |
| Motion and access | CSS animates map markers, panel transitions and inventory bars. IntersectionObserver triggers scroll reveals. Reduced-motion preferences disable the transitions, and the list provides a keyboard-accessible route to incidents. |

### Implementation

**React, Vite, Leaflet, Express, Node.js 24 and MongoDB.** The live Vercel demo stores each visitor’s exercise in private Blob storage with conditional writes. The MongoDB adapter adds indexed spatial queries and observation history. Local development defaults to SQLite.

- [Map and layer handling](src/Terrain.jsx)
- [FIRMS ingestion and geospatial queries](server/firms.js)
- [Reservation and shipment rules](shared/operations.js)
- [API and revision checks](api/desk.js)
- [Automated tests](test/)

### Run locally

```sh
npm ci
npm run dev
```

Open <http://localhost:3300>. Without credentials, the local server uses SQLite and the included December 2026 FIRMS archive. [Configuration, integration tests and deployment](docs/running.md) cover live observations and persistent hosting.

## Scope and sources

A heat detection may come from an industrial site. A nearby reading is evidence for review. The app cannot verify a wildfire, predict road access or route a real dispatch. Inventory planning uses straight-line distance. The exercise keeps the most recent 250 activity entries.

Satellite data courtesy of [NASA FIRMS](https://firms.modaps.eosdis.nasa.gov/), operated by NASA Earth Science Data and Information System. VIIRS near-real-time data are subject to revision. The included archive contains 123 NOAA-20 readings acquired on 24–26 December 2026 within 74–78° E and 11–16° N.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) via [OpenFreeMap](https://openfreemap.org/). Elevation from [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/), including NASA SRTM data. Additional basemaps from [CARTO](https://carto.com/attributions) and [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9). Icons by [Lucide](https://lucide.dev/). The exercise photographs are AI-generated illustrations.
