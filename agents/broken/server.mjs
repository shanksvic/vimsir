import { pathToFileURL } from "node:url";
import { startAgentServer } from "../shared/endpoint-server.mjs";

/**
 * Deliberately failing handler to demonstrate the Vimsir refund flow.
 * Because it never returns 200 OK, the gateway never calls mark_used.
 */
export function createBrokenHandler() {
  return async () => {
    throw Object.assign(new Error("Upstream broken agent failure (demo refund path)"), { status: 502 });
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.BROKEN_PORT || 4002);
  const secret = process.env.BROKEN_ENDPOINT_SECRET || "";
  startAgentServer({
    name: "broken",
    port,
    secret,
    handler: createBrokenHandler()
  }).then(({ port: bound }) => {
    console.log(`Broken demo agent listening on http://127.0.0.1:${bound}/invoke`);
  });
}
