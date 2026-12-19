import type { GeocacheResult } from "../app/api/geocache/route";

export function describeLocation(result: GeocacheResult) {
  const { canonical, granularity, point, flags } = result;
  const level = flags.multiArea ? "multi" : granularity;
  const label =
    !point && flags.ambiguous
      ? null
      : level === "city"
        ? canonical.displayName
        : level === "region"
          ? `${canonical.admin1}, ${canonical.countryName}`
          : canonical.countryName;

  const warnings = [];
  if (level === "multi") warnings.push("Multiple Areas. Only the country is shown.");
  if (flags.providerFallback && level === "region") {
    warnings.push("City not confirmed. Showing the region only.");
  }
  if (flags.adminMismatch) warnings.push("The region differs from your query.");
  if (flags.ambiguous && point)
    warnings.push("Possible match. Add a region and country to narrow the search.");
  if (!point) warnings.push("No coordinates found. Check the spelling and include the country.");

  return {
    label,
    level,
    warnings,
    zoom: level === "city" ? 10 : level === "region" ? 6 : 4,
    status: !point ? "NO COORDINATES" : warnings.length ? "CHECK MATCH" : "COMPLETE",
  };
}
