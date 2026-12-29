import { usePolledJson } from "@ui/json-fetch";
import TitledCard from "@ui/TitledCard";
import { Link } from "react-router";

const categories = {
  grid: "Power grid",
  pv: "Inverter",
  battery: "Battery",
  aux: "Auxiliary meter",
  ext: "External meter",
  loadpoint: "Charger",
};

function category(device) {
  if (device.kind === "loadpoint") {
    if (device.chargerFeatureHeating) return "Heating";
    if (device.chargerFeatureSwitchDevice) return "Switchable device";
  }
  return categories[device.kind];
}

function status(device, watts, type) {
  if (device.kind === "grid" && watts) return watts < 0 ? "Export" : "Import";
  if (device.kind === "battery" && watts) return watts < 0 ? "Charging" : "Discharging";
  if (type === "Charger") {
    if (device.charging) return "Charging";
    if (device.connected === false) return "No vehicle connected";
    if (device.connected) return "Vehicle connected";
  }
}

function DeviceRow({ device }) {
  const type = category(device);
  const name = device.title || (!/^db:\d+$/.test(device.name) && device.name);
  const watts = device.chargePower ?? device.power;
  const detail = [
    status(device, watts, type),
    device.soc != null && `${device.soc}% charged`,
    device.mode,
  ].filter(Boolean).join(" · ");

  return (
    <li>
      <div className="doctor-item-info">
        <div className="doctor-item-title">
          {name || type}
          {name && name !== type && <span className="doctor-item-kind">{type}</span>}
        </div>
        {detail && <p className="doctor-item-detail">{detail}</p>}
      </div>
      {watts != null && <strong>
        {Math.abs(watts) >= 1000 ? `${Math.round(watts) / 1000} kW` : `${Math.round(watts)} W`}
      </strong>}
    </li>
  );
}

export default function Devices() {
  const { data, failing } = usePolledJson("/api/devices", {
    intervalMs: 5 * 60_000,
    hiddenIntervalMs: 0,
  });

  return (
    <TitledCard title="Devices" className="card-section">
      {failing && <p role="status">
        EVCC devices unavailable. {data?.devices?.length ? "Showing previous readings." : "Retrying…"}
      </p>}
      {!data && !failing && <p role="status">Loading devices…</p>}
      {data && !data.configured && (
        <p><Link to="/settings#evcc-url">Set up EVCC</Link> to see your devices.</p>
      )}
      {data?.devices?.length === 0 && <p>EVCC reported no devices.</p>}
      {data?.devices?.length > 0 && (
        <ul className="doctor-list installed-services">
          {data.devices.map((device, index) => <DeviceRow key={index} device={device} />)}
        </ul>
      )}
    </TitledCard>
  );
}
