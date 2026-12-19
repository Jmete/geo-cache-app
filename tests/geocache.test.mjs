import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url);
const { POST } = load("../src/app/api/geocache/route.ts");
const { describeLocation } = load("../src/lib/location.ts");

const city = {
  input: { raw: "Riyadh, Saudi Arabia" },
  normalizedKey: "SA||riyadh|",
  canonical: {
    countryIso2: "SA",
    countryName: "Saudi Arabia",
    admin1: "Riyadh Region",
    city: "Riyadh",
    displayName: "Riyadh, Riyadh Region, Saudi Arabia",
  },
  granularity: "city",
  point: { lat: 24.68773, lon: 46.72185 },
  confidence: 1,
  flags: {},
  provider: "geonames-local",
  cache: { hit: false },
};

const request = (body) =>
  POST(
    new Request("http://localhost/api/geocache", {
      method: "POST",
      body,
    })
  );
const search = (query) => request(JSON.stringify({ query }));

const env = process.env;
beforeEach(() => {
  process.env = { ...env, GEOCACHE_API_KEY: "test-only", GEOCODE_API_KEY: "" };
});
afterEach(() => {
  process.env = env;
});

test("Riyadh sends one qualified server-side v1 request and returns the real city fields", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json(city));
  const response = await search("  Riyadh ");
  assert.equal(response.status, 200);
  assert.equal(fetch.mock.callCount(), 1);
  const [url, options] = fetch.mock.calls[0].arguments;
  assert.equal(url, "https://api.geocache.dev/v1/geocode");
  assert.equal(options.method, "POST");
  assert.equal(options.redirect, "error");
  assert.equal(options.headers["x-api-key"], "test-only");
  assert.equal(options.headers["Content-Type"], "application/json");
  assert.deepEqual(JSON.parse(options.body), { text: city.input.raw });
  const result = await response.json();
  assert.deepEqual(result, city);
  assert.equal(describeLocation(result).label, city.canonical.displayName);
});

test("qualifies other cities, aliases and explicit region names, preserving countries and qualified input", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json(city));
  const queries = [
    ["rIyAdH", "rIyAdH, Saudi Arabia"],
    ["الرياض", "الرياض, Saudi Arabia"],
    ["Jeddah", "Jeddah, Saudi Arabia"],
    ["Dammam", "Dammam, Saudi Arabia"],
    ["Riyadh Region", "Riyadh Region, Saudi Arabia"],
    ["منطقة الرياض", "منطقة الرياض, Saudi Arabia"],
    ["Tokyo", "Tokyo, Japan"],
    ["Dubai", "Dubai, United Arab Emirates"],
    ["New York", "New York, United States"],
  ];
  for (const query of [
    "Saudi Arabia",
    "KSA",
    "SA",
    "USA",
    "Canada",
    "Georgia",
    "Jordan",
    "Singapore",
    "Palestine",
    "Holland",
    "Unknown Place",
    "Riyadh, Sudan",
    "Paris, France",
    "جدة، منطقة مكة المكرمة، السعودية",
    "Multiple Areas, SA",
  ]) {
    queries.push([query, query]);
  }
  for (const [query] of queries) await search(query);
  assert.deepEqual(
    fetch.mock.calls.map(({ arguments: [, options] }) => JSON.parse(options.body).text),
    queries.map(([, expected]) => expected)
  );
});

test("ambiguous names need clarification and invalid requests never reach the Worker", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json(city));
  for (const name of ["Springfield", "Paris", "London", "Medina"]) {
    const response = await search(name);
    assert.equal(response.status, 422);
    assert.match((await response.json()).error, /region and country/);
  }
  for (const query of ["", "  ", ", ،", "a".repeat(513), 3, null]) {
    assert.equal((await search(query)).status, 400);
  }
  assert.equal((await request("{")).status, 400);
  assert.equal((await request("null")).status, 400);
  assert.equal(fetch.mock.callCount(), 0);
});

test("missing credentials fail closed and the documented Worker key is supported", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json(city));
  delete process.env.GEOCACHE_API_KEY;
  assert.equal((await search("Riyadh")).status, 500);
  assert.equal(fetch.mock.callCount(), 0);
  process.env.GEOCODE_API_KEY = "test-fallback";
  assert.equal((await search("Riyadh")).status, 200);
  assert.equal(fetch.mock.calls[0].arguments[1].headers["x-api-key"], "test-fallback");
});

test("unresolved HTTP 200 is not shown as a successful match", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      ...city,
      granularity: "country",
      confidence: 0.1,
      flags: { ambiguous: true },
      canonical: { countryIso2: "__", countryName: "Unknown", displayName: "Unknown" },
      point: undefined,
    })
  );
  const response = await search("Unknown");
  const result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(result.point, undefined);
  assert.equal(describeLocation(result).status, "NO COORDINATES");
  assert.equal(describeLocation(result).label, null);
  assert.match(describeLocation(result).warnings.join(), /include the country/);
});

test("a region fallback, country, multiple areas and ambiguous points have distinct labels and warnings", () => {
  const region = describeLocation({
    ...city,
    granularity: "region",
    flags: { providerFallback: true },
  });
  assert.equal(region.label, "Riyadh Region, Saudi Arabia");
  assert.match(region.warnings.join(), /region only/);
  assert.ok(region.zoom < describeLocation(city).zoom);
  const country = describeLocation({ ...city, granularity: "country" });
  assert.equal(country.label, "Saudi Arabia");
  const multiple = describeLocation({ ...city, granularity: "multi" });
  assert.equal(multiple.label, country.label);
  assert.match(multiple.warnings.join(), /Multiple Areas/);
  const uncertain = describeLocation({ ...city, flags: { ambiguous: true } });
  assert.equal(uncertain.status, "CHECK MATCH");
});

test("invalid payloads and out-of-range coordinates fail safely", async (t) => {
  let payload;
  t.mock.method(globalThis, "fetch", async () => Response.json(payload));
  for (payload of [
    {},
    [city],
    { error: "test-only" },
    { ...city, point: { lat: 91, lon: 46 } },
    { ...city, point: { lat: 0, lon: -181 } },
    { ...city, granularity: "other" },
  ]) {
    const response = await search("Riyadh");
    assert.equal(response.status, 502);
    assert.doesNotMatch(await response.text(), /test-only/);
  }
});

test("upstream failures are redacted, preserve Retry-After and never trigger retries", async (t) => {
  let status;
  const fetch = t.mock.method(globalThis, "fetch", async () => {
    if (!status) throw new Error("test-only");
    return new Response("test-only", { status, headers: { "Retry-After": "60" } });
  });
  for (status of [400, 401, 403, 429, 502, 200, 0]) {
    const response = await search("Riyadh");
    assert.equal(
      response.status,
      [401, 403].includes(status) ? 500 : [400, 429].includes(status) ? status : 502
    );
    if (status === 429) assert.equal(response.headers.get("Retry-After"), "60");
    assert.doesNotMatch(await response.text(), /test-only/);
  }
  assert.equal(fetch.mock.callCount(), 7);
});
