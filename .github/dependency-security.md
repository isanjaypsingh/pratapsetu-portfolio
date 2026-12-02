# Dependency Verification

The new PWA build chain initially introduced moderate build-time advisories through `workbox-build` and `glob`: GHSA-3g3m-2fjr-6pw4 and GHSA-g3hv-75wg-m249.

A scoped npm override makes `workbox-build` use `glob` 15.x and its patched `minimatch` dependency. The PWA production build and offline browser tests pass with that dependency tree. `npm audit` subsequently reports zero known vulnerabilities. The initial and final advisory-tool reports are retained alongside this document.

This is a dependency-remediation self-check, not a complete security audit. The optional native integration also has separate policy and runtime tests covering sender origins, asset traversal, bounded text writes, renderer isolation, denied/approved consent, unknown file tokens, and externally modified files.

Reproduce with `npm audit`, `npm test`, `npm run test:e2e`, and `npm run test:native`. Recheck before releases because advisories and package versions change over time.
