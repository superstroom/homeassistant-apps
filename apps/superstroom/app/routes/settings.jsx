import { ConfirmSubmit } from "@ui/ConfirmSubmit";
import { exportBackup, parseBackup } from "../backup.js";
import { chartCache } from "@ui/chartCache";
import { useEffect, useState } from "react";
import { data, useFetcher, useHref, useRevalidator } from "react-router";
import { SaveButton } from "@ui/SaveButton";
import { DoctorCard } from "../doctor-card.jsx";
import { previewContext } from "../preview.server.js";

export function loader({ request, context }) {
  return context.get(previewContext).load(request, "/settings");
}

export async function action({ request, context }) {
  if (request.method !== "POST") {
    return new Response(null, {
      status: 405,
      headers: { Allow: "GET, HEAD, POST" },
    });
  }
  const result = await context.get(previewContext).save(request);
  if (result.editor) {
    const { message, entityId, evccUrl, status } = result;
    return data(
      { message, value: evccUrl ?? entityId },
      { status: status === 303 ? 200 : status },
    );
  }
  return new Response(result.message, {
    status: result.status,
    headers: result.location ? { Location: result.location } : undefined,
  });
}

export async function clientAction({ serverAction }) {
  try {
    return await serverAction();
  } catch {
    return data(
      { message: "Could not save settings. Try again." },
      { status: 500 },
    );
  }
}

function animateFields(fields) {
  const form = fields.closest("form");
  const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
  let height = fields.getBoundingClientRect().height;
  let animation;
  const observer = new ResizeObserver(([entry]) => {
    const next = entry.contentRect.height;
    if (next === height) return;
    const from = animation?.playState === "running" ? parseFloat(getComputedStyle(form).height) : height;
    animation?.cancel();
    if (motion.matches) {
      animation = form.animate(
        [{ height: `${from}px`, overflow: "clip" }, { height: `${next}px`, overflow: "clip" }],
        { duration: 180, easing: "ease-out" },
      );
    }
    height = next;
  });
  observer.observe(fields);
  return () => {
    observer.disconnect();
    animation?.cancel();
  };
}

function SettingsForm({ as: Form = "form", card = true, children, ...props }) {
  return (
    <Form className={`${card ? "card " : ""}price-settings-form price-settings-editor`} method="post" {...props}>
      <div className="settings-fields" ref={animateFields}>
        {children}
      </div>
    </Form>
  );
}

function PriceSettings({ savedValue, formToken, evcc = false }) {
  const field = evcc ? "evcc-url" : "price-entity-id";
  const heading = evcc ? "evcc-settings-heading" : "price-settings-heading";
  const fetcher = useFetcher();
  const endpoint = useHref("/api/energy-forecast");
  useEffect(() => {
    if (fetcher.data?.value === undefined) return;
    chartCache(endpoint, "prices").clear();
    chartCache(endpoint, "energy").clear();
  }, [endpoint, fetcher.data]);
  const [value, setValue] = useState(savedValue);
  const [showStatus, setShowStatus] = useState(false);
  const saving = fetcher.state !== "idle";
  const status = showStatus && !saving && fetcher.data;
  const displayedValue = status?.value ?? value;
  const dirty = displayedValue.trim() !== savedValue;

  return (
    <section className="card-section" aria-labelledby={heading}>
      <div className="card-header">
        <h2 id={heading}>{evcc ? "EVCC" : "Energy prices"}</h2>
      </div>
      <SettingsForm as={fetcher.Form}
        onSubmit={(event) => {
          if (saving || !dirty) event.preventDefault();
          else setShowStatus(true);
        }}
      >
        <label htmlFor={field}>{evcc ? "EVCC URL" : "EPEX Predictor price sensor"}</label>
        <input
          id={field}
          name={evcc ? "evccUrl" : "entityId"}
          type={evcc ? "url" : "text"}
          value={displayedValue}
          onChange={(event) => {
            setValue(event.target.value);
            setShowStatus(false);
          }}
          placeholder={evcc ? "http://homeassistant.local:7070" : "sensor.epexpredictor_be_price_prediction"}
          maxLength={255}
          spellCheck={false}
          autoComplete="off"
          aria-describedby={`${field}-help`}
          readOnly={saving}
        />
        <p id={`${field}-help`} className="doctor-item-detail">
          {evcc
            ? "Superstroom uses this URL to fetch import and export tariffs, devices and their readings. Home Assistant must be able to reach it."
            : "Leave blank to discover the sensor automatically."}
        </p>
        <input type="hidden" name="token" value={formToken} />
        <input type="hidden" name="from" value={evcc ? "evcc" : "editor"} />
        <SaveButton saving={saving} hidden={!saving && !dirty} />
        <p className="doctor-item-detail" role="status">
          {status && (status.message ?? "Saved")}
        </p>
      </SettingsForm>
    </section>
  );
}

export default function Settings({ loaderData }) {
  return (
    <>
      <title>Settings · Superstroom</title>
      <h1 className="page-title">Settings</h1>
      <DoctorCard {...loaderData} report={loaderData.doctorReport} />
      <PriceSettings
        savedValue={loaderData.entityId}
        formToken={loaderData.formToken}
      />
      <PriceSettings evcc savedValue={loaderData.evccUrl} formToken={loaderData.formToken} />
      <CloudSettings {...loaderData} />
      <SettingsBackup settings={loaderData} />
    </>
  );
}
function SettingsBackup({ settings }) {
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState("");
  const endpoint = useHref("/settings");

  async function selectFile(event) {
    const input = event.target;
    const file = input.files[0];
    setPreview(null);
    setError("");
    if (!file) return;
    try {
      const parsed = file.size <= 4096 && parseBackup(await file.text());
      if (input.files[0] !== file) return;
      if (parsed) setPreview(parsed);
      else setError("Choose a valid Superstroom settings backup.");
    } catch {
      setError("Could not read the backup.");
    }
  }

  return (
    <section className="card-section" aria-labelledby="backup-heading">
      <div className="card-header">
        <h2 id="backup-heading">Settings backup</h2>
      </div>
      <SettingsForm action={endpoint}>
        <a download="superstroom-settings.json" href={useHref("/api/settings-backup.json")}>
          Export saved settings
        </a>
        <label htmlFor="backup-file">Import an Superstroom backup</label>
        <input id="backup-file" type="file" accept=".json,application/json" onChange={selectFile} />
        {error && <p role="alert">{error}</p>}
        {preview && (
          <>
            <input type="hidden" name="token" value={settings.formToken} />
            <input type="hidden" name="from" value="backup" />
            <input type="hidden" name="backup" value={exportBackup(preview)} />
            <ConfirmSubmit label="Restore settings">
              This replaces both saved settings with sensor <code>{preview.entityId || "Automatic"}</code>
              {" "}and evcc URL <code>{preview.evccUrl || "None"}</code>.
            </ConfirmSubmit>
          </>
        )}
      </SettingsForm>
    </section>
  );
}

function RemoteSupport({ support, doctorReport, formToken }) {
  const fetcher = useFetcher();
  const saving = fetcher.state !== "idle";
  const haMcp = doctorReport.checks.find((check) => check.id === "ha-mcp");
  return (
    <>
      <SettingsForm as={fetcher.Form} card={false} aria-labelledby="support-heading">
        <h3 id="support-heading">Remote support</h3>
        <p role="status">{support.status}</p>
        <p className="doctor-item-detail">
          While this is on, Superstroom staff can read and change Home Assistant
          through HA-MCP to configure it or fix a problem.
        </p>
        {haMcp && haMcp.status !== "ok" && (haMcp.kind !== "integration" || support.addressSaved) && (
          <p className="doctor-item-detail">
            Remote support needs{" "}
            <a href={haMcp.actionHref ?? haMcp.href} target="_blank" rel="noreferrer">HA-MCP</a>.
            {" "}Its status is: {haMcp.label.toLowerCase()}.
          </p>
        )}
        <input type="hidden" name="token" value={formToken} />
        <input type="hidden" name="from" value="support" />
        {!support.enabled && <input type="hidden" name="allow" value="yes" />}
        {support.enabled ? (
          <ConfirmSubmit label="Turn off remote support" disabled={saving}>
            Superstroom staff lose access immediately and can no longer help you remotely.
            You can turn it on again later.
          </ConfirmSubmit>
        ) : (
          <ConfirmSubmit label="Turn on remote support" disabled={saving}>
            Superstroom staff can see and control everything HA-MCP can reach, including
            devices, automations and settings, until you turn this off. They can use an AI
            assistant, whose provider then receives the data they request. Read the{" "}
            <a href="https://app.superstroom.com/cloud-documenten" target="_blank" rel="noreferrer">
              privacy notice
            </a>.
          </ConfirmSubmit>
        )}
        <p role="status">{fetcher.data?.message}</p>
      </SettingsForm>
      {(haMcp?.kind === "integration" || support.addressSaved) && (
        <HaMcpAddress saved={support.addressSaved} formToken={formToken} />
      )}
    </>
  );
}

function HaMcpAddress({ saved, formToken }) {
  const fetcher = useFetcher();
  const [value, setValue] = useState("");
  const [showStatus, setShowStatus] = useState(false);
  const saving = fetcher.state !== "idle";
  const status = showStatus && !saving && fetcher.data;
  useEffect(() => {
    if (["Saved", "Removed"].includes(fetcher.data?.message)) setValue("");
  }, [fetcher.data]);
  return (
    <SettingsForm as={fetcher.Form} card={false} onSubmit={() => setShowStatus(true)}>
      <label htmlFor="ha-mcp-url">HA-MCP address</label>
      <input
        id="ha-mcp-url"
        name="haMcpUrl"
        type="password"
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          setShowStatus(false);
        }}
        placeholder={saved ? "Address saved" : "http://192.168.1.10:9584/private_…"}
        maxLength={2048}
        spellCheck={false}
        autoComplete="off"
        aria-describedby="ha-mcp-url-help"
        readOnly={saving}
      />
      <p id="ha-mcp-url-help" className="doctor-item-detail">
        HA-MCP runs as an integration here, so remote support needs its address.
        {" "}<a href="https://my.home-assistant.io/redirect/integration/?domain=ha_mcp_tools" target="_blank" rel="noreferrer">
          Open HA-MCP
        </a>, select Configure on HA-MCP Server and copy the address marked
        “direct access”. Treat it like a password. It stays in this app and is
        not shown again.
      </p>
      <input type="hidden" name="token" value={formToken} />
      <input type="hidden" name="from" value="ha-mcp" />
      <SaveButton saving={saving} hidden={!saving && !value.trim()} />
      {saved && !value && (
        <button type="submit" name="remove" value="yes" disabled={saving}>Remove address</button>
      )}
      <p className="doctor-item-detail" role="status">{status && status.message}</p>
    </SettingsForm>
  );
}

function CloudSettings({ cloud, support, doctorReport, formToken }) {
  const fetcher = useFetcher();
  const { revalidate } = useRevalidator();
  const endpoint = useHref("/api/connection");
  const settings = useHref("/settings");
  const [current, setCurrent] = useState(cloud);
  const [watch, setWatch] = useState(cloud.pending);
  useEffect(() => setCurrent(cloud), [cloud]);
  useEffect(() => {
    if (!watch) return;
    const controller = new AbortController();
    const until = Date.now() + 620000;
    const timer = setInterval(async () => {
      if (Date.now() > until) return setWatch(false);
      try {
        const response = await fetch(endpoint, { signal: controller.signal });
        if (!response.ok) return;
        const next = await response.json();
        setCurrent(next);
        if (next.linked || (!next.pending && next.status !== "Not linked")) setWatch(false);
        if (next.linked) void revalidate();
      } catch {
        // Keep the last known state while ingress reconnects.
      }
    }, 2500);
    return () => {
      clearInterval(timer);
      controller.abort();
    };
  }, [watch, endpoint, revalidate]);
  const Form = current.linked ? fetcher.Form : "form";
  return (
    <section className="card-section" aria-labelledby="cloud-heading">
      <div className="card-header">
        <h2 id="cloud-heading">Superstroom Cloud</h2>
      </div>
      <div className="card settings-group">
        <SettingsForm as={Form} card={false}
          {...(current.linked ? {} : { action: settings, target: "_blank", rel: "noopener", onSubmit: () => setWatch(true) })}>
          <p role="status">{current.status}</p>
          <p className="doctor-item-detail">
            Linking shares Home Assistant and EVCC versions hourly with Superstroom Cloud.
            If EVCC is configured, household members also see device names, meter readings,
            battery levels and charging states every six hours.
            {!current.linked && " Linking also turns on remote support, which you can turn off here."}
            {" "}<a href="https://app.superstroom.com/" target="_blank" rel="noreferrer">Manage your household</a>
          </p>
          <input type="hidden" name="token" value={formToken} />
          <input type="hidden" name="from" value="cloud" />
          {current.linked && <input type="hidden" name="disconnect" value="yes" />}
          {current.linked ? (
            <ConfirmSubmit label="Disconnect locally" disabled={fetcher.state !== "idle"}>
              This stops sharing and removes the key from Home Assistant.
              To revoke access and delete shared data, unlink the household in the web app.
            </ConfirmSubmit>
          ) : (
            <button type="submit" disabled={current.pending || fetcher.state !== "idle"}>
              {current.pending ? "Waiting for approval…" : "Connect to Superstroom"}
            </button>
          )}
          <p role="status">{fetcher.data?.message}</p>
        </SettingsForm>
        {cloud.linked && (
          <RemoteSupport support={support} doctorReport={doctorReport} formToken={formToken} />
        )}
      </div>
    </section>
  );
}
