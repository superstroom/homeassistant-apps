import { evccAddress, fetchEvccJson } from "../../libs/energy-prices/evcc.mjs";

const sixHours = 6 * 60 * 60 * 1000;

function version(value) {
  return typeof value === "string" && /^[\w.+-]{1,64}$/.test(value) ? value : undefined;
}

export function devices(state) {
  const result = [];
  function add(kind, source) {
    if (!source || typeof source !== "object" || Array.isArray(source)) return;
    const item = { kind };
    for (const field of ["name", "title", "mode"]) {
      if (typeof source[field] === "string") item[field] = source[field].slice(0, 96);
    }
    for (const field of ["power", "energy", "returnEnergy", "soc", "chargePower",
      "sessionEnergy", "offeredCurrent", "phasesActive"]) {
      if (Number.isFinite(source[field])) item[field] = source[field];
    }
    for (const field of ["connected", "charging", "enabled", "chargerFeatureHeating",
      "chargerFeatureSwitchDevice"]) {
      if (typeof source[field] === "boolean") item[field] = source[field];
    }
    result.push(item);
  }
  if (state.gridConfigured !== false) add("grid", state.grid);
  for (const kind of ["pv", "aux", "ext", "battery", "loadpoint"]) {
    const list = kind === "battery" ? state.battery?.devices :
      kind === "loadpoint" ? state.loadpoints : state[kind];
    if (Array.isArray(list)) for (const entry of list) add(kind, entry);
  }
  return result;
}

export function snapshotDevices(state) {
  if (version(state?.version) && state.startupCompleted !== false &&
      state.apiReady !== false && Array.isArray(state.loadpoints)) {
    return devices(state);
  }
}

async function coreVersion() {
  const token = process.env.SUPERVISOR_TOKEN;
  if (!token) return;
  const response = await fetch("http://supervisor/core/api/config", {
    headers: { Authorization: "Bearer " + token },
    redirect: "error",
    signal: AbortSignal.timeout(3000),
  });
  if (response.ok) return version((await response.json()).version);
}

export async function collect(settings, core = coreVersion, evcc = fetchEvccJson) {
  const { evccUrl, lastSnapshot = 0 } = await settings.snapshot();
  const address = evccAddress(evccUrl);
  const due = Date.now() - lastSnapshot >= sixHours;
  const [ha, result] = await Promise.allSettled([
    core(),
    address && evcc(address, due ? "state" : "state?jq=.version", AbortSignal.timeout(3000)),
  ]);
  const report = {};
  if (ha.status === "fulfilled" && version(ha.value)) report.haVersion = ha.value;
  if (result.status === "fulfilled" && result.value?.ok) {
    const state = result.value.value;
    const running = version(due ? state?.version : state);
    if (running) report.evccVersion = running;
    const snapshot = due && snapshotDevices(state);
    if (snapshot) {
      report.devices = snapshot;
      // Keep the heartbeat usable if the installation exceeds the App's body limit.
      if (Buffer.byteLength(JSON.stringify(report)) > 4096) delete report.devices;
    }
  }
  return report;
}
