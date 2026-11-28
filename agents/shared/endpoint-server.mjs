import http from "node:http";
import crypto from "node:crypto";

const MAX_BODY_BYTES = 256 * 1024;

/**
 * Compute hex HMAC-SHA256 signature for a raw request body.
 * @param {Buffer|string} rawBody
 * @param {string} secret
 * @returns {string}
 */
export function signBody(rawBody, secret) {
  return crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
}

/**
 * Constant-time verification for the X-Vimsir-Signature header.
 * Accepts raw hex or "sha256=<hex>".
 * @param {Buffer} rawBody
 * @param {string|undefined} headerValue
 * @param {string} secret
 * @returns {boolean}
 */
export function verifyHmacSignature(rawBody, headerValue, secret) {
  if (!secret) return true;
  if (!headerValue || typeof headerValue !== "string") return false;
  const normalized = headerValue.startsWith("sha256=")
    ? headerValue.slice("sha256=".length).trim()
    : headerValue.trim();

  const expected = signBody(rawBody, secret);
  const a = Buffer.from(normalized, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body)
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(Object.assign(new Error("Payload too large"), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

/**
 * Create an HTTP request listener implementing the Vimsir Endpoint Contract.
 */
export function createAgentHandler({ name, secret = "", handler }) {
  return async (req, res) => {
    const urlPath = (req.url || "/").split("?")[0];

    if (req.method === "GET" && urlPath === "/health") {
      return sendJson(res, 200, { ok: true, agent: name });
    }

    if (req.method !== "POST" || (urlPath !== "/" && urlPath !== "/invoke")) {
      return sendJson(res, 404, { error: "Not found. Use POST /invoke." });
    }

    let rawBody;
    try {
      rawBody = await readBody(req);
    } catch (err) {
      return sendJson(res, err.status || 400, { error: err.message });
    }

    const sigHeader = req.headers["x-vimsir-signature"];
    if (!verifyHmacSignature(rawBody, Array.isArray(sigHeader) ? sigHeader[0] : sigHeader, secret)) {
      return sendJson(res, 401, { error: "Invalid X-Vimsir-Signature" });
    }

    let payload;
    try {
      payload = JSON.parse(rawBody.toString("utf8"));
    } catch {
      return sendJson(res, 400, { error: "Request body must be valid JSON" });
    }

    if (!payload || typeof payload.purchase !== "string" || typeof payload.input !== "object" || payload.input === null) {
      return sendJson(res, 400, { error: "Expected JSON { purchase: string, input: object }" });
    }

    try {
      const output = await handler({ purchase: payload.purchase, input: payload.input });
      return sendJson(res, 200, { output });
    } catch (err) {
      const status = Number.isInteger(err.status) ? err.status : 500;
      return sendJson(res, status, { error: err.message || "Agent execution failed" });
    }
  };
}

/**
 * Start a Vimsir agent HTTP server.
 */
export function startAgentServer({ name, port, host = "127.0.0.1", secret = "", handler }) {
  const server = http.createServer(createAgentHandler({ name, secret, handler }));
  return new Promise((resolve) => {
    server.listen(port, host, () => {
      const addr = server.address();
      resolve({ server, port: typeof addr === "object" && addr ? addr.port : port });
    });
  });
}
