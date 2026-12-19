import { z } from "zod";
import { qualifyQuery } from "./search";

const latitude = z.number().min(-90).max(90);
const longitude = z.number().min(-180).max(180);
const name = z.string().trim().min(1);

// Only forward documented v1 fields. In particular, never proxy error bodies.
const geocode = z
  .object({
    input: z.object({ raw: name }),
    normalizedKey: name,
    canonical: z.object({
      countryIso2: name,
      countryName: name,
      displayName: name,
      admin1: name.optional(),
      city: name.optional(),
    }),
    granularity: z.enum(["city", "region", "country", "multi"]),
    confidence: z.number().min(0).max(1),
    flags: z.object({
      ambiguous: z.boolean().optional(),
      providerFallback: z.boolean().optional(),
      adminMismatch: z.boolean().optional(),
      multiArea: z.boolean().optional(),
    }),
    provider: name,
    cache: z.object({ hit: z.boolean() }),
    point: z.object({ lat: latitude, lon: longitude }).nullish(),
    bbox: z.tuple([longitude, latitude, longitude, latitude]).optional(),
  })
  .refine(
    ({ granularity, canonical }) =>
      (granularity !== "city" || canonical.city) && (granularity !== "region" || canonical.admin1)
  );

export type GeocacheResult = z.infer<typeof geocode>;

function failure(status: number, error: string, headers?: HeadersInit) {
  return Response.json({ error }, { status, headers });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const query = typeof body?.query === "string" ? body.query.trim() : "";
  if (!query || query.length > 512 || !/[^\s,،]/.test(query)) {
    return failure(400, "Enter a location of 1 to 512 characters.");
  }

  const text = qualifyQuery(query);
  if (!text) {
    return failure(422, "Several places share that name. Add the region and country.");
  }

  if (text.length > 512) return failure(400, "Shorten the location name.");

  const apiKey = process.env.GEOCACHE_API_KEY?.trim() || process.env.GEOCODE_API_KEY?.trim();
  if (!apiKey) return failure(500, "Location search is not configured.");

  try {
    const response = await fetch("https://api.geocache.dev/v1/geocode", {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(12000)]),
      headers: { "Content-Type": "application/json", "x-api-key": apiKey },
      body: JSON.stringify({ text }),
    });

    if (response.status === 429) {
      const retry = response.headers.get("Retry-After");
      const seconds =
        retry && /^\d+$/.test(retry)
          ? Number(retry)
          : Math.ceil((Date.parse(retry ?? "") - Date.now()) / 1000);
      return failure(
        429,
        "Search limit reached. Please try again later.",
        Number.isFinite(seconds) && seconds > 0 ? { "Retry-After": String(seconds) } : undefined
      );
    }
    if (response.status === 400) return failure(400, "Check the location format.");
    if (response.status === 401 || response.status === 403) {
      return failure(500, "Location search authorization failed.");
    }
    if (!response.ok) return failure(502, "Location service unavailable. Try again later.");

    const result = geocode.safeParse(await response.json().catch(() => null));
    if (!result.success) return failure(502, "Invalid location service response.");
    return Response.json(result.data);
  } catch {
    return failure(502, "Location service unavailable. Try again later.");
  }
}
