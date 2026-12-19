import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { cities } from "world-cities-json";
import { placeName } from "../src/lib/place-name.mjs";

// SimpleMaps via world-cities-json and the Worker's GeoNames aliases (see README).
// Keep only exact names and country hints. Never resolve coordinates here.
const places = new Map();
// Also reserve Worker country aliases that overlap a city in the dataset.
const countries = new Set(["holland", "palestine", "dprk"]);
const labels = new Map();
for (const { city, city_ascii, country, iso2 } of cities) {
  countries.add(placeName(country));
  // Commas would create additional tokens in the Worker parser.
  labels.set(iso2, /[,()]/.test(country) ? iso2 : country);
  for (const name of new Set([placeName(city), placeName(city_ascii)])) {
    // Even two cities in one country can require a region to disambiguate.
    places.set(name, places.has(name) ? null : iso2);
  }
}

const saudiNames = JSON.parse(readFileSync("scripts/saudi-names.json", "utf8"));
for (const aliases of saudiNames) {
  for (const alias of aliases) {
    const key = placeName(alias);
    if (!places.has(key)) places.set(key, "SA");
    else if (places.get(key) !== "SA") places.set(key, null);
  }
}

for (const name of countries) places.delete(name);
mkdirSync(".generated", { recursive: true });
writeFileSync(
  ".generated/places.json",
  JSON.stringify({ places: Object.fromEntries(places), labels: Object.fromEntries(labels) })
);
