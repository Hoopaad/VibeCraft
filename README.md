# <img src="branding/assets/icon.svg" width="40" alt=""> VibeCraft
Interactive, self-hosted visual architecture and infrastructure observability software by Hoopaad.

[**Open VibeCraft**](https://hoopaad.github.io/VibeCraft/) · [All versions](https://hoopaad.github.io/VibeCraft/versions/) · [MIT license](LICENSE)

The public site loads the **VibeCraft source architecture**, describing its own documented modules and relationships. It contains no customer inventory or live infrastructure. Synthetic demonstrations are separate. Animated connections and agent sessions are illustrations, not actual traffic or agent execution.

| Version | Source | Public preview |
| --- | --- | --- |
| 01 | [SVG viewer](VibeCraft-01/) | [Source](https://hoopaad.github.io/VibeCraft/v01/) · [Demo](https://hoopaad.github.io/VibeCraft/v01-demo/) |
| 02 | [3D renderer](VibeCraft-02/) | [Source](https://hoopaad.github.io/VibeCraft/v02/) · [Demo](https://hoopaad.github.io/VibeCraft/v02/#demo) |
| 03 | [Hierarchy](VibeCraft-03/) | [Source / demo](https://hoopaad.github.io/VibeCraft/v03/) |
| 04 | [Inspector & maturity](VibeCraft-04/) | [Source / demo](https://hoopaad.github.io/VibeCraft/v04/) |
| 05 | [World editor](VibeCraft-05/) | [Latest V0.5.2](https://hoopaad.github.io/VibeCraft/v05/) |

Original code and release history remain in their refs. See [source lineage](docs/VERSION-LINEAGE.md). [Architecture JSON](examples/vibecraft-world.json) is reusable in the 3D engines. The V01 browser preview uses the original SVG UI with a static map; the full local backend and telemetry are available from its source.

## Local use
See each version's README. V02: npm ci and npm run dev. V03 and V04: serve their web directories locally or follow the version-specific deployment instructions. V05 supports an independent local editor, import/export, and a protected layout-write API. The public Pages version is entirely static; it does not execute remote commands or expose a host API.

## Deployment boundary
Customer and operator inventories, configurations, credentials, cookies, screenshots, paths and operational measurements belong in private deployments, outside this repository. Never commit those files. Use a trusted same-origin authenticated API for live data. [Deployment identity](branding/README.md) explains the separation.

Build the public site with npm ci and npm run build inside VibeCraft-02, then python3 scripts/build-pages.py public-site from the root.

Original MIT license and third-party notices are retained.
