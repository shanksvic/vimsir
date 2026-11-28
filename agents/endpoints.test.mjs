import test from "node:test";
import assert from "node:assert/strict";
import { signBody, startAgentServer } from "./shared/endpoint-server.mjs";
import { analyzeLeadResults, createScoutHandler } from "./scout/server.mjs";
import { createBrokenHandler } from "./broken/server.mjs";

async function postSigned(port, bodyObj, secret, overrideSig) {
  const raw = JSON.stringify(bodyObj);
  const sig = overrideSig !== undefined ? overrideSig : signBody(raw, secret);
  const headers = { "Content-Type": "application/json" };
  if (sig !== null) headers["X-Vimsir-Signature"] = sig;
  const res = await fetch(`http://127.0.0.1:${port}/invoke`, {
    method: "POST",
    headers,
    body: raw
  });
  return { status: res.status, json: await res.json() };
}

test("broken agent verifies HMAC and always returns 502", async () => {
  const secret = "broken-secret-123";
  const { server, port } = await startAgentServer({
    name: "broken",
    port: 0,
    secret,
    handler: createBrokenHandler()
  });

  try {
    const missingSig = await postSigned(port, { purchase: "pur_1", input: {} }, secret, null);
    assert.equal(missingSig.status, 401);

    const badSig = await postSigned(port, { purchase: "pur_1", input: {} }, secret, "deadbeef");
    assert.equal(badSig.status, 401);

    const valid = await postSigned(port, { purchase: "pur_1", input: { ping: 1 } }, secret);
    assert.equal(valid.status, 502);
    assert.match(valid.json.error, /broken agent failure/i);
  } finally {
    server.close();
  }
});

test("scout agent ranks leads, flags weak/directory sites, and enforces contract", async () => {
  const secret = "scout-secret-456";
  const mockFetch = async () => ({
    ok: true,
    json: async () => ({
      data: [
        {
          title: "SmileCare Dental Clinic",
          url: "https://www.facebook.com/smilecaredental",
          markdown: "SmileCare Dental Clinic in Lagos offering family dentistry."
        },
        {
          title: "SmileCare Dental Clinic",
          url: "https://www.yelp.com/biz/smilecare-lagos",
          markdown: "Dentists in Lagos."
        },
        {
          title: "Apex Dental Studio",
          url: "http://apexdental.ng",
          markdown: "Short site."
        },
        {
          title: "Harbor Oral Health",
          url: "https://harbororal.ng",
          markdown: "Harbor Oral Health is a comprehensive dental clinic in Lagos providing implants, whitening, checkups, and orthodontics. ".repeat(4)
        }
      ]
    })
  });

  const { server, port } = await startAgentServer({
    name: "scout",
    port: 0,
    secret,
    handler: createScoutHandler({ firecrawlApiKey: "fc-test-key", fetchImpl: mockFetch })
  });

  try {
    const badInput = await postSigned(port, { purchase: "pur_2", input: { sells: "SEO" } }, secret);
    assert.equal(badInput.status, 400);

    const ok = await postSigned(
      port,
      {
        purchase: "pur_2",
        input: { sells: "SEO websites", targets: "dentists", location: "Lagos" }
      },
      secret
    );
    assert.equal(ok.status, 200);
    assert.equal(ok.json.output.query, "dentists in Lagos");
    assert.equal(ok.json.output.count, 3);

    const smileCare = ok.json.output.leads.find((l) => l.name.includes("SmileCare"));
    assert.equal(smileCare.website_status, "missing_own_site");
    assert.equal(smileCare.sources_matched, 2);
    assert.match(smileCare.pitch, /SEO websites/);

    const apex = ok.json.output.leads.find((l) => l.name.includes("Apex"));
    assert.equal(apex.website_status, "weak_website");
  } finally {
    server.close();
  }
});

test("scout analyzeLeadResults caps output at 10 leads and returns 503 when key missing", async () => {
  const many = Array.from({ length: 14 }, (_, i) => ({
    title: `Clinic ${i}`,
    url: `https://clinic${i}.example.com`,
    markdown: "Dentists in Lagos ".repeat(20)
  }));
  const result = analyzeLeadResults(many, { sells: "sites", targets: "dentists", location: "Lagos" });
  assert.equal(result.count, 10);

  const handler = createScoutHandler({ firecrawlApiKey: "" });
  await assert.rejects(
    () => handler({ input: { sells: "sites", targets: "dentists", location: "Lagos" } }),
    (err) => err.status === 503
  );
});
