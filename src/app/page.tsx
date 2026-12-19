"use client";

import { useRef, useState, type FormEvent } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { GeocacheResult } from "./api/geocache/route";
import { describeLocation } from "@/lib/location";
import { Input } from "@/components/ui/input";
import { ModeToggle } from "@/components/mode-toggle";
import { Map, MapMarker, MarkerContent, MarkerLabel } from "@/components/ui/map";
import { cn } from "@/lib/utils";

export default function Home() {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<GeocacheResult | null>(null);
  const [submitted, setSubmitted] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pending = useRef<AbortController | null>(null);
  const retryAt = useRef(0);
  const location = result && describeLocation(result);
  const point = result?.point;
  const showSplitView = Boolean(loading || error || result);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (pending.current) return;
    const trimmedQuery = query.trim();
    setResult(null);
    if (!trimmedQuery) {
      setError("Please enter a location");
      return;
    }

    if (Date.now() < retryAt.current) {
      setError("Search limit reached. Please try again later.");
      return;
    }
    const controller = new AbortController();
    pending.current = controller;
    setSubmitted(trimmedQuery);
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/geocache", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ query: trimmedQuery }),
      });

      const data = await response.json();
      if (controller.signal.aborted) return;
      const retry = response.headers.get("Retry-After");
      if (response.status === 429 && retry) {
        retryAt.current = Date.now() + Number(retry) * 1000;
      }

      if (!response.ok) {
        setError(
          typeof data?.error === "string" ? data.error : "Search unavailable. Try again later."
        );
        return;
      }

      setResult(data);
    } catch {
      if (!controller.signal.aborted) setError("Network error. Please try again.");
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setLoading(false);
      }
    }
  };

  const getStatusText = () => {
    if (loading) return "SEARCHING...";
    if (error) return "ERROR";
    if (location) return location.status;
    return "NOMINAL";
  };

  const handleResetView = () => {
    pending.current?.abort();
    pending.current = null;
    setLoading(false);
    setError(null);
    setResult(null);
  };

  return (
    <div className="relative min-h-screen bg-amber-50 dark:bg-black">
      <div className="absolute right-4 top-4 z-20">
        <ModeToggle />
      </div>

      {/* CRT scanline overlay - dark mode only */}
      <div className="pointer-events-none fixed inset-0 z-10 hidden bg-[repeating-linear-gradient(0deg,rgba(0,0,0,0.15)_0px,rgba(0,0,0,0.15)_1px,transparent_1px,transparent_2px)] dark:block" />

      {/* CRT vignette effect - dark mode only */}
      <div className="pointer-events-none fixed inset-0 z-10 hidden bg-[radial-gradient(ellipse_at_center,transparent_0%,rgba(0,0,0,0.4)_100%)] dark:block" />

      {/* Paper texture overlay - light mode only */}
      <div className="pointer-events-none fixed inset-0 z-10 bg-[radial-gradient(ellipse_at_center,transparent_0%,rgba(120,100,80,0.1)_100%)] dark:hidden" />

      <div
        className={cn(
          "relative z-0 flex flex-col px-4 transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]",
          showSplitView
            ? "min-h-dvh md:h-dvh md:overflow-hidden justify-start pt-6 pb-[52px] md:pt-8 md:pb-[56px]"
            : "min-h-screen items-center justify-center py-12"
        )}
      >
        <div
          className={cn(
            "w-full transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]",
            showSplitView ? "flex-1 min-h-0 max-w-none" : "max-w-2xl"
          )}
        >
          <div
            className={cn(
              "gap-6 transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]",
              showSplitView
                ? "grid h-full min-h-0 grid-cols-1 grid-rows-[auto_auto_45dvh] items-stretch md:grid-cols-[minmax(320px,440px)_1fr] md:grid-rows-[auto_minmax(0,1fr)] md:gap-8"
                : "flex flex-col items-center"
            )}
          >
            <div
              className={cn(
                "transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]",
                showSplitView
                  ? "row-start-1 text-left md:col-start-1 md:row-start-1"
                  : "mx-auto w-full max-w-2xl text-center md:min-w-[40rem]"
              )}
            >
              <h1
                className={cn(
                  "font-bold tracking-[0.2em] text-green-800 drop-shadow-[0_0_1px_rgba(0,0,0,0.3)] dark:text-green-500 dark:drop-shadow-[0_0_10px_rgba(34,197,94,0.5)]",
                  showSplitView ? "text-2xl md:text-3xl" : "text-4xl md:text-5xl"
                )}
              >
                <button
                  type="button"
                  onClick={handleResetView}
                  className="inline-flex items-center text-left transition-opacity hover:cursor-pointer hover:opacity-80 focus-visible:opacity-90 focus-visible:outline-none"
                >
                  GEOCACHE
                </button>
              </h1>
              {!showSplitView && (
                <p className="mt-2 text-[10px] tracking-[0.28em] text-green-700 dark:text-green-600">
                  CACHED GEOCODING API FOR AI AGENTS
                </p>
              )}
            </div>

            <div
              className={cn(
                "flex w-full flex-col gap-6 transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]",
                showSplitView
                  ? "row-start-2 h-full min-h-0 overflow-hidden md:overflow-y-auto md:col-start-1 md:row-start-2 md:mx-0 md:translate-x-0 md:items-start"
                  : "mx-auto max-w-2xl items-center text-center md:min-w-[40rem]"
              )}
            >
              <div
                className={cn(
                  "border border-green-800/30 bg-amber-100/50 p-6 dark:border-green-900 dark:bg-black/50",
                  showSplitView ? "w-full" : "mx-auto w-[94%]"
                )}
              >
                <div className="mb-4 border-b border-green-800/30 pb-2 dark:border-green-900">
                  <span className="text-xs tracking-widest text-green-700 dark:text-green-700">
                    &gt; LOCATION QUERY
                  </span>
                  <p className="mt-2 text-[10px] tracking-wider text-green-700 dark:text-green-500">
                    CITY OR COUNTRY · ADD REGION AND COUNTRY FOR PRECISION
                  </p>
                </div>
                <form onSubmit={handleSubmit} className="flex gap-2">
                  <Input
                    type="text"
                    aria-label="Location"
                    placeholder="E.G. RIYADH"
                    maxLength={512}
                    enterKeyHint="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    disabled={loading}
                    className="h-12 rounded-none border border-green-800/50 bg-amber-50 px-4 font-mono text-base uppercase tracking-wider text-green-800 placeholder:text-green-800/40 caret-green-700 transition-all focus:border-green-700 focus:shadow-[0_0_10px_rgba(0,0,0,0.1)] dark:border-green-700 dark:bg-black dark:text-green-500 dark:placeholder:text-green-700 dark:caret-green-500 dark:focus:border-green-500 dark:focus:shadow-[0_0_10px_rgba(34,197,94,0.3),inset_0_0_20px_rgba(34,197,94,0.05)]"
                  />
                  <Button
                    type="submit"
                    size="icon"
                    disabled={loading}
                    aria-label="Search"
                    className="size-12 rounded-none bg-green-800 text-amber-50 hover:bg-green-700 dark:bg-green-500 dark:text-black dark:hover:bg-green-400"
                  >
                    <Search />
                  </Button>
                </form>
                <div className="mt-4 flex justify-between text-xs tracking-widest text-green-700/70 dark:text-green-500">
                  <span role="status">STATUS: {getStatusText()}</span>
                  <span className={loading ? "animate-pulse" : ""}>●</span>
                </div>
              </div>

              {showSplitView && (
                <div className="flex w-full min-h-40 max-h-[50dvh] md:max-h-none md:flex-1 flex-col overflow-hidden border border-green-800/30 bg-amber-100/50 p-6 dark:border-green-900 dark:bg-black/50">
                  <div className="mb-4 border-b border-green-800/30 pb-2 dark:border-green-900">
                    <span className="text-xs tracking-widest text-green-700 dark:text-green-700">
                      &gt; OUTPUT
                    </span>
                  </div>

                  <div className="geocache-scroll flex-1 min-h-0 overflow-y-auto pr-2">
                    {loading && (
                      <div className="flex items-center justify-center py-8">
                        <div className="text-sm tracking-widest text-green-700 animate-pulse dark:text-green-500">
                          PROCESSING REQUEST...
                        </div>
                      </div>
                    )}

                    {error && (
                      <div role="alert" className="py-4">
                        <div className="text-sm tracking-wider text-red-700 dark:text-red-500">
                          ERROR: {error.toUpperCase()}
                        </div>
                      </div>
                    )}

                    {result && location && (
                      <div className="space-y-3 text-sm text-green-800 dark:text-green-500">
                        <p className="break-words font-bold">
                          {location.label
                            ? `${location.level.toUpperCase()} · ${location.label}`
                            : "NO MATCH"}
                        </p>
                        {submitted !== result.input.raw && (
                          <p className="text-xs break-words">COUNTRY ADDED · {result.input.raw}</p>
                        )}
                        {location.warnings.map((warning) => (
                          <p key={warning} className="text-amber-800 dark:text-amber-400">
                            {warning}
                          </p>
                        ))}
                        <pre className="overflow-x-auto text-xs leading-relaxed">
                          {JSON.stringify(result, null, 2)}
                        </pre>
                        <p className="text-xs">
                          <a className="underline" href="https://www.geonames.org/">
                            GeoNames
                          </a>
                          {" · "}
                          <a className="underline" href="https://simplemaps.com/data/world-cities">
                            SimpleMaps
                          </a>
                          {" · "}
                          <a
                            className="underline"
                            href="https://creativecommons.org/licenses/by/4.0/"
                          >
                            CC BY 4.0
                          </a>
                          {result.provider === "geonames-local" && result.bbox && (
                            <>
                              {" "}
                              ·{" "}
                              <a className="underline" href="https://www.geoboundaries.org/">
                                geoBoundaries
                              </a>
                              {" · "}
                              <a
                                className="underline"
                                href="https://www.openstreetmap.org/copyright"
                              >
                                © OpenStreetMap contributors, Wambacher (ODbL)
                              </a>
                            </>
                          )}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div
              className={cn(
                "relative w-full transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]",
                showSplitView
                  ? "row-start-3 h-full min-h-0 translate-x-0 opacity-100 md:col-start-2 md:row-start-2 md:self-stretch"
                  : "pointer-events-none h-0 translate-x-6 opacity-0"
              )}
            >
              <div className="flex h-full w-full flex-col border border-green-800/30 bg-amber-100/50 dark:border-green-900 dark:bg-black/50">
                <div className="flex items-center justify-between border-b border-green-800/30 px-4 py-3 dark:border-green-900">
                  <span className="text-xs tracking-widest text-green-700 dark:text-green-700">
                    &gt; MAP VIEW
                  </span>
                  <span className="text-[10px] tracking-widest text-green-700/60 dark:text-green-500">
                    {point && location
                      ? location.level.toUpperCase()
                      : loading
                        ? "LOCATING"
                        : result
                          ? "NO COORDINATES"
                          : "STANDBY"}
                  </span>
                </div>
                <div className="relative flex-1 overflow-hidden">
                  {point && location ? (
                    <Map center={[point.lon, point.lat]} zoom={location.zoom}>
                      <MapMarker longitude={point.lon} latitude={point.lat}>
                        <MarkerContent className="drop-shadow-[0_0_12px_rgba(34,197,94,0.45)]">
                          <div className="h-4 w-4 rounded-full border border-green-200/60 bg-green-500 dark:bg-green-400" />
                          <MarkerLabel className="max-w-60 truncate bg-amber-50 px-2 py-1 text-green-800 dark:bg-black dark:text-green-400">
                            {location.label}
                          </MarkerLabel>
                        </MarkerContent>
                      </MapMarker>
                    </Map>
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-xs tracking-widest text-green-700 dark:text-green-600">
                      {loading
                        ? "ACQUIRING COORDINATES..."
                        : result
                          ? "NO COORDINATES RETURNED"
                          : "AWAITING COORDINATES"}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <footer className="pointer-events-auto fixed bottom-4 left-4 right-4 z-20">
        <div className="mx-auto flex max-w-[92vw] flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 py-2 text-[11px] text-green-800/90 dark:text-green-500/90">
          <a
            href="https://jamesmete.com"
            target="_blank"
            rel="noreferrer"
            className="transition-colors hover:text-green-900 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-green-600/70 dark:hover:text-green-300"
          >
            Made by James Mete
          </a>
          <span className="text-green-700/50 dark:text-green-500/60">|</span>
          <a
            href="https://github.com/Jmete/geo-cache"
            target="_blank"
            rel="noreferrer"
            className="transition-colors hover:text-green-900 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-green-600/70 dark:hover:text-green-300"
          >
            API Reference
          </a>
        </div>
      </footer>
    </div>
  );
}
