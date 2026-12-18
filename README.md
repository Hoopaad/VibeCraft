# Hoopaad

A lightweight, self-hosted, read-only visual architecture and infrastructure observability application. Derived from the working RND viewer: Python backend, HTML/JavaScript frontend and an interactive SVG architecture map.

## Current baseline (0.2.0)

- Direct read-only Docker inventory and systemd service collection, sampled every 10 seconds.
- SVG element binding, runtime/health distinction, stale-data handling, clickable service details, search, zoom and full-view mode.
- Password authentication, signed sessions and CSRF protection.
- Locally served Vazirmatn and Comfortaa fonts.
- No Homelable or external cloud service dependency at runtime.

Resource meters support per-service CPU, working memory, swap and observed disk I/O, grouped by Docker Compose and systemd. Disk I/O is not storage occupancy. Pan/pinch navigation, optional private branding, saved views, and upstream/local/installed version evidence are available. Full fork/build lineage and object-based topology editing remain planned.

## Repository vs deployment

The public source includes a synthetic example diagram, not a production topology. Real SVG architecture, host service allowlists, bindings, public origin, password hash and session key belong in the deployment's private data directory, excluded from Git. Instance-specific branding and operational data stay private.

## Run on a Linux host

Requires Python 3.9+, Docker CLI for Docker inventory, systemd for host service monitoring, and an HTTPS reverse proxy. The service runs as a user with appropriate existing read access; Docker-group membership is highly privileged. Never publish the Docker socket or the Python port.

```sh
git clone https://github.com/Hoopaad/hoopaad.git
cd hoopaad
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python init_local.py
.venv/bin/python server.py
```

The backend listens only on 127.0.0.1:18304. Configure your HTTPS proxy to forward /rnd/ to this address and rate-limit login requests (see deploy/nginx.conf.example). Open /rnd/ at the HTTPS origin entered during initialization. The systemd user unit in deploy/hoopaad.service is an example for a clone at ~/hoopaad; adapt paths as needed.

## Map binding

Edit local/architecture.svg. SVG groups with a direct title containing a Docker container name and a rect receive live state indicators. For pre-existing outlined-label maps, configure named_docker (numeric text IDs) and named_host (text ID to systemd unit name) in local/config.json. Configure user_units and system_units explicitly. Use only trusted SVG files. The example contains fictional container names; missing entries display unknown, not fabricated status.

## License

Original application source: MIT (LICENSE). The bundled Vazirmatn and Comfortaa fonts are distributed under their separate SIL Open Font License notices (Vazirmatn-OFL.txt and Comfortaa-OFL.txt).

## Optional administrator-controlled updates

The application can display a local deployment controller's status and submit
accept/defer/reject/rollback requests. It does not pull Git, execute deployment
commands, restart itself, or send setup data to the upstream repository.

An operator may use ordinary Git worktrees and OS timers to fetch updates and
run a separately approved revision. The private data directory must stay
outside the versioned worktree. The optional protocol is:
- `updates/status.json`: enabled, running_revision, available_revision,
  previous_revision, state, optional error (revision fields are full Git SHA-1).
- `updates/request.json`: action, revision, requested_at. An independent
  trusted deployment controller must validate requests, stage and test the
  revision, back up data, apply only approved revisions and roll back on failure.
  These files stay local; the application does not implement a deployment daemon.

The viewer can save and restore display mode, zoom, scroll and inventory filter
to local versioned JSON files, and export the rendered SVG. The underlying
trusted architecture diagram and binding configuration remain in private data.
Automatic inventory lists actual running Docker containers and active systemd
units when discovery is enabled. No connection is inferred from co-running
services. Optional administrator-defined TCP probes report reachability from the
host, not application-level health or container-to-container reachability.

Optional config: `instance_name`, `favicon_file`, `discover_active_units`,
`storage_paths`, `connections` (name, source, target, type=tcp, host, port, or
planned=true), and `repositories` (name, local path). Resource data uses Linux
/proc and filesystem statistics. Git provenance reports observed local HEAD and
origin only; fork/build/container lineage requires additional evidence.

Private instance branding may also supply favicon_ico_file and apple_touch_file.

## Version directories

- VibeCraft-01: original operational architecture (root retained for existing deployment compatibility).
- VibeCraft-02: original 3D preview.
- VibeCraft-03: native HTML/JS local world.

## V0.4 independent preview

- [VibeCraft-04](VibeCraft-04/) — independent successor to V0.3.2; original version branch and deployment are unchanged.
- Versions 01, 02 and 03 on this branch contain branding-only updates.
