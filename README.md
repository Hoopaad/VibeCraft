# Hoopaad

A lightweight, self-hosted, read-only visual architecture and infrastructure observability application. Derived from the working RND viewer: Python backend, HTML/JavaScript frontend and an interactive SVG architecture map.

## Current baseline (0.1.0 development)

- Direct read-only Docker inventory and systemd service collection, sampled every 10 seconds.
- SVG element binding, runtime/health distinction, stale-data handling, clickable service details, search, zoom and full-view mode.
- Password authentication, signed sessions and CSRF protection.
- Locally served Vazirmatn and Comfortaa fonts.
- No Homelable or external cloud service dependency at runtime.

Software provenance, host resource gauges, advanced pan/pinch navigation and agent/MCP editing are planned, not implemented in this baseline.

## Repository vs deployment

The public source includes a synthetic example diagram, not a production topology. Real SVG architecture, host service allowlists, bindings, public origin, password hash and session key belong in the deployment's private data directory, excluded from Git. The original deployed RND instance is not changed by this import.

## Run on a Linux host

Requires Python 3.9+, Docker CLI for Docker inventory, systemd for host service monitoring, and an HTTPS reverse proxy. The service runs as a user with appropriate existing read access; Docker-group membership is highly privileged. Never publish the Docker socket or the Python port.

```sh
git clone https://github.com/SoheilNikzad/hoopaad.git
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
