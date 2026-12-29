import { evccAddress, fetchEvccJson } from "../../../../libs/energy-prices/evcc.mjs";
import { snapshotDevices } from "../../telemetry.mjs";
import { previewContext } from "../preview.server.js";

export async function loader({ context }) {
  const { evccUrl } = await context.get(previewContext).snapshot();
  const address = evccAddress(evccUrl);
  const headers = { "Cache-Control": "no-store" };
  if (!address) return Response.json({ configured: false }, { headers });

  const result = await fetchEvccJson(address, "state", AbortSignal.timeout(3000));
  const devices = result.ok && snapshotDevices(result.value);
  if (!devices) return new Response(null, { status: 503, headers });
  return Response.json({ configured: true, devices }, { headers });
}
