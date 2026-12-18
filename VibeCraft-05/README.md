# VibeCraft 05 (development preview)

Independent world editor and visual engine, based on V04. No Omega data built in. V04 remains intact.

## Run locally (Mac or Linux)
```sh
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python launch.py
```
Open http://127.0.0.1:8765. The server binds only to loopback. The private write-token path is printed at startup. Keep it private. For a remote server, run a collector on that host and transfer authorized inventory JSON (or supply an HTTPS JSON endpoint with CORS). No remote deployment or actual agent execution is performed by VibeCraft.

## Human editor
The initial world is empty. Data source: local inventory, JSON file, authorized HTTPS URL, empty world or shared API world. Demo is a separate fictional infrastructure example. Edit world: create/edit/delete nodes and cables, positions, shapes, colors, description, images, attributes, station roster and export JSON. The existing day/night, 3D orbit, inspector, inventory, flow controls and progress/maturity labels remain. Station clicks arm a simulated copy; click a target building to dispatch. This does **not** run an actual agent. The UI edits a browser-session draft and explicitly publishes it with the API token; reload the shared API world to see external agent changes.

## Agent API
- GET /api/catalog — supported element templates, color rules, flow rules.
- GET /api/schema — world JSON contract.
- GET /api/inventory — observed machine inventory. Null means unavailable, not zero.
- GET /api/world — shared document, with ETag.
- PUT /api/world — replace the validated document atomically, with Authorization: Bearer TOKEN and If-Match: ETAG from the GET. 409 means reload before retry. This is a layout-write API only, never a host-control API.

Agent workflow: obtain the catalog, schema, actual inventory, architecture documentation, and user's design request; produce a world JSON with unique IDs, coordinates, typed shapes, and connections supported by the architecture. Use source/evidence fields for measured facts. Do not infer cables from mere coexistence. Send entire document with ETag. Example:
```sh
curl -sD headers http://127.0.0.1:8765/api/world -o current.json
# Edit current.json or generate a new world JSON.
ETAG=$(awk 'tolower($1)=="etag:" {print $2}' headers | tr -d '\r')
TOKEN=$(cat ~/.vibecraft-v05/write-token)
curl -X PUT -H "Authorization: Bearer $TOKEN" -H "If-Match: $ETAG" -H 'Content-Type: application/json' --data-binary @current.json http://127.0.0.1:8765/api/world
```

The public schema permits brand color independently from service maturity and agent protocol. Progress and M0–M5 are independently assessed, not inferred from CPU or RAM. Model snapshots are not continuous telemetry; refresh/import inventory explicitly. Data-source endpoints require appropriate access and CORS; no credentials are obtained or sent automatically to arbitrary remote hosts.

Development preview: full visual browser acceptance and remote source integration still needed. No production deployment.
