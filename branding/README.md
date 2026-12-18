# Deployment identity

Keep the operator identity separate from the loaded inventory. A trusted deployment profile controls the header, tab, shortcut name, install manifest, theme and icons for every mode, including imported worlds. Upstream previews keep their own branding. The credit links to VibeCraft-World/VibeCraft without sending the page URL.

Place a private profile.json outside the repository with a sibling icons/ directory. Example

    {"name":"Acme VibeCraft","theme":"#cc2200"}

Supply trusted, local icon.svg, favicon.ico, apple-touch-icon.png (180 px square) and icon-16.png, icon-32.png, icon-192.png and icon-512.png at their named dimensions. The SVG must be self-contained. Run once when creating or refreshing a deployment

    python3 branding/prepare.py VibeCraft-05/web /private/profile.json /private/new-site
    python3 branding/test_prepare.py

The new directory can be served as static files. No runtime build tools or network icon service are needed. Keep the original MIT license and copyright notice with distributions. Do not publish private inventories. Switching worlds does not let imported content impersonate a different operator.

For the V04 authenticated staging server only, set "rnd" to true when the same operator manages the existing /rnd/ sign-in and icons. The optional signed-out page references /rnd/favicon.svg, /rnd/favicon.ico and /rnd/apple-touch-icon.png. Start the server against the new web directory so its static file inventory includes the new assets. Test the session gate and a signed-out request. Keep the old web directory and handler for rollback.

Verify desktop and narrow displays, tab title, manifest, all icon paths, and footer. Existing home-screen shortcuts may need to be re-added on iOS. Restore the previous web directory and handler to roll back.

## Installing with one logo and an existing authenticated service

V05 accepts a square logo.png (512–4096 px) next to profile.json instead of the icons/ directory. This optional installer conversion uses Pillow. Only the exported files are needed at runtime.

    {"name":"Acme VibeCraft","theme":"#b21212","statusPath":"/ops/status","loginPath":"/ops/","start":"server"}

Use a clean source directory and an empty destination path. Serve the output under the same HTTPS origin as the status API. The connector uses the current browser session, rejects redirects and sends no stored API secrets. Only the approved display fields and site-relative paths are embedded. For a separate server, configure a protected same-origin proxy on the operator's server and keep any upstream credential there. Restrict access to both the website and API as appropriate. Cookie scope must cover the status path.

The response must include collected_at and at least one of docker or host arrays. Docker records use name, project, service, state and status. Host records use name, scope, state and substate. Optional resource_usage items use kind, name, cpu_percent and ram_bytes. The API should return HTTP 401 when logged out. Start modes are demo (default), empty or server. A branded installation without statusPath hides the built-in server connector. V04 retains its existing private R&D integration. No change to a server or login service is performed by the installer.
