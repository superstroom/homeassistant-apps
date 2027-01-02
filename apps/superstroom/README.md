# Superstroom

A Home Assistant preview with Home, Health, and Settings screens.
It does not run battery or PV controllers. For price-based PV control,
install Superstroom PV Curtailment from the same app store repository.

## Energy

When Home Assistant has EPEX Predictor configured, Home displays the
integration's EUR/kWh price series with solid lines for published slots and
dashed lines for predictions. The left axis shows solar forecast and recorded
household usage in kWh. The right axis shows prices in €/kWh. The lowest and highest available price for each day are labeled on the line. Earlier published prices can come from Recorder
when EPEX Predictor has rolled them out of its current price list. Usage, measured
solar, and the hatched solar forecast overlap in the same hourly bar so their
heights can be compared from zero. Hover, tap, or focus a price slot or bar to
see its readings nearby. The chart starts with today and tomorrow on wide screens and today on phones,
using Home Assistant's time zone. On phones, the side scales are hidden so the plot
can use the full card width. Use the **Previous day** and **Next day** arrows to move the
window one day at a time without refreshing Home. Gaps stay blank, including the hours
outside a partial forecast day.

Open **Health → Doctor** to review dependency checks and discover EPEX
Predictor sensors through Home Assistant's entity
registry, including sensors with renamed entity IDs. Select **Apply** beside
a discovered price sensor to save it. You can also enter its entity ID in
**Settings → Energy prices**. Clear the setting to return to automatic
discovery. If a saved entity ID changes, apply the newly discovered ID.

## EVCC

Under **Settings → EVCC**, enter the evcc URL reachable from Home
Assistant, such as `http://homeassistant.local:7070` for an installation
that exposes evcc on that address. The Energy chart's **Export** and **Import**
views read evcc's configured feed-in and grid tariffs in EUR/kWh. **Market**
uses the Home Assistant price integration. The browser remembers which view
you select. Slots missing from a source appear as gaps.

The **Devices** card below Energy reads the current EVCC devices locally. It
uses the same parser as Superstroom Cloud snapshots and works without linking
a cloud account.

## Moving settings

Open Settings → Settings backup and select **Export saved settings**. Keep the
JSON file private because it can contain a local evcc address. On the destination,
choose the file in Settings, check both values and select **Restore settings**.
Blank values restore automatic sensor discovery and disable evcc. Home Assistant
health checks determine setup completion. Browser preferences stay on the device.

## HA-MCP and remote support

**Health → Doctor** shows whether the optional
[HA-MCP](https://github.com/homeassistant-ai/ha-mcp) app or integration is installed.

The app is found automatically. HA-MCP shows the integration's address only to
administrators, so paste it once under **Settings → Superstroom Cloud**: open the
HA-MCP Server integration, select **Configure**, and copy the address marked
"direct access". It appears when HA-MCP allows access from the local network.
Save it again if HA-MCP gets a new secret. A running app takes precedence.
The address gives full access to HA-MCP. It stays in the app data directory,
is left out of settings backups and is removed when you disconnect from the
Cloud. Protect full system backups.

Remote support lets Superstroom staff work on Home Assistant through HA-MCP. It
turns on when the owner links the household and agrees to it on the linking
page. Households linked before that page mentioned it keep their own choice.
Turn it off or on under **Settings → Superstroom Cloud**. While it is on, the
app keeps an outbound HTTPS request open to `api.superstroom.com` and passes
tool calls to HA-MCP. No port is opened and the HA-MCP secret path stays in the
home. Turning it off stops access immediately. Disconnecting from the Cloud also
turns it off. The choice survives updates and is not part of a settings backup.

## Optional household link

Open **Settings → Superstroom Cloud → Connect to Superstroom**. Log in
using the new tab. Compare the reference with the one in Settings, then
approve your household within ten minutes. Only an owner can approve.
My Home Assistant opens the app again. If it asks for an instance URL,
you can also return to the original tab. The EMS checks for approval
independently. Refresh the household page to see the last heartbeat and
total received. Each household supports one installation.

On startup and hourly, the linked app sends available Home Assistant Core and
EVCC versions over HTTPS. Failed sends retry after five minutes.
Cloud approval includes a device snapshot every six hours using the EVCC
URL in Settings. For older links, the owner accepts the updated Cloud terms
on the household page. Until then, the app sends empty heartbeats only.
Household members can see device names, meter readings, battery charge and
loadpoint states. Vehicle details and Home Assistant entity IDs are excluded.
If the report exceeds 4096 bytes, only versions are sent. The device key stays in the app data
directory and is excluded from settings exports. Protect full system backups.

**Disconnect locally** stops sending and removes the local key. To revoke
the key and remove all stored telemetry, select **Ontkoppelen en hartslagen
wissen** in the household. Revoke the old key before pairing a replacement.
