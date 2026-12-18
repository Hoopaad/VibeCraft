<p align="center">
  <img src="branding/assets/icon.svg" width="160" alt="VibeCraft">
</p>

<h1 align="center">VibeCraft</h1>
<p align="center"><strong>Software Architecture Gameplay</strong></p>
<p align="center">Open-source · Interactive · Self-hosted</p>
<p align="center">
  <a href="https://vibecraft-world.github.io/VibeCraft/"><strong>Explore VibeCraft</strong></a> ·
  <a href="https://vibecraft-world.github.io/VibeCraft/versions/">All versions</a> ·
  <a href="LICENSE">MIT license</a>
</p>

## What is VibeCraft?

VibeCraft is an open-source platform for visualizing, understanding, designing and observing complex software ecosystems.

Its purpose is to make the relationships between software architecture, repositories, infrastructure, services, data flows and AI agents understandable to both humans and artificial intelligence. Instead of treating architecture diagrams, operational inventory and source code as isolated artifacts, VibeCraft explores how they can be navigated in one interactive environment.

VibeCraft originated at [Hoopaad](https://github.com/Hoopaad) and is now maintained by the independent [VibeCraft](https://github.com/VibeCraft-World) organization in collaboration with Hoopaad.

## Explore the public architecture

The [public preview](https://vibecraft-world.github.io/VibeCraft/) opens the architecture of **VibeCraft itself**: its documented components and relationships. Explore the 3D world, inspect its hierarchy, select entities and flows, or try a separate synthetic demo.

Public demonstrations are not connected to customer infrastructure. Animated flows and simulated agent sessions do not represent measured traffic or real agent execution.

## Visual gallery

Nine views of VibeCraft’s own source architecture. Select an image to open the corresponding interactive preview, or its caption to see the full-size screenshot.

<table>
  <tr>
    <td align="center" width="33%"><a href="https://vibecraft-world.github.io/VibeCraft/v05/"><img src="assets/screenshots/05-world.jpg" alt="V05 · 3D world" width="300"></a><br><a href="assets/screenshots/05-world.jpg">V05 · 3D world</a></td>
    <td align="center" width="33%"><a href="https://vibecraft-world.github.io/VibeCraft/v02/"><img src="assets/screenshots/02-world.jpg" alt="V02 · 3D world" width="300"></a><br><a href="assets/screenshots/02-world.jpg">V02 · 3D world</a></td>
    <td align="center" width="33%"><a href="https://vibecraft-world.github.io/VibeCraft/v04/"><img src="assets/screenshots/04-inspector.jpg" alt="V04 · Entity inspector" width="300"></a><br><a href="assets/screenshots/04-inspector.jpg">V04 · Entity inspector</a></td>
  </tr>
  <tr>
    <td align="center" width="33%"><a href="https://vibecraft-world.github.io/VibeCraft/v01/"><img src="assets/screenshots/01-svg-map.jpg" alt="V01 · SVG architecture" width="300"></a><br><a href="assets/screenshots/01-svg-map.jpg">V01 · SVG architecture</a></td>
    <td align="center" width="33%"><a href="https://vibecraft-world.github.io/VibeCraft/v03/"><img src="assets/screenshots/03-hierarchy.jpg" alt="V03 · Hierarchy" width="300"></a><br><a href="assets/screenshots/03-hierarchy.jpg">V03 · Hierarchy</a></td>
    <td align="center" width="33%"><a href="https://vibecraft-world.github.io/VibeCraft/v02/"><img src="assets/screenshots/02-top-day.jpg" alt="V02 · Top view" width="300"></a><br><a href="assets/screenshots/02-top-day.jpg">V02 · Top view</a></td>
  </tr>
  <tr>
    <td align="center" width="33%"><a href="https://vibecraft-world.github.io/VibeCraft/v03/"><img src="assets/screenshots/03-registry.jpg" alt="V03 · Entity registry" width="300"></a><br><a href="assets/screenshots/03-registry.jpg">V03 · Entity registry</a></td>
    <td align="center" width="33%"><a href="https://vibecraft-world.github.io/VibeCraft/v05/"><img src="assets/screenshots/05-top-day.jpg" alt="V05 · Top view" width="300"></a><br><a href="assets/screenshots/05-top-day.jpg">V05 · Top view</a></td>
    <td align="center" width="33%"><a href="https://vibecraft-world.github.io/VibeCraft/v05/"><img src="assets/screenshots/05-editor.jpg" alt="V05 · World editor" width="300"></a><br><a href="assets/screenshots/05-editor.jpg">V05 · World editor</a></td>
  </tr>
</table>

## What is available today?

- Interactive SVG and 3D architecture views.
- Navigation, zoom, selection and inspection of entities and connections.
- Hierarchical worlds and structured architecture data.
- Independent local world editing, JSON import/export and a protected layout-write API in V05.
- Read-only Docker and systemd inventory and resource observations in the original local backend.
- Static public previews, independent from private deployments.

The versions are experimental generations, not guarantees of production readiness. See their individual documentation for exact capabilities and limitations.

## Five generations

| Generation | Evolution | Source | Preview |
| --- | --- | --- | --- |
| 01 | Interactive SVG architecture viewer | [Source](VibeCraft-01/) | [Architecture](https://vibecraft-world.github.io/VibeCraft/v01/) · [Demo](https://vibecraft-world.github.io/VibeCraft/v01-demo/) |
| 02 | Interactive 3D world renderer | [Source](VibeCraft-02/) | [Architecture](https://vibecraft-world.github.io/VibeCraft/v02/) · [Demo](https://vibecraft-world.github.io/VibeCraft/v02/#demo) |
| 03 | Hierarchy and scoped navigation | [Source](VibeCraft-03/) | [Architecture](https://vibecraft-world.github.io/VibeCraft/v03/) · [Demo](https://vibecraft-world.github.io/VibeCraft/v03/#demo) |
| 04 | Inspector and maturity model | [Source](VibeCraft-04/) | [Architecture](https://vibecraft-world.github.io/VibeCraft/v04/) · [Demo](https://vibecraft-world.github.io/VibeCraft/v04/#demo) |
| 05 | World editor and structured layout | [Source](VibeCraft-05/) | [V0.5.2](https://vibecraft-world.github.io/VibeCraft/v05/) · [Demo](https://vibecraft-world.github.io/VibeCraft/v05/#demo) |

Original code, release history, branches and tags remain available. See [source lineage](docs/VERSION-LINEAGE.md). The [public architecture JSON](examples/vibecraft-world.json) describes VibeCraft's own source structure and is reusable in the 3D engines.

## Run locally

Start with the README of the generation you want to use.

- V01: the original SVG viewer and local telemetry backend; the browser preview is a static architectural snapshot.
- V02: run `npm ci` and `npm run dev` in its directory.
- V03 and V04: serve their `web` directories locally or follow the version-specific deployment instructions.
- V05: follow the [world editor README](VibeCraft-05/README.md) for standalone editing and its layout API.

To build the static public site, run `npm ci` and `npm run build` inside VibeCraft-02, then `python3 scripts/build-pages.py public-site` from the repository root. The public site does not execute remote commands or expose a host API.

## Why open source?

Architecture belongs to the people who build, operate and maintain it. Users should be able to inspect the code, control their own data, run VibeCraft independently and extend it without mandatory dependence on a single cloud provider.

VibeCraft's core is released under the MIT license. We welcome an ecosystem of contributors, integrations, connectors, visualizations and reusable architecture worlds.

## Sustainable development

The intended business model is to keep the open-source core available while creating sustainable value through services around it.

| Proposed offering | Model |
| --- | --- |
| VibeCraft Core | Free and open-source software |
| VibeCraft Cloud | Optional managed hosting and subscription services |
| VibeCraft Enterprise | Integration, deployment and support for organizations |
| VibeCraft Services | Architecture design, customization and consulting |
| VibeCraft Marketplace | A future ecosystem for extensions and connectors |

These are proposed commercial directions, not a claim that paid products or a marketplace are already available.

## Roadmap

The project aims to extend architecture-aware editing, standardized data connectors, reproducible software provenance, live infrastructure observability and interfaces that AI agents can safely consume. Deeper agent integration, collaboration and extensibility are development goals, not features promised for the current release.

## Privacy and deployment

Source code and customer data must remain separate. Customer inventories, configurations, credentials, cookies, private screenshots, paths and operational measurements belong in protected deployments, outside this public repository. Use a trusted same-origin authenticated API for live data, and never commit sensitive information.

See [deployment identity](branding/README.md) for branding and deployment separation.

## Contribute

Ideas, bug reports, documentation improvements and contributions are welcome. Use GitHub Issues and pull requests, describe the affected version, and include reproducible examples that do not contain private infrastructure information.

## AI-Assisted Development & Acknowledgements

VibeCraft is the result of a collaborative, AI-assisted development process.

Special recognition and gratitude are extended to **Hoopaad [ΧΟΠΟΔ]**, **Hushangiz**, **Croesus [ΚΡΟΙΣΟΣ]**, and **Arjhang**, under the leadership and coordination of **Geppetto [ΓΠΤ, GPT]**.

Although these AI agents are themselves still under development, their contributions have been instrumental in bringing VibeCraft to life.

This acknowledgement reflects our commitment to transparency and recognition in an emerging era of human–AI collaboration.

## License

VibeCraft is released under the [MIT license](LICENSE). Original license and third-party notices are retained.

---

An independent open-source project, created at Hoopaad and developed in collaboration with Hoopaad.
