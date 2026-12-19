# Geo Cache search

Set `GEOCACHE_API_KEY` in the server environment or in an ignored local `.env.local`. The Worker documentation's `GEOCODE_API_KEY` also works as a fallback. Keep both server-only. The browser posts a query to `/api/geocache`, and only that route sends `x-api-key` and `{ "text": "…" }` to `https://api.geocache.dev/v1/geocode`.

Run `npm ci` and `npm run dev`. To check a change, run `npm test`, `npm run lint` and `npm run build`. The tests stub HTTP and need no credentials.

## Search behavior

The Worker treats a single token as a country. The app adds a country to a bare city name when the local index has one match. For example, entering `Riyadh` sends `Riyadh, Saudi Arabia` in one request. The result shows the lookup text. For a region, use an explicit label such as `Riyadh Region`. For duplicate names, include the country and, if necessary, the region. The index has limited coverage. Supply the country to override a suggestion or to search for an unlisted city. Country queries and comma-separated input go directly to the Worker.

The npm dev, test and build scripts generate `.generated/places.json` from names and country codes. Install dev dependencies for the build. Include the generated file when copying a build manually. Next.js traces it as a server dependency. The Worker supplies all result fields, including coordinates.

## Data attribution

- The name index adapts the [SimpleMaps World Cities Database](https://simplemaps.com/data/world-cities) via [world-cities-json by Jet Set Expert](https://github.com/JetSetExpert/cities-json) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Saudi spellings in [saudi-names.json](scripts/saudi-names.json) are adapted from the Geo Cache Worker’s [GeoNames](https://www.geonames.org/) dictionary under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The alias list omits coordinates and adds province variants. Saudi region bounding boxes come from [geoBoundaries gbOpen](https://www.geoboundaries.org/), © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) and Wambacher under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
