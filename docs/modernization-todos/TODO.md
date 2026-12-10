# Modernization TODOs

Ad-hoc feature/task list for the new client (`client/`), separate from the
phased migration checklists in `docs/modernization/`. Check items off as
they're done; split into per-area files if this grows too large.

## Pages

### ListLots (`client/src/features/lots/ListLots.tsx`)
- [ ] Add controls to adjust the sort options
- [ ] Add a control to set page size
- [ ] Header position is weird (especially horizontally when the page is wide as it's way off to the left while content is centered) — still true after the design-system retrofit; `<PageHeader>` isn't wrapped in the same `flex flex-col items-center` container as the filters/table below it
- [x] Retrofitted to use the design-system components (`Input`/`Select`/`FieldSet` for filters, `Surface`/`Table` for the list) — see `docs/superpowers/specs/2026-10-08-client-design-system-foundation-design.md`

### List Manifests (`client/src/features/manifests/ListManifests.tsx` — not yet created)
- [ ] Blocked on deciding how to serve `ManifestSvcConstants` to the new
      client — see Cross-cutting concerns below.

### Style Guide
- [ ] demo inputs in tables

## Cross-cutting concerns

- [ ] add title attruibutes to any controls that use icons instead of words

- [ ] Wire `refreshUser()` (`client/src/components/AuthProvider.tsx`) into
      the axios response interceptor (`client/src/api/api.ts`) so a
      stale/expired session is detected from a real API call without
      forcing a full page reload. The setter exists; nothing calls it yet.
- [ ] Decide how to serve `ManifestSvcConstants` (manifest bucket name +
      CloudFront distribution domain — env-specific, sourced server-side
      from SSM via `global.__config.s3.manifests`, differs between
      `sandbox-autarch` and `wazuezoom`) to the new client. Can't bake these
      in at build time like the other static constants (`AppData`,
      `dbEnums`, etc.), since one Docker image serves both environments.
      Options floated: a small config endpoint, or having the API return
      ready-made manifest URLs instead of exposing the raw config. **Blocks**
      the List Manifests page (see Pages).
- [ ] Nothing enforces that a `layout()`-wrapped component (`components/layout/Layout.tsx`)
      actually renders an `<Outlet/>` — not fixable at the type level (TS can't
      see into a component's returned JSX), so the real safeguard is a test.
      Plan: a sweep test that discovers every `Layout` by walking the real
      `RouteConfigNode` tree (not one hardcoded test per component, so it
      automatically covers layouts added later), asserting each renders a
      synthetic child route's marker content. Two prerequisites, neither
      done yet:
      - `routes/index.ts` doesn't export its root `tree` (only the already-
        flattened `routes`, and `navTree`/`footerNavTree` which are just
        `mainRoutes`/`footerRoutes` — the root `{ layout: layout(AppShell), ... }`
        node isn't reachable from anything exported today).
      - No shared test-render helper exists. `AppShell` needs a real user in
        `AuthContext` to get past its own `if (!user) return null` (verified:
        `useAuthUser()` degrades to `undefined` safely with no provider, but
        AppShell still returns `null` before ever reaching its `<Outlet/>`),
        and there's no reusable `renderWithProviders()`-style helper yet —
        only `AuthProvider.test.tsx` touches `AuthProvider` directly. Any
        future layout under the same provider stack needs the same setup.
- [ ] Migrate the ModalSvc utility modals
- [ ] global styling
- [ ] dark mode support
- [ ] spacing model (margins, padding, gaps)
  - [x] component-level spacing convention documented (interior padding, label-to-control gap, inter-section gap) — see the spacing table in `docs/superpowers/specs/2026-10-08-client-design-system-foundation-design.md`
  - "global" or "container-level" spacing guidance is still not established (e.g. the main viewport, `AppShell`'s own padding is still ad hoc)
- [x] icon set — chose `lucide-react` (see `CLAUDE.md`'s Client section); installed and in use in `ListPaginationControls.tsx` and the style guide
  
- [ ] the User Cookie types/schema should be lifted to shared and enforced consistently across client and server

## Global styling

Cross-cutting concern but there's enough of it to get it's own section.

- [ ] dark mode

- [x] re-assign the --color-accent variable to match the new design system — done; `--color-accent` removed outright (not kept as an alias), sidebar active-nav-link border now uses `border-info`
- decided against `clsx`/`cva` for conditional classes — plain template literals over lookup objects were sufficient (see spec's Non-Goals)

- [x] background colors
  - scheme established: `paper` (page), `shell` (sidebar/chrome, deliberately separate from `surface`), `surface` (grouped content, input borders, table stripes) — see `CLAUDE.md`'s Client section
- [ ] margins
- [ ] padding

- components
  - [x] headers — `PageHeader`/`SectionHeader`/`SubsectionHeader` (`components/ui/Header.tsx`); no `actions` slot on `PageHeader` yet, unlike the original spec's design; still no test
  - [x] inputs — `Input`/`TextInput`/`NumberInput`/`Select`/`TextArea`/`FieldSet` (`components/ui/Form.tsx`), sharing a `useControlProps` hook + `hooks/generated-id.ts`'s `useGeneratedId`; tested via `Form.test.tsx`'s shared `testsLabeledControl` runner (applied to `Input`/`Select`/`TextArea` alike)
  - [x] buttons — tested (`Button.test.tsx`: every color x size combination, `onClick`, `disabled`)
  - [ ] panels/containers — `Surface` (`components/ui/Surface.tsx`) exists as a generic shrink-wrapped grouping container, but the originally-specced `Panel` (bordered, semantic-color-aware, optional header/footer) was never built — `Surface` is a simpler, different thing, not a drop-in for that design; still no test
  - [x] tables
    - [x] striped tables — CSS `nth-child` striping on `<tbody>`, see `components/ui/Table.tsx`
    - [ ] still no test — the 0-row/1-row striping edge case is unverified either way

  - [ ] anchors
    - they aren't given a color to imply clickability
  - [x] `components/ui/` tests started — `Button`/`Input`/`Select`/`TextArea`/`LabelContainer`/`useGeneratedId` all covered now. Still untested: `Table`, `Header.tsx` (`PageHeader`/`SectionHeader`/`SubsectionHeader`), `Surface`, `PageStack` (`components/layout/`)

## shared/ candidates — duplicated client-legacy/server code

Found scanning the `26.0.1-rc` legacy-client tag against `server/`. Still present in current `server/src` too.

- [ ] Shopify GID conversion — `shopify-gql.js`'s `id2Gid`/`gid2Id` vs legacy `client/js/utilities.js`'s `shopifyId2Gid`/`shopifyGid2Id`, same logic
- [ ] Manifest column names — server's `__STANDARD_COLUMN_NAMES__` (`server/src/modules/manifests.js`) vs legacy `client/js/manifest-constants.js`'s `__STANDARD_MANIFEST_*_COLUMN__` — same concept, already drifted (server has ASIN/single "Unit Price", client has cost/retail/sale variants); should be single-sourced rather than just de-duped
- [ ] Lower priority: `arrayOfScalarsIsEqual` (server) vs legacy `isEqual` (client, generic deep-equality) — overlapping purpose, not a clean merge

## Server / Backend

- [ ] not specifically part of this modernization but can't fetch media on the backend:
  - GET /api/media/?s3=https%3A%2F%2Flot-images.s3.us-east-1.amazonaws.com%2F68deb45822d1642da12f6f86%2FNo%252Btricks%252C%252Bjust%252Btreats%252B-%252B2025-10-04T093340.642.jpg 500 9.419 ms - 40
  CredentialsProviderError: Could not load credentials from any providers
      at /Users/josh/dev/apps/lot-commander/node_modules/@aws-sdk/credential-provider-node/dist-cjs/index.js:155:15
      at /Users/josh/dev/apps/lot-commander/node_modules/@aws-sdk/credential-provider-node/dist-cjs/index.js:82:26
      at process.processTicksAndRejections (node:internal/process/task_queues:103:5)
      at async provider (/Users/josh/dev/apps/lot-commander/node_modules/@aws-sdk/credential-provider-node/dist-cjs/index.js:47:13)
      at async /Users/josh/dev/apps/lot-commander/node_modules/@smithy/core/dist-cjs/index.js:59:23
      at async /Users/josh/dev/apps/lot-commander/node_modules/@aws-sdk/middleware-sdk-s3/dist-cjs/submodules/s3/index.js:89:20
      at async /Users/josh/dev/apps/lot-commander/node_modules/@aws-sdk/core/dist-cjs/submodules/client/index.js:125:26
      at async get (/Users/josh/dev/apps/lot-commander/server/src/routers/media.js:70:20) {
    tryNextLink: false
  }
  - probably a local issue

- [ ] `ServerError` (new in `server/src/errors.js`, sibling to `ClientError`,
      both extending `MyError`) needs its throw sites audited — it was added
      for `pick-item.ts`'s `unpick()` (an internal precondition: `pkg` must
      already be populated before calling), which had been wrongly using
      `IllegalActionError` (a `ClientError` — maps to a 400) for something
      that's a bug in the *caller*, not bad request data. A grep of every
      `new IllegalActionError(...)` site turned up more of the same:
  - [ ] should move to `ServerError`:
    - [ ] `server/src/models/lot.ts:222` (`getMediaArray`'s invalid
          `MediaType` check) — already flagged above as removable once
          typing is complete; reclassify in the meantime, since it's
          reachable only via an untyped caller passing a bad literal, not
          via any HTTP request
    - [ ] `server/src/modules/media-server.js:171` (`storeStream`'s invalid
          `mediaType` check) — `routers/media.js` already validates
          `mediaType` against `'images'|'videos'` before any code path
          reaches `storeStream`, so this is defense against a future
          internal caller skipping that check, not end-user input
  - [ ] worth a second look (fires from a model/schema layer that doesn't
        know whether its caller was an HTTP request or internal code, so
        "client error" is only sometimes the right framing):
    - [ ] `server/src/models/app-setting.ts:60` (value/type mismatch,
          `pre('save')` hook)
    - [ ] `server/src/modules/shopify-gql.js:689` (`setShopMetafield`'s
          blank-value check) — didn't trace every call site; could be
          client- or internally-originated depending on caller
  - [ ] confirmed genuine client errors, no change needed: the 4 throws in
        `routers/media.js` (malformed upload request), `routers/lots.js:454,458`
        (state conflict triggered by a client action), the duplicate-handle
        errors in `modules/inventory-commander.js` and `lot-db-client.js:80`,
        and the invalid-ObjectId checks in `fulfillment-commander.js:57,105`
        and `shopify-orders.js:156` — all directly validate request-derived
        data at a router/request boundary
  - [ ] separately, `fulfillment-commander.js:384` conflates "package not
        found" and "package already fulfilled" into one `IllegalActionError`
        branch/message — not a `ServerError` candidate, but worth splitting
        into a `ResourceNotFoundError` + a more specific message

- [ ] Migrate config loading from SSM Parameter Store to ECS task-definition
      envars — see `Infrastructure` in `CLAUDE.md`.

- [ ] Unify the two independent on/off switches for aiBackfill functionality:
      `routers/lots.js`'s `finishScanning` now guards on config *presence*
      (`aiBackfill && aiBackfill.aggregateStateMachineArn`, gating whether the
      Step Functions aggregate execution fires), while `product-data.js`'s
      `createFetchJobIfLotNotLocked` guards on the separate
      `appSettings.isEnabled('aiBackfillEnabled')` app-setting (gating
      whether a fetch-job marker gets created). Right now an operator can
      turn one off without the other — decide whether these should share a
      single switch or whether the two-switch split is intentional (config
      presence = "is this env wired for it at all", app setting = "is the
      feature live right now"), and document the decision either way.

- [ ] Audit TS module methods (beyond `manifest-db-client.ts`'s
      `updateManifest`/`saveManifest`, fixed via `ManifestData & { _id: string }`)
      for params typed as a full `<Base>Record` when the caller actually
      crossed an HTTP/JSON boundary first — `_id`/timestamps arrive as
      strings there, not `Types.ObjectId`/`Date`, so the `*Record` type is
      lying about runtime shape at that call site. Root cause:
      `Lot.manifestId` is schema'd as plain `String` (`lot.ts:160`), not an
      `ObjectId` ref, so `routers/lots.js`'s `saveManifestForLot` hands
      `manifest-db-client.ts` a real string `_id`. Don't widen the shared
      `DataRecord`/`<Base>Record` utility itself to accommodate this — it'd
      weaken typing for the (overwhelming) majority of call sites where
      `_id` really is hydrated from Mongo. Separately: once a real manifest
      HTTP route exists, model its wire payload via a `shared/src/api/manifests.ts`
      `DTOSchema` (`_id`/`createdAt`/`updatedAt` as `z.string()`), matching
      `announcements.ts`/`counters.ts`/`lots.ts`'s existing convention —
      that's the right shape for an actual request/response body, distinct
      from this narrower in-module parameter fix.

- [ ] non-handlebars login page

- [ ] LAST!: deprecate server features that are no longer needed by the new client
  - [ ] most or all of handlebars?
  - [ ] the HTML shell `server/src/views/layouts/index.hbs` should serve the react app, not the angular scripts — confirmed actively broken as of the bstock/quick-lots/script-builder cleanup (`0cda243`): `app.js`/`app.css` already 404 since `client-legacy/` was deleted (`1572bac`), and `/build/ng-app-server-data.js`/`ng-app-server-code.js` now 404 too since `script-builder.js`'s route was removed. The SPA catch-all (`routers/index.js`'s `router.get('/{*splat}', ...)` → `main.hbs`) currently renders a non-functional page
  - [ ] after the server is typed, can remove logic or throws (and tests of such logic) that only trigger on invalid type paths (e.g., `getMediaArray` with an invalid `MediaType`)
    - [ ] throw logic in `getMediaArray` and the test of this logic


## Shared code

- [ ] add an enum for Shopify resource types (e.g., 'Product', 'Order', etc.)
- [ ] in the shared utils Shopify id functions, narrow the `type` field from string to the above enum


## Deployment & CI/CD

- This is largely backburnered for now but some work on deployment and CI/CD may still be necessary.

- [ ] wouldn't kill us to have the automated linting and tests in a gitlab-ci.yml pipeline
  - need to ensure `mongodb-memory-server` works correctly in the CI/CD environment. quoting claude: "mongodb-memory-server downloads an official MongoDB binary, which is glibc-linked. .gitlab-ci.yml's build job runs on docker:29 (Alpine/musl), so a glibc binary won't execute there and whatever job eventually runs tests in CI needs a glibc-based image instead (node:24, matching the Dockerfile's own base, would work)"

- [ ] Not a lot commander issue per se but I think Mongo 7 may be long in the tooth now. Not to mention that the local mongo is actually version 5