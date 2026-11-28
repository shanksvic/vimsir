import { pathToFileURL } from "node:url";
import { startAgentServer } from "../shared/endpoint-server.mjs";

const DIRECTORY_HOSTS = [
  "facebook.com",
  "instagram.com",
  "linkedin.com",
  "yelp.com",
  "yellowpages.com",
  "tripadvisor.com",
  "foursquare.com",
  "mapquest.com",
  "google.com"
];

const REQUEST_TIMEOUT_MS = 45_000;

function extractDomain(rawUrl) {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

function classifyWebsite(url, markdown = "") {
  const domain = extractDomain(url);
  if (!domain) return { status: "missing", reasons: ["No valid website URL"] };

  const reasons = [];
  const isDirectory = DIRECTORY_HOSTS.some((d) => domain === d || domain.endsWith(`.${d}`));
  if (isDirectory) reasons.push(`Listed only on third-party directory (${domain})`);
  if (url.startsWith("http://")) reasons.push("No HTTPS (insecure http://)");
  if (markdown.trim().length < 250) reasons.push("Thin or minimal site content");

  const status = isDirectory ? "missing_own_site" : reasons.length > 0 ? "weak_website" : "ok";
  return { status, reasons };
}

function buildPitch({ businessName, websiteStatus, sells, targets, location }) {
  if (websiteStatus === "missing_own_site" || websiteStatus === "missing") {
    return `Hi ${businessName} team — noticed your ${targets} listing in ${location} relies on a directory page without a dedicated site. We build ${sells} to turn local searches directly into booked customers.`;
  }
  if (websiteStatus === "weak_website") {
    return `Hi ${businessName} team — took a look at your current site in ${location} and spotted quick mobile/conversion gaps. Our ${sells} helps ${targets} capture more inbound leads immediately.`;
  }
  return `Hi ${businessName} team — saw your ${targets} presence in ${location}. We help local teams scale with ${sells}.`;
}

/**
 * Normalize, score, and rank raw Firecrawl search results into the top 10 leads.
 * @param {Array<object>} rawResults
 * @param {{ sells: string, targets: string, location: string }} input
 */
export function analyzeLeadResults(rawResults, input) {
  const byKey = new Map();
  const locLower = input.location.toLowerCase();
  const targetToken = input.targets.toLowerCase().split(/\s+/)[0] || "";

  for (const item of rawResults || []) {
    const url = item.url || "";
    const title = (item.title || item.metadata?.title || extractDomain(url) || "Unnamed business").trim();
    const markdown = item.markdown || item.description || "";
    const domain = extractDomain(url);
    const dedupeKey = title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim() || domain;

    const existing = byKey.get(dedupeKey);
    if (existing) {
      existing.sources.add(url);
      continue;
    }

    const { status, reasons } = classifyWebsite(url, markdown);
    const haystack = `${title} ${markdown}`.toLowerCase();
    let score = 0.4;
    if (haystack.includes(locLower)) score += 0.25;
    if (targetToken && haystack.includes(targetToken)) score += 0.2;
    if (status !== "ok") score += 0.1;

    byKey.set(dedupeKey, {
      name: title.slice(0, 80),
      url,
      domain,
      website_status: status,
      flags: reasons,
      sources: new Set([url]),
      baseScore: score
    });
  }

  const leads = Array.from(byKey.values())
    .map((entry) => {
      const multiSourceBonus = Math.min(0.15, (entry.sources.size - 1) * 0.05);
      const confidence = Number(Math.min(0.99, entry.baseScore + multiSourceBonus).toFixed(2));
      return {
        name: entry.name,
        url: entry.url,
        website_status: entry.website_status,
        flags: entry.flags,
        sources_matched: entry.sources.size,
        confidence,
        pitch: buildPitch({
          businessName: entry.name,
          websiteStatus: entry.website_status,
          sells: input.sells,
          targets: input.targets,
          location: input.location
        })
      };
    })
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, 10);

  return {
    query: `${input.targets} in ${input.location}`,
    count: leads.length,
    leads
  };
}

/**
 * Create the Scout invocation handler using Firecrawl Search API.
 */
export function createScoutHandler({
  firecrawlApiKey = process.env.FIRECRAWL_API_KEY || "",
  fetchImpl = fetch
} = {}) {
  return async ({ input }) => {
    const sells = typeof input.sells === "string" ? input.sells.trim() : "";
    const targets = typeof input.targets === "string" ? input.targets.trim() : "";
    const location = typeof input.location === "string" ? input.location.trim() : "";

    if (!sells || !targets || !location) {
      throw Object.assign(new Error('Input requires non-empty strings: "sells", "targets", "location"'), {
        status: 400
      });
    }

    if (!firecrawlApiKey) {
      throw Object.assign(new Error("FIRECRAWL_API_KEY is not configured"), { status: 503 });
    }

    const res = await fetchImpl("https://api.firecrawl.dev/v1/search", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${firecrawlApiKey}`
      },
      body: JSON.stringify({
        query: `${targets} in ${location}`,
        limit: 10,
        scrapeOptions: { formats: ["markdown"] }
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw Object.assign(new Error(`Firecrawl search failed (${res.status}): ${detail.slice(0, 200)}`), {
        status: 502
      });
    }

    const data = await res.json();
    const rawResults = Array.isArray(data?.data) ? data.data : [];
    return analyzeLeadResults(rawResults, { sells, targets, location });
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.SCOUT_PORT || 4001);
  const secret = process.env.SCOUT_ENDPOINT_SECRET || "";
  startAgentServer({
    name: "scout",
    port,
    secret,
    handler: createScoutHandler()
  }).then(({ port: bound }) => {
    console.log(`Scout agent listening on http://127.0.0.1:${bound}/invoke`);
  });
}
