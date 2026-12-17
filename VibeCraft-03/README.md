# VibeCraft V0.3.2

Copy web/ unchanged to a static HTTP server with JavaScript MIME support. For Linux or macOS with Python 3, run this from VibeCraft-03.

    python3 -m http.server 3000 --bind 127.0.0.1 --directory web

Open http://127.0.0.1:3000/ with WebGL2 and import maps. The simulation is at http://127.0.0.1:3000/#demo. No package installation, build step, external font or CDN is required. launch.py and examples/world.json belong to the older optional inventory prototype. The static viewer uses web/world.json.

Use the left groups for registry and flows. Right-drag rotates, left-drag pans, wheel zooms. Touch supports one-finger pan and two-finger rotation/zoom. Search with Ctrl/Cmd+K. Select an object for details and placement. Use Settings for JSON import/export, reset, undo and camera views. Views and placement are tab-local. Export for persistence. The theme is browser-local. Reset after importing to return to the served file. The guided simulation changes session states locally and never issues commands. Interactive session chat is temporary and separate from the exported definition.

See [AGENTS.md](../AGENTS.md) for the field guide and [world.schema.json](web/world.schema.json) for the contract. Try [the lab](examples/lab.json), [Omega](web/world.json) and [the tour](web/demo.json). Live polling is enabled only for Live worlds under /rnd/. Only matching service states and CPU/RAM are mapped. Samples older than 60 seconds are discarded. The static inventory does not refresh itself. Never upload it to Pages.

## Tests

Run node tests/world.mjs with Node 22.18+ and python3 tests/browser.py with Python Playwright, Chromium at /usr/bin/chromium and the loopback server running. Run python3 tests/stage.py only on an isolated test machine with ports 18304 and 18318 free. It uses a disposable verifier. Test dependencies are not runtime dependencies.

## Private staging and rollback

Use [deploy](deploy) only with an existing R&D verifier. Back up the active proxy file, R&D service definition and application code to a mode-0700 location. Verify previous routes and compare on-disk and loaded proxy configuration before applying a change. Avoid copying secrets. Prepare a new private directory at ~/vc032-stage, copy web/ and deploy/stage.py, then install a validated, mode-0600 inventory as its web/world.json. Keep the working deployment intact. Install deploy/vibecraft-032.service under ~/.config/systemd/user and enable it with systemctl --user enable --now vibecraft-032 after daemon-reload. It listens on loopback and checks the incoming cookie against /rnd/api/status at port 18304 on every request. Keep the CSP hash synchronized with the inline import map.

Add deploy/location.conf inside the existing server block. Validate with nginx -t using the actual configuration path and gracefully reload only that proxy. Check that /rnd/vibecraft-032/ and its world.json return 401 when signed out. Sign in at /rnd/ in the same browser and reopen the preview. Confirm the existing session on Safari with Autofill, reload, logout and retest. A cross-site entry may omit Strict cookies. Use the same-origin reopen link. Do not relax SameSite, CSRF, Secure, HttpOnly or Origin checks. No private files are served from the public snapshot.

To roll back, remove only the added location or restore the saved configuration if no intervening changes exist. Test and reload the proxy. Disable only vibecraft-032 with systemctl --user disable --now vibecraft-032. Verify original R&D, status and prior preview paths. Keep the staging directory for audit. For a static rollback, check out a release tag into a new worktree and point the test server at that release. The backup-v03-dcade03 baseline uses its original launch.py and sibling vendor directory. Never reset or force-push history.

## Exploring the hierarchy

Import [Compute campus](examples/campus.json) through Settings to try the hierarchy with four sample records. The original flat demo remains available. In a layered world, select a cluster and choose Enter cluster, or double-click its label. Use the breadcrumb or ↑ to return. In Auto mode, zoom beyond 1.95× to enter a selected or central cluster, or below 0.73× to return. Manual mode keeps the current scope while zooming. Search opens the containing scope even for an inventory-only item. Select a record for its inspector. List shows the complete inventory, and Ancestry in the left menu shows repository links. A cluster count includes hidden descendants. A × badge counts underlying connections. Select it to review their endpoints and evidence. Cross-scope links remain accessible through Inspect links.

Run python3 tests/levels.py against the loopback server to test hierarchy navigation. Run node audit.mjs examples/campus.json to audit the sample. Pass an original inventory as the second argument to check the migrated data. Use the original V0.3.1 tag for the prior service and keep its /rnd/vibecraft-031/ location intact. The new staging service uses /rnd/vibecraft-032/ and its own private directory. For rollback, remove only the 032 location, validate and gracefully reload the proxy, then disable only vibecraft-032. Verify 031 still requires the existing session.
