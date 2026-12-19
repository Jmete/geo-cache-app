import { readFileSync } from "node:fs";
import { join } from "node:path";
import { placeName } from "../../../lib/place-name.mjs";

const {
  places,
  labels,
}: {
  places: Record<string, string | null>;
  labels: Record<string, string>;
} = JSON.parse(readFileSync(join(process.cwd(), ".generated/places.json"), "utf8"));

export function qualifyQuery(query: string): string | null {
  // The Worker takes a single token as a country. Preserve codes, country
  // names, unknown names and any explicit country/region supplied by the user.
  if (/[,،]/.test(query) || /^[a-z]{2,3}$/i.test(query)) return query;
  const key = placeName(query);
  if (!Object.hasOwn(places, key)) return query;
  const code = places[key];
  if (!code) return null;

  return `${query}, ${labels[code] ?? code}`;
}
