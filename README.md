# PratapSetu

An independent developer workspace with a shared window manager, persistent virtual files, browser device information, and independently loaded applications.

## Run

Requires Node.js 22.12+ (Node.js 24 LTS recommended) and npm.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. Production output is generated in `dist/`:

```sh
npm run build
npm run preview
```

## Included

- Desktop: locally bundled landscape wallpapers, live clock, selectable icons, modifier-key multi-selection, selection marquee, grid-snapped drag-and-drop, and context menu.
- Window manager: multiple app/resource windows, focus ordering, drag, eight-direction resize, half/quadrant snapping, keyboard switching, session restoration, maximize, fullscreen, minimize/restore, close, and viewport constraints.
- Finder: favorites, folders, breadcrumbs, forward/back history, global filename search, multi-selection, sorting, new folders, trash, file sharing via clipboard, previews, grid/list/column views, and virtualized list rows.
- Terminal: `help`, `clear`, `ls`, `pwd`, `cd`, `cat`, `open`, `date`, and `whoami`; quoted filenames, absolute/relative paths, and command history.
- System Settings: light/dark/system appearance, accent colors, wallpapers, wallpaper brightness, desktop items, reduced motion, contrast, dock size, magnification, auto-hide, app volume, and real browser-exposed device information.
- Spotlight: application/file/folder search, keyboard selection, focus trapping, and launch actions.
- Notifications: bounded toast queue, automatic dismissal, read state, calendar widget, individual dismissal, and clear-all.
- Supporting apps: editable persistent Notes, Photos with favorites, Calendar with session events, Safari start page with external browsing, synthesized ambient Music, and About.
- Menu bar and dock: application actions, running indicators, spring magnification, Control Center, current date/time, and app launch.
- Workspace & data: IndexedDB storage, validated backup import/export, automatic daily snapshots, ten retained backups, permission-based local-file/folder access, and portable upload/download fallbacks.
- Code Editor: lazy-loaded CodeMirror, syntax modes for JavaScript/TypeScript, JSON, CSS, HTML, Markdown and Python, in-file search, autosave, disk saves, and forty recoverable revisions per file. Imported code is never executed.
- PWA: installable manifest and local app icons, a precached offline app shell, and explicit update/reload controls.
- Optional Electron wrapper: sandboxed renderer, isolated allowlisted bridge, native consent for system information, and token-scoped user-selected text files.

## Controls

| Action                         | Control                                                          |
| ------------------------------ | ---------------------------------------------------------------- |
| Spotlight                      | Command+Space or Control+Space                                   |
| Close focused window           | Command+W or Control+W                                           |
| Minimize focused window        | Command+M or Control+M                                           |
| Move / resize window           | Drag title bar / any window edge or corner                       |
| Maximize / restore             | Maximize control or double-click title bar                       |
| Fullscreen                     | Window options menu; Escape to exit                              |
| Resize with keyboard           | Focus lower-right handle, use arrow keys; Shift for larger steps |
| Open file or folder            | Double-click or Enter                                            |
| Select multiple files          | Command/Control/Shift+click                                      |
| Select all Finder files        | Command+A or Control+A                                           |
| Preview selected Finder file   | Space                                                            |
| Move Finder selection to Trash | Command+Backspace or Control+Backspace                           |
| Terminal history               | Up / Down                                                        |
| Snap left / right              | Control+Alt+Left / Right (Command+Alt also supported)            |
| Maximize / restore             | Control+Alt+Up / Down                                            |
| Switch windows                 | Control+Backquote or Alt+Backquote; add Shift to reverse         |
| Code search / checkpoint       | Control/Command+F / Control/Command+S inside the editor          |

Host browser and operating-system shortcuts may take precedence. Menu and dock controls provide alternatives.

## Architecture

```text
src/
  app/                 Providers, router, app registry, window host, example apps
  desktop/             Desktop interaction surface and clock
  dock/                Dock, magnification and running state
  menubar/             Application menus and Control Center
  finder/              File browsing, view modes and virtualization
  terminal/            Terminal UI and independently testable interpreter
  spotlight/           Accessible global search dialog
  settings/            Live preference controls
  notifications/       Toast lifecycle and notification panel
  filesystem/          Seed data, navigation and shared open actions
  shared/              Buttons, menus, toggles, icons and utilities
  store/               Separate typed Zustand stores
  hooks/               Clock and system appearance subscriptions
  types/               Discriminated domain models and shared props
  styles/tokens/       Centralized colors, shadows, spacing, type, radii, motion and layers
  assets/              Asset documentation
```

`AppId` and `FileNode` are readonly domain types. Windows reference an app and optional resource ID. Opening the same app/resource restores and focuses its existing window; Notes and Code Editor reuse a single window while switching resources. Window geometry, snap state and restore bounds live exclusively in the window store. Filesystem moves reject folder cycles.

Zustand stores separate window management, filesystem, settings, dock, search, and notifications. Files, preferences, window sessions, backups, revisions, and granted file handles are stored in IndexedDB. Existing localStorage files/preferences migrate on first load, and the old values are kept as a migration source. A startup gate prevents late hydration from overwriting edits. Calendar entries, photo favorites, live terminal output and notification history are currently session-local. React Query caches wallpaper loading and backup/revision queries independently of UI state.

`/` is the primary route. `/desktop` redirects to `/` for older links. `/app/terminal`, `/app/settings`, and other registered app IDs deep-link into an app. Both the desktop route and individual app modules are lazy-loaded. Finder list view uses TanStack Virtual with overscan; its component explicitly opts out of compiler memoization. The narrowly scoped ESLint compatibility exception covers that external virtualizer API, not the other hook or type-safety rules.

To add an application: extend `AppId`, register metadata in `app/registry.ts`, add a lazy import in `app/WindowManager.tsx`, implement `AppProps`, and optionally add its ID to the dock store.

## Stack And Configuration

The exact dependencies and reproducible versions are in `package.json` and `package-lock.json`. Runtime: React 19, TypeScript, Vite, Tailwind CSS 4, React Router, Zustand, Framer Motion, Lucide, clsx, tailwind-merge, TanStack Query/Virtual, and Radix Dialog/Dropdown/Tooltip primitives. Tooling: ESLint with type-aware rules, Prettier, Vitest, and Playwright.

All TypeScript projects inherit or enable strict checking, unchecked-index protection, exact optional properties, implicit-override/return checks, index-signature access checks, unknown catch variables, and switch fallthrough protection. Production builds type-check source and browser tests before bundling.

Tailwind 4 uses CSS-first configuration in `styles/tokens/index.css` (`@theme`) and `styles/global.css` (source scope), integrated through `@tailwindcss/vite`. No legacy JavaScript Tailwind configuration is required.

## Verify

```sh
npm run typecheck
npm run lint
npm run format:check
npm test
npx playwright install chromium
npm run test:e2e
```

The unit suite covers window lifecycle, restore geometry, constraints, folder-cycle prevention, terminal commands, and notification queues. Playwright runs the production build at 1440x900 and 390x844 with fresh browser storage for every test. It covers Finder views, navigation/search, Terminal, window lifecycle, Spotlight, persistent settings, notification dismissal, desktop context actions, viewport containment, and lazy app startup. Failure screenshots/traces are retained; CI runs the same gates.

Earlier desktop-shell Lighthouse baseline, before the editor/storage expansion: Performance 92, Accessibility 94, Best Practices 96, SEO 92. These historical lab observations are not a measurement of the expanded application or a guarantee across devices. The desktop uses preloaded AVIF wallpaper assets, route/application splitting, deferred filename search, bounded notification queues, and virtualized list rendering. CodeMirror is lazy-loaded but currently produces a large editor chunk; measure and split language bundles further if editor startup performance becomes a priority.

## Deploy

The configured GitHub Pages base is `/pratapsetu-portfolio/`, shared by the router, public asset helper, PWA manifest, and service-worker scope. Open the app at that subpath. Public images use `assetUrl(...)` from `src/lib/assetUrl.ts`, including older paths restored from IndexedDB/localStorage; icons and preloads in HTML use `%BASE_URL%`. Already-prefixed paths are not prefixed twice. External and embedded media URLs are not modified. The optional Electron wrapper reads the built manifest base and maps asset requests to the bundled files.

Deploy `dist/` to a static host. Configure SPA fallback so non-asset routes (including `/desktop` and `/app/*`) serve `index.html`. Serve actual missing assets as 404 responses, not HTML. Enable HTTPS and Brotli/gzip compression; use long immutable caching for hashed `assets/*` files and revalidation for `index.html` and unversioned wallpapers. Vite's preview server is for local verification, not production hosting.

No backend, environment variables, API keys, or network access are required after downloading the app. Safari search and favorites intentionally open external sites in a separate tab with opener isolation rather than attempting to bypass iframe restrictions.

## Boundaries

This is a browser workspace, not an operating system. Terminal commands cannot execute host shell commands. Files are virtual nodes, not your actual disk. PDF items are text-backed mock previews. Fullscreen fills the desktop work area beneath the menu bar, not the browser's native fullscreen mode. Music generates ambient oscillator tones locally, not licensed recordings.

## Device Data And Permissions

- Battery percentage, charging state, and change events come from the Battery Status API when exposed. Unsupported or denied access displays an unavailable state, never a fabricated percentage.
- Connectivity uses `navigator.onLine`, online/offline events, and the Network Information API when exposed. Online means the browser reports a usable network; it is not proof that a particular internet service is reachable. The interface only labels a connection Wi-Fi if the browser reports that transport. SSID, signal strength, and radio power are not exposed.
- Bluetooth availability uses Web Bluetooth where supported. The device chooser runs only after a click and presents the browser's permission UI. Listed devices are authorized devices, not an assertion that they are paired or connected. This workspace does not open a GATT connection or modify a device.
- Hardware concurrency, approximate device memory, and origin storage estimates are shown only when provided by the browser. Storage quota is not physical disk capacity. Values may be rounded or restricted for privacy.
- Volume changes affect the app's audio, and brightness changes affect the wallpaper. A web page cannot read or set the host's volume, monitor brightness, or Wi-Fi/Bluetooth power. The optional Electron integration adds consent-gated system information and picked-file operations, not unrestricted device control.
- These APIs differ across Chromium, Safari, and Firefox and often require HTTPS (localhost is allowed for development). Unsupported features remain visibly unavailable. No device chooser or permission prompt opens automatically.

## Text Context Menu

Right-click inside the workspace suppresses the native browser menu. Selected text and text inputs use an application menu with Copy, Cut, Paste, and Select All. Read-only text cannot be cut or pasted. Clipboard actions use browser permissions and report denied access without silently losing text. Escape closes the menu and restores focus; arrow keys navigate actions. The desktop's existing folder/wallpaper context menu is preserved. Host/browser-reserved gestures can still take precedence in some browsers.

## Suggested Next Steps

1. Add multi-tab conflict detection and optional authenticated synchronization.
2. Add encrypted exports and stronger recovery tooling for corrupted browser data.
3. Add external-file diff/merge, refresh, and watch support without silently overwriting disk changes.
4. Persist calendar entries and photo collections, and add language-server diagnostics to Code Editor.
5. Extend WebKit/Firefox coverage, accessibility audits, and visual regression baselines.
6. Configure signed native installers, notarization, release automation, and native update infrastructure before distributing desktop binaries.

Browser-local persistence and snapshots are not an encrypted vault, off-device backup, or multi-user filesystem. Clearing site data removes files and local snapshots. Export a backup outside the browser for recovery, and do not store sensitive material without a deliberate encryption and access-control design.

## Backups And Real Files

Open System Settings, then **Workspace & data** (also available from the PratapSetu menu). Create a local snapshot, export a JSON backup, or select a backup to validate and restore. Restoring requires confirmation and saves a pre-restore snapshot. File/preferences/revision replacement is committed in one IndexedDB transaction. Backups have a versioned schema, reject broken folder graphs and unsafe media URLs, and exclude browser file permissions and native capability tokens. Exported backups contain plaintext document contents; protect them accordingly. Keep an external export because browser eviction or clearing site data also deletes local backups.

Daily snapshots are made when starting the workspace, at most once per 24 hours. Ten snapshots are retained. Automatic edit checkpoints are throttled to thirty seconds; explicit saves and pre-restore checkpoints are immediate, with forty revisions retained per file. Revision restoration checkpoints the current text before replacing it.

**Open local files/folder** uses File System Access pickers when supported, only after a click. Text/code imports require valid UTF-8; supported raster images are embedded as data URLs. Limits: 10 MB per file, 500 imported items, twelve folder levels, and 50 MB backup text. Common generated folders such as `.git` and `node_modules` are skipped. Directory imports are snapshots, not a live synchronization service. Browsers without native pickers use upload controls and downloads. Imported code opens in Code Editor; ordinary `.txt` files continue opening in Notes. **Save code to disk** requests write permission, or offers a save picker/download; workspace autosave never silently overwrites external files.

Window sessions save automatically after short activity debounce and on page hiding. **Save window session** forces a checkpoint. Reload restores applications, geometry, snap state, minimized state, and active resource IDs, constrained to the current screen. Unsaved terminal output and transient app UI are not restored. Concurrent edits from multiple tabs are not merged; use one editing tab per workspace.

## Install And Offline

```sh
npm run build
npm run preview
```

Use the browser's install action or **Workspace & data → Install PratapSetu** when the browser offers a prompt. HTTPS or localhost is required. After the first successful online load and service-worker activation, built app modules, fonts, icons, and wallpapers are precached and app routes can open offline. First-ever offline visits cannot work. External websites, system permissions, and online services are not cached.

Available updates show **Update & reload** instead of forcing a reload while editing. Pending IndexedDB writes are flushed before accepting an update. Development mode intentionally does not register a service worker. For a deployed update, refresh to let the browser discover the newer worker; the prompt appears in Workspace & data once it is ready.

## Optional Native Application

```sh
npm run native
npm run native:check
npm run test:native
```

`npm run native` builds the same frontend and opens the optional Electron wrapper. No Electron bridge is present on the website. Renderer Node integration is disabled; context isolation and renderer sandboxing are enabled. The app serves only bundled assets from `pratapsetu://app/`, applies a Content Security Policy, denies arbitrary navigation/permission requests, and exposes four allowlisted bridge operations.

**Request native system access** displays a deny-by-default native dialog for this session's platform, CPU count, memory and power-source readings. File access is authorized by native pickers and represented by opaque in-memory tokens, not renderer-supplied paths. Saving an unapproved token is rejected; externally changed files must be reopened. The bridge cannot execute shell commands, toggle radios, or read arbitrary directories. Browser file/folder features remain independently permission-controlled.

The native runtime test launches Electron against temporary fixture files, verifies consent denial/approval and renderer isolation, and checks approved/unknown/external-change save cases. Run it in a graphical desktop session; Linux CI needs an appropriate display such as Xvfb. The macOS CI job exercises it directly. Distribution packaging, platform code signing, notarization and auto-update infrastructure are intentionally not configured; this is a runnable optional native integration, not a signed installer.

Photograph sources and license information are documented in `src/assets/README.md`. Only openly licensed landscape and icon assets are used.
