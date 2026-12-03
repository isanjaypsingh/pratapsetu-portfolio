# Assets

Runtime landscape assets are bundled in `public/wallpapers/` to avoid third-party requests during use. App and folder artwork uses Lucide components in `src/shared/AppIcon.tsx`, with the modern visual layer in `src/styles/workspace.css`.

Resolve public image and media paths with `assetUrl(path)` from `src/lib/assetUrl.ts`. It prefixes root-relative local paths with Vite's `BASE_URL`, preserves already-prefixed paths, and leaves external, data, blob, protocol-relative, and relative URLs unchanged. Renderers also apply it to persisted file contents, so older `/wallpapers/...` records remain usable beneath the deployment subpath. HTML public links use `%BASE_URL%`.

Taskbar-specific glyphs are defined in `src/dock/DockIcon.tsx`. Their colored tiles and inset detailing are CSS-based. Proximity magnification, launch feedback, and active indicators use Framer Motion in `src/dock/Dock.tsx`; both the system reduced-motion preference and the in-app preference disable motion, including live changes.

Interface typography is locally bundled Space Grotesk Variable and IBM Plex Mono, installed through Fontsource. No Google Fonts runtime request or operating-system font installation is required. Font variables are declared in standard `:root` CSS as well as Tailwind's theme so development and production render the same fonts.

Landscape photographs downloaded from Unsplash:

- PratapSetu: https://images.unsplash.com/photo-1500382017468-9049fed747ef
- Pacific: https://images.unsplash.com/photo-1473116763249-2faaef81ccda
- Alpine: https://images.unsplash.com/photo-1464822759023-fed622ff2c3b

Unsplash license: https://unsplash.com/license

The collection names are editorial labels, not claims about the photographs' geographic locations. Only openly licensed landscape and icon assets are included.
