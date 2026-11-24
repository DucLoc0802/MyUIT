# MyUIT Campus GIS integration — Phase 1

This directory is the isolated student frontend derived from the supplied UIT iMap source. Preserve `LICENSE`, the original README, renderer credit and the About iMap interface. The Express/admin backend is not copied here. React 18, Tailwind 3 and React Router stay separate from MyUIT's React 19 / Next.js tree.

## Build and run

From the MyUIT repository:

```sh
npm ci
npm run build
npm run start -- --hostname 127.0.0.1 --port 3410
```

`scripts/build-campus-gis.mjs` installs the isolated dependency tree with `npm ci` when its lockfile stamp changes, runs GIS TypeScript checking and Vite production compilation, then publishes generated output under `frontend/public/gis/`. This exact ignored output directory is replaced on a GIS build. No original dataset or backend directory is deleted or changed. `npm run gis:build` refreshes the GIS independently; Next.js must be rebuilt after production changes. `npm run dev` prepares GIS through `predev`; GIS source edits need another `gis:build`.

The shared protocol is `shared/campus-protocol.ts`. MyUIT owns `/`, `/campus-map`, `/dashboard`, academic routes and browser history. GIS owns routes beneath `/gis/`. Embedded navigation replaces iframe history entries; user room selections report back to MyUIT. Standalone GIS retains regular browser navigation.

## Data inputs and publishing

Core source is versioned under `assets/campus/`: six JSON files and `map.glb`. `CAMPUS_GIS_DATA_DIR` is an optional explicit override; relative values resolve from the repository root. No sibling checkout or GIS backend is required. The build validates JSON array roots, unique room/hotspot/scene IDs, building/gate/edge/scene relationships, and GLB structure/embedded resources. Dataset bytes remain unchanged and determine the versioned public URL.

Panorama imagery is not copied. With no `CAMPUS_GIS_TILE_BASE_URL`, opening a scene shows an unavailable message and a return-to-map action without any tile request. The former filesystem-serving Node route has been removed. Keep HDR lighting in GIS public assets; it is part of the core renderer.

For optional static imagery, configure `CAMPUS_GIS_TILE_BASE_URL` before building. The build injects it as `VITE_TILE_BASE_URL`. Preserve `<base>/<scene>/preview.jpg` and `<base>/<scene>/<level>/<face>/<row>/<column>.jpg`. Use an immutable HTTPS base with CORS for the application origin and support for HEAD and GET. Preview/init/render readiness has a 12-second deadline; metadata uses a 10-second request timeout. Invalid/empty metadata, missing images, WebGL loss and initialization errors offer recovery without gating core map loading.

Deployment remains one Next.js Vercel project with Root Directory `frontend`, outside-root source access enabled, Build Command `npm run build`, framework-default output and Node 24.x (matching CI). Keep automatic install when it recognizes the repository workspace/lockfile; only use `cd .. && npm ci --no-audit --no-fund` after confirming the install working directory in build logs. Dashboard settings and cloud artifacts require separate verification. Do not apply static export: existing dynamic course/goal pages are intentionally preserved.

The source verifier copies the repository-local dataset and removes data/tile/schedule overrides. It records the exact candidate source files and required untracked files. A successful candidate-source build does not certify the current Git commit. Stage/commit only with owner authorization. Generated GIS output, service worker, dependency/build caches, local secrets and panorama imagery stay ignored.

The service worker is created with the current build version before Next enumerates public files, then finalized with emitted Next static chunks before the build command returns. When the Next build-output adapter emits `.next/output/config.json` version 3, the finalized worker also replaces `.next/output/static/sw.js`; Vercel only adds missing public files after the command, so retaining an early copy would be unsafe. `.next/myuit-pwa.json` records worker paths/hash/version for artifact checks. No GIS data/model/imagery is added to precache. Cloud collection is still a preview verification item.

No public hosting, upload or deployment has been performed. Missing hosted tiles produce a panorama error with an exit to 3D; they are not replaced with demonstration imagery. Asset redistribution rights must be confirmed separately: the supplied frontend's MIT license alone does not establish the rights to every panorama, model, logo or dataset.

`CAMPUS_GIS_SCHEDULE_URL` optionally points to a compatible public-room schedule HTML feed/proxy. It is separate from MyUIT personal events. Without it, GIS reports that public schedule data is unavailable; it never calls an admin backend or labels missing data as a free classroom. Weather has a bounded timeout and does not gate map readiness.

## Bridge and lifecycle

The protocol validates version, payload types, lengths and allowed GIS paths. Each receiver checks both origin and source window. No IndexedDB record, calendar feed, grades, notes or registration state crosses the boundary. The initial room request is held until location data and the actual model load are ready. Unknown codes retain the requested URL and show an error with manual search available.

`B4.10` resolves using the source room list to building B / floor 4 / room ID 138. Camera focus uses the building hotspot; the existing floor map and room dialog select the classroom. This is not room-level 3D positioning.

The persistent MyUIT AppShell mounts one CampusWorkspace for `/` and `/campus-map`. Drawer changes and Glass Workspace launch/minimize/restore do not remount it. Following standalone academic routes removes the iframe and releases its document/renderers. A small in-memory camera/path snapshot restores useful context on return; it creates no new student storage schema.

The academic CSP remains unchanged. Only `/gis/*` allows same-origin framing, model-viewer's WebAssembly and texture blobs. Its data and runtime are same-origin. Existing PWA caches and IndexedDB remain; no GIS runtime/model/panorama is added to default precache. The two map shells and `/dashboard` are cached as ordinary application documents. Updates ignore the owned nested GIS client when counting independent tabs, while still blocking other open MyUIT tabs. GIS offline-download packs are absent.

## Validation

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm --workspace frontend run test:e2e:campus
npm run test:e2e
npm run verify:frontend-source
```

Use the repository's installed Playwright browsers and a production server on port 3410. Set `MYUIT_TEST_SERVER=1` to reuse an owned server. Campus tests have a separate output directory and enable software WebGL for headless Chromium. They inspect actual GLB/data, unavailable panorama recovery, history, loading failures, navigation and requested viewport widths; network interception only delays real data or exercises error states. The ordinary regression suite remains independent.

Android installation, physical touch/GPU performance, Firefox/WebKit and the external tile host require separate platform validation. Do not report an FPS without measuring it. Full GIS offline support is not implemented.

## Phase 2: Glass Workspace and personal academic HUD

`glass-workspaces.tsx` supplies one controller shared by the launcher/sidebar and dock. The existing navigation registry owns routes, labels and icon IDs. Only `workspace=<icon-id>` is added to the host URL; the room query and existing map path remain. Module filters and private event/detail IDs live in an in-memory module context, not in the GIS URL. Standalone pages retain their original providers and layouts.

Existing module views are dynamically imported into nonmodal anchored windows. Only one academic tool is retained: launching another unmounts the previous tool. The former three-tool FIFO limit and its capacity dialog are removed. Clean/read-only tools switch and close immediately; dirty forms or pending writes require confirmation. Scoped update blockers let navigation distinguish actual form/write guards from the workspace's own conservative PWA session guard. React Activity retains the current tool only while minimized or while changing its compact/detail presentation. Minimized dirty state remains guarded after child effects detach. Browser Back/Forward follows the same switch guard, and cancel restores the current tool's URL. Existing save/registration-confirmation behavior remains authoritative. Modal editors keep their original focus trap; the outer academic windows do not trap focus.

Desktop window chrome uses a navy alpha surface and 10px blur; dense academic content has a stronger background. Mobile, reduced-motion preference and unsupported-filter browsers use solid surfaces. The dock stays accessible outside the scroll container. GIS user selections minimize academic windows; widget focus reuses the typed room-only bridge and preserves hidden editor state. No second renderer or nested academic iframe is created.

The HUD reads `/events` over a bounded interval through the existing local API, independently of the full calendar's displayed range. It does not expand recurrence or inspect plan previews. It uses the existing upcoming-calendar helper for exams and unfinished deadlines, original goal summaries/check-in API, local data subscriptions and the minute clock. Next-class search covers 62 days; the upcoming-activity helper retains its original bounded year horizon and overdue behavior. Completed deadlines are excluded, original timestamps remain intact, and no background notification capability is added.

`shared/campus-location.ts` resolves verified names against the actual room list. `HTA` maps to `Hội Trường A` (ID 16 / A / floor 3). `Sanbongro` maps to `Sân Bóng Rổ` (ID 379 / EA) and routes to the external hotspot without inventing a floor. B4.10/B3.02/B9.02 retain their original IDs 138/98/105. Unknown and ambiguous codes fail without substituting a location.

The experiment defaults on and persists only `myuit.glass-workspace.v1` in localStorage, with a session fallback when storage is unavailable. Disabling preserves retained trees until the user explicitly leaves or closes them; route navigation warns before leaving retained drafts. No IndexedDB version/store/schema changes are made.

For production browser verification, start the built app on 127.0.0.1:3411, then run `npm --workspace frontend run test:e2e:glass`, `test:e2e:phase2-gis`, or `test:e2e:phase2-regression`. They use separate artifact directories under `.tools/campus-phase2`. The GIS suite explicitly tests the flag-off route-navigation fallback; the Glass suite tests the default-on behavior and transitions. Use the installed Chromium via `PLAYWRIGHT_BROWSERS_PATH`. No remote service is required for academic data.
