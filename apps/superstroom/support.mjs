import { isIPv4 } from "node:net";
import { setTimeout as sleep } from "node:timers/promises";

// Supervisor prefixes the slug with a hash of the app's repository URL.
export const HA_MCP_SLUGS = [
  "81f33d0f_ha_mcp",
  "81f33d0f_ha_mcp_dev",
  "local_ha_mcp",
];

const relay = "https://api.superstroom.com/v1/relay";
const maxAnswer = 4_000_000;

/** A failure whose message may leave the home. Others can hold the secret path. */
class SupportError extends Error {}

/** Accepts a line copied from the HA-MCP Configure screen, label included. */
export function parseHaMcpUrl(value) {
  const [address = ""] = String(value ?? "").trim().split(/\s+/);
  if (address.length > 2048 || !URL.canParse(address)) return null;
  const url = new URL(address);
  const secret = url.pathname.split("/").pop();
  if (!["http:", "https:"].includes(url.protocol) || secret.length < 8 ||
      url.username || url.password || url.search || url.hash) return null;
  return url.href;
}

async function haMcpAddress(supervisorUrl, token, savedUrl) {
  let installed = false;
  for (const slug of HA_MCP_SLUGS) {
    const response = await fetch(`${supervisorUrl}/addons/${slug}/info`, {
      headers: { Authorization: "Bearer " + token },
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    });
    const app = response.ok ? (await response.json()).data : undefined;
    if (!app?.version) continue;
    installed = true;
    if (app.state !== "started") continue;
    // HA-MCP writes its generated path back to its own options for this purpose.
    const path = app.options?.secret_path;
    if (!isIPv4(app.ip_address) || !/^\/(?!.*:\/\/)\S{7,}$/.test(path ?? "")) {
      throw new SupportError("HA-MCP is running but its address is unknown. Restart HA-MCP.");
    }
    // On the host network, so the ingress port is also the direct port.
    return `http://${app.ip_address}:${Number(app.ingress_port) || 9583}${path}`;
  }
  if (savedUrl) return savedUrl;
  throw new SupportError(installed
    ? "HA-MCP is stopped."
    : "HA-MCP is not installed as an app, and no HA-MCP address is saved in Settings.");
}

function messages(contentType, text) {
  if (!contentType.startsWith("text/event-stream")) return [JSON.parse(text)];
  return text.split(/\r?\n\r?\n/).flatMap((event) => {
    const data = event.split(/\r?\n/).filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5)).join("\n");
    return data.trim() ? [JSON.parse(data)] : [];
  });
}

async function request(address, method, params, timeout) {
  const response = await fetch(address, {
    method: "POST",
    headers: {
      Accept: "application/json, text/event-stream",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    redirect: "error",
    signal: AbortSignal.timeout(timeout),
  });
  if (!response.ok) throw new SupportError(`HA-MCP returned HTTP ${response.status}.`);
  const reply = messages(response.headers.get("content-type") ?? "", await response.text())
    .find((message) => message.id === 1);
  if (reply?.error) throw new SupportError(`HA-MCP: ${reply.error.message}`);
  if (!reply?.result) throw new SupportError("HA-MCP sent no result.");
  return reply.result;
}

export async function haMcpResponds(address, timeout) {
  try {
    await request(address, "ping", undefined, timeout);
    return true;
  } catch {
    return false;
  }
}

export async function askHaMcp({ method, params }, {
  supervisorUrl = process.env.SUPERVISOR_URL ?? "http://supervisor",
  token = process.env.SUPERVISOR_TOKEN,
  haMcpUrl,
} = {}) {
  if (method !== "tools/list" && method !== "tools/call") {
    throw new SupportError("This installation does not accept that request.");
  }
  const address = await haMcpAddress(supervisorUrl.replace(/\/+$/, ""), token, haMcpUrl);
  return request(address, method, params, 85_000);
}

/**
 * Lets Superstroom staff use HA-MCP while the owner allows it. The app only
 * makes outbound requests: it waits for a job and posts the outcome.
 */
export function remoteSupport({ credential, ask = askHaMcp, send = fetch }) {
  let current;
  let status = "Off";

  function post(path, signal, timeout, body) {
    return send(relay + path, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + credential(),
        ...(body && { "Content-Type": "application/json" }),
      },
      body,
      redirect: "error",
      signal: AbortSignal.any([signal, AbortSignal.timeout(timeout)]),
    });
  }

  async function handle(job, signal) {
    let answer;
    try {
      answer = JSON.stringify({ result: await ask(job) });
      if (Buffer.byteLength(answer) > maxAnswer) {
        throw new SupportError("The answer is larger than 4 MB. Ask for less.");
      }
    } catch (error) {
      answer = JSON.stringify({
        error: error instanceof SupportError ? error.message : "HA-MCP did not respond.",
      });
    }
    if (signal.aborted) return;
    try {
      await post("/" + encodeURIComponent(job.id), signal, 60_000, answer);
    } catch {
      // Console reports the missing answer to staff.
    }
  }

  async function run(signal) {
    let failures = 0;
    while (!signal.aborted) {
      let wait = 1000;
      try {
        if (!credential()) {
          status = "Waiting for a Superstroom Cloud link";
          wait = 5000;
        } else {
          const response = await post("", signal, 40_000);
          if (response.status !== 200 && response.status !== 204) {
            throw new Error("Unexpected status");
          }
          failures = 0;
          status = "On";
          if (response.status === 200) {
            const job = await response.json();
            if (signal.aborted) return;
            void handle(job, signal);
            wait = 0;
          }
        }
      } catch {
        if (signal.aborted) return;
        failures += 1;
        status = "Not connected. Retrying.";
        wait = Math.min(5000 * 2 ** (failures - 1), 300_000);
      }
      try {
        await sleep(wait, undefined, { signal, ref: false });
      } catch {
        return;
      }
    }
  }

  return {
    status: () => status,
    set(enabled) {
      if (enabled === Boolean(current)) return;
      current?.abort();
      current = enabled ? new AbortController() : undefined;
      status = enabled ? "On" : "Off";
      if (current) void run(current.signal);
    },
  };
}
