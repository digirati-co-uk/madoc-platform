# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased](https://github.com/digirati-co-uk/madoc-platform/compare/v2.5.0...main)

### Added

- Let project administrators remove finished or failed exports from the project’s export list after confirming.

### Changed

- Reduced memory use when building large project exports.

### Fixed

- Fixed the Annotations panel showing the same ALTO OCR text twice when a line and its text both have a region. ([MAD-1634](https://digirati.atlassian.net/browse/MAD-1634))
- Fixed the search results page showing the previous results after a second search from the site header. ([MAD-1633](https://digirati.atlassian.net/browse/MAD-1633))
- Automatically resume interrupted project exports from saved progress in the same task. Show a failure if repeated attempts make no progress.

## [v2.5.0](https://github.com/digirati-co-uk/madoc-platform/compare/v2.4.7...v2.5.0)

### Added

- Added a Standard export preview index with manifest links, approved contribution counts and short samples.
- Included source Madoc and IIIF links in Standard project exports, plus canvas dimensions for scaling contribution regions.
- Added anonymous site analytics (NS-86)
- Preserved additional IIIF manifest and canvas properties through import and export, and added storage and administration of embedded and remote annotation pages. ([MAD-1527](https://digirati.atlassian.net/browse/MAD-1527), [MAD-1528](https://digirati.atlassian.net/browse/MAD-1528))
- Added imported annotations to the Madoc viewer on project and standalone manifest pages, with region highlighting and zoom controls.
- Added annotation plaintext to transcriptions, search and capture-model prefilling, and displayed plaintext `seeAlso` resources as viewer transcriptions.
- Added source-property restoration for existing manifests and a global-administrator-only backfill across all sites from System status, with progress and failure reporting.
- Added draft canvas release on My work and admin unassignment in the canvas Assign dialog so another volunteer can claim the canvas. ([NS-94](https://digirati.atlassian.net/browse/NS-94))
- Added named project reviewer pools and assigned reviews for the same manifest to one reviewer by default in manifest-claim projects. ([MAD-1541](https://digirati.atlassian.net/browse/MAD-1541), [MAD-1538](https://digirati.atlassian.net/browse/MAD-1538))

### Changed

- Unified site and project settings in searchable panels with grouped contribution controls and read-only template locks. Specialist pages are listed under Settings in the admin sidebar. Each panel keeps its unsaved edits as admins navigate. Project settings show which values differ from the site defaults and can restore inheritance field by field. ([MAD-1618](https://digirati.atlassian.net/browse/MAD-1618))
- Refreshed System status with migration and restart selectors, grouped service cards and access to each process instance's logs.
- Combined slow-request statistics across server instances and added route search, sorting and reporting-instance details.
- Made early whole-manifest submission opt-in. Contributors can confirm submission or continue working, and completed manifests still submit automatically. ([MAD-1609](https://digirati.atlassian.net/browse/MAD-1609))
- Added a Clear all filters button to Typesense search. It keeps the search text and scope and resets pagination. ([MAD-1614](https://digirati.atlassian.net/browse/MAD-1614))

### Fixed

- Report selected manifest and canvas counts separately from whole-project totals in Standard exports.
- Return a 404 and show a missing-collection message when an admin collection URL points to a manifest or missing collection.
- Distinguish imported annotation page removal controls by source when pages share a title.
- Set the HTML document language from the active display language.
- Prevent narrow-screen overflow in project statistics, project grids and canvas navigation.
- Show image crops for nested box regions in the inline review panel.
- Refresh the signed-in view when returning to a tab after signing in or out elsewhere.
- Reject stale sessions for missing or inactive users on admin pages and allow signing in again.
- Let editors remove or restore the breadcrumbs and visible title independently on custom pages. ([MAD-1591](https://digirati.atlassian.net/browse/MAD-1591), [MAD-1558](https://digirati.atlassian.net/browse/MAD-1558))
- Fixed project collection listings showing a single manifest as a collection. Collection administration also rejects manifest IDs. ([MAD-1604](https://digirati.atlassian.net/browse/MAD-1604))
- Shortened oversized IIIF metadata during import and showed a warning while allowing the import to complete. ([MAD-1583](https://digirati.atlassian.net/browse/MAD-1583))
- Fixed navigation and reloads on later pages of manifest import history. ([MAD-1601](https://digirati.atlassian.net/browse/MAD-1601))
- Enforced the project’s review lock on the submitted canvas while keeping other canvases in the manifest available. ([MAD-1605](https://digirati.atlassian.net/browse/MAD-1605))
- Fixed the Show and Hide manifests labels on the standard and tabular reviewer dashboards. ([MAD-1615](https://digirati.atlassian.net/browse/MAD-1615))
- Preserved the original author’s byline when another administrator edits a project update. ([MAD-1549](https://digirati.atlassian.net/browse/MAD-1549))
- Sorted project contributor statistics by completed submissions, highest first, with a stable order for ties. ([MAD-1552](https://digirati.atlassian.net/browse/MAD-1552))
- [NS-30](https://digirati.atlassian.net/browse/NS-30) Fix saving the default capture field type, including fields registered while the editor is open ([d262a9c0](https://github.com/digirati-co-uk/madoc-platform/commit/d262a9c0)).
- Fixed the H1 editor’s horizontal alignment label and made background images visible without enabling full width. ([MAD-1600](https://digirati.atlassian.net/browse/MAD-1600))
- Clarified the registration CAPTCHA prompt in English, Dutch and Welsh. ([MAD-1616](https://digirati.atlassian.net/browse/MAD-1616))
- Used the configured display language on single-language sites, including the page-block editor default, and hid the language switcher when there is no choice. ([MAD-1611](https://digirati.atlassian.net/browse/MAD-1611))
- [NS-10](https://digirati.atlassian.net/browse/NS-10) Allow updating transcription instructions and descriptions ([512549af](https://github.com/digirati-co-uk/madoc-platform/commit/512549af)).
- Kept the progress bar and action button aligned across project grid cards with different description lengths. ([MAD-1603](https://digirati.atlassian.net/browse/MAD-1603))
- Fixed the capture model editor freezing or crashing when dropdown options contain repeated values, including repeated blank lines.
- Explained missing required fields or regions, cleared removed nested entries, and restored region previews on compatible IIIF services without tile metadata. ([MAD-1597](https://digirati.atlassian.net/browse/MAD-1597))
- NS-92: Fixed duplicate capture model field labels and descriptions in the simple review panel for models with nested entities, preserving read-only field region details and crop previews.
- Fixed the admin Media icon’s contrast on light and dark sidebar accents. ([MAD-1613](https://digirati.atlassian.net/browse/MAD-1613))
- Wrapped long contributor lists and names inside the project contributors block to prevent horizontal scrolling. ([MAD-1619](https://digirati.atlassian.net/browse/MAD-1619))

### Added

- [NS-30](https://digirati.atlassian.net/browse/NS-30) Add guided capture formats with visible templates, automatic separators, examples and custom patterns ([25ad5527](https://github.com/digirati-co-uk/madoc-platform/commit/25ad5527)).
- [NS-73](https://digirati.atlassian.net/browse/NS-73) [NS-78](https://digirati.atlassian.net/browse/NS-78) Show CSV export previews as tables with sticky headers and a 100-row preview limit ([dade49bb](https://github.com/digirati-co-uk/madoc-platform/commit/dade49bb)).
- [NS-30](https://digirati.atlassian.net/browse/NS-30) Add numeric, time and date-time formats to capture text fields ([90623bc2](https://github.com/digirati-co-uk/madoc-platform/commit/90623bc2)).
- [NS-49](https://digirati.atlassian.net/browse/NS-49) Allow bounded approved-contribution corrections with preserved attribution and search refresh ([56fb805c](https://github.com/digirati-co-uk/madoc-platform/commit/56fb805c)).
- [NS-53](https://digirati.atlassian.net/browse/NS-53) Add a paginated crowdsourcing overview with status filters, sorting and cached canvas counts ([c3a9bbb0](https://github.com/digirati-co-uk/madoc-platform/commit/c3a9bbb0)).
- [NS-73](https://digirati.atlassian.net/browse/NS-73) Add contributions CSV per manifest with resilient partial ZIP exports ([3b55501d](https://github.com/digirati-co-uk/madoc-platform/commit/3b55501d)).
- [NS-78](https://digirati.atlassian.net/browse/NS-78) Add manifest CSV preview and download for a selected project ([3b55501d](https://github.com/digirati-co-uk/madoc-platform/commit/3b55501d)).
- Added anonymous site analytics (NS-86)
- Accepted remote annotation pages that omit empty `items` arrays, including Wellcome manifests, and isolated malformed embedded pages so they do not fail the resource import.
- Preserved local annotation edits and removals during backfill, retained Presentation 2 extension properties and transcription text, and enforced publication restrictions when displaying imported annotations and plaintext.
- NS-93: fixed CSS and styling issues from continued Tailwind migration

## [v2.4.7](https://github.com/digirati-co-uk/madoc-platform/compare/v2.4.6...v2.4.7)

### Fixed

- Fixed `translations/en/madoc.json` being invalid JSON (since v2.4.1), which made the admin localisation screen silently discard saved translations in the default namespace.
- Made development-mode saving of missing translation keys write the file atomically, so concurrent server workers can no longer corrupt it.
- Fixed collection metadata not appearing in the site sidebar when metadata display configuration was not loaded.

## [v2.4.6](https://github.com/digirati-co-uk/madoc-platform/compare/v2.4.5...v2.4.6)

### Changed

- Excluded locally generated diagnostic reports from source control.
- Defaulted to two to four server workers with 768 MiB memory recycling, readiness checks, graceful request draining and smaller per-worker database pools; kept two queue workers by default.

### Fixed

- Fixed growing extension registrations and retained API clients, including cleanup after failed requests and automation.
- Released CSV target caches after each export and expired cached project field ordering.
- Prevented plugin route wrappers from accumulating across repeated server renders.
- Bounded API debug history to the latest 200 requests.
- Stopped task polling after a failed request instead of retaining an idle polling timer.
- Stopped server API requests from retrying gateway 502 responses indefinitely.
- Cancelled API work when clients disconnect and bounded non-streaming server API requests to 90 seconds.
- Released server-rendered API clients, query caches and stylesheets; aborted disconnected or timed-out renders and their prefetch requests.
- Kept login signing keys consistent across workers during cold startup, legacy key conversion and invalid-key repair.
- Reported user lookup database failures instead of rendering authenticated users as logged out.
- Reused the active transaction when loading stored revisions and bounded database connection waits to prevent pool starvation.
- Closed migration database pools after startup migrations finish or fail.

### Added

- Added repeatable diagnostics for API and server-rendering resource lifetimes.

## [v2.4.5](https://github.com/digirati-co-uk/madoc-platform/compare/v2.4.4...v2.4.5)

### Added

- Added French translations #899

## [v2.4.4](https://github.com/digirati-co-uk/madoc-platform/compare/v2.4.3...v2.4.4)

### Fixed

- Fix for project updates schema (v2)

## [v2.4.3](https://github.com/digirati-co-uk/madoc-platform/compare/v2.4.2...v2.4.3)

### Fixed

- Fix for project updates schema

## [v2.4.2](https://github.com/digirati-co-uk/madoc-platform/compare/v2.4.1...v2.4.2)

### Fixed

- Fix for checkboxes on capture models not being saved correctly

## [v2.4.1](https://github.com/digirati-co-uk/madoc-platform/compare/v2.4.0...v2.4.1)

### Added

- Added support for resizing the capture model sidebar on Manifest projects (MAD-1587)
- Added an optional "Save for later" button beside Submit on contribution pages.
- Added a configurable site accent colour across site and administration controls, navigation, and search. ([MAD-1571](https://digirati.atlassian.net/browse/MAD-1571))
- Added settings to open links in new tabs for HTML and Markdown blocks, project updates, and footer links. ([MAD-1588](https://digirati.atlassian.net/browse/MAD-1588))
- Added cell-range copy/paste controls to the tabular editor, including paste into a single selected cell and brief success or failure feedback.
- Added tabular image-alignment controls for nudging the grid and adjusting its left and right edges.

### Changed

- Improved Manifest model canvas navigation at narrow widths and added canvas selection and previous/next controls to Manifest review.
- Improved capture-model submission and review previews, including clearer field layouts and linked autocomplete values.
- Made search facet labels easier to read and hid facet groups with no available options. ([MAD-1589](https://digirati.atlassian.net/browse/MAD-1589))

### Fixed

- Kept working drafts available after saving and applied the configured short and long contribution expiry times correctly. ([MAD-1586](https://digirati.atlassian.net/browse/MAD-1586))
- Fixed tabular CSV exports to include the complete column set and preserve blank rows.
- Fixed tabular cell annotations so published selectors follow the saved image alignment, including older tabular models.
- Fixed tabular alignment and row tracking when nudging or changing canvas zoom.
- Fixed capture-model revision updates that could lose nested properties or move fields out of order.

<!--

### Added

### Changed

### Fixed

### Removed

-->

## [v2.4.0](https://github.com/digirati-co-uk/madoc-platform/compare/v2.3.2...v2.4.0)

### Added

- Added JSON import/export for project configuration, safely merging imported settings while preserving protected project values. ([MAD-1531](https://digirati.atlassian.net/browse/MAD-1531))
- Added configurable, keyboard-accessible resizing for contribution, preview, review, and tabular editor panels. ([MAD-1535](https://digirati.atlassian.net/browse/MAD-1535))
- Added image rotation to contribution previews and review screens, with a clear rotated mode and reset option. ([MAD-1556](https://digirati.atlassian.net/browse/MAD-1556))
- Added administrator-managed project search tabs, configurable facets, resource filters, result counts, grid/list views, thumbnails, and optional infinite scrolling.
- Added import/export for global and site settings, and preserved the correct type when exported project templates are imported again.
- Added "Open in Theseus" access for collections and improved its availability across project resources, with an option to hide the action.

### Changed

- Improved project updates with optional titles, formatted content, edit/preview modes, administrator editing and deletion, and immediate on-page refreshes. ([MAD-1549](https://digirati.atlassian.net/browse/MAD-1549))
- Improved collection and manifest imports with automatic retries, clearer progress and failure totals, status filtering, pagination, and re-importing failed manifests. ([MAD-1555](https://digirati.atlassian.net/browse/MAD-1555))
- Refined project search so autocomplete, results, and resource links stay within the current project, with improved project and metadata filtering. ([NS-48](https://digirati.atlassian.net/browse/NS-48))
- Increased the permitted tabular heading length and improved column-description tooltips for mouse and keyboard users. ([MTDP-73](https://digirati.atlassian.net/browse/MTDP-73))
- Changed the Personal Notes action to use a clearer pencil icon. ([MAD-1577](https://digirati.atlassian.net/browse/MAD-1577))
- Updated the review dashboard to open the newer review listing by default.
- Improved search indexing reliability so results stay aligned with project, collection, and resource changes.
- Improved translation refreshing across site, account, and administration pages, and updated the English, Welsh, and Dutch catalogues.
- Developer improvements covering platform maintenance, automated checks, deployment previews, migrations, generated configuration, and internal guidance.

### Fixed

- Improved canvas and manifest status bars with shared status mapping, clearer submitted/completed/in-progress colours, and support for changes-requested tasks. ([MAD-1548](https://digirati.atlassian.net/browse/MAD-1548))
- Fixed contributor task statuses after a reviewer requests changes, ensuring work is shown as requiring further action rather than completed. ([MAD-1553](https://digirati.atlassian.net/browse/MAD-1553))
- Fixed capture-model editing issues including fields losing focus after the first character, optional-region validation, missing field headings, and autocomplete placeholder handling. ([MAD-1570](https://digirati.atlassian.net/browse/MAD-1570))
- Fixed HTML and Markdown block editing, including support for adding links and more reliable editor loading. ([MAD-1574](https://digirati.atlassian.net/browse/MAD-1574))
- Fixed spacer and divider rendering across configurable pages. ([MAD-1576](https://digirati.atlassian.net/browse/MAD-1576))
- Fixed themed headers showing a duplicate site title, including when language-specific themes are used. ([NS-83](https://digirati.atlassian.net/browse/NS-83))
- Fixed site identification on account pages, preventing the wrong site session or configuration from being used. ([NS-84](https://digirati.atlassian.net/browse/NS-84))
- Fixed activity-feed links and external-client access.
- Fixed manifest model previews not showing the total page count.
- Fixed external links on footer logos.
- Fixed the IIIF Browser integration and refreshed its user-facing labels.

## [v2.3.3](https://github.com/digirati-co-uk/madoc-platform/compare/v2.3.2...v2.3.3)

### Fixed

- Bug with project templates no longer working

## [v2.3.2](https://github.com/digirati-co-uk/madoc-platform/compare/v2.3.1...v2.3.2)

### Added

- Added collection import warnings showing imported versus expected manifest counts, including warning states when manifest imports stop before completing.

### Changed

- Improved project collection availability filtering and canvas/manifest status bars with shared status mapping, clearer submitted/completed/in-progress colours, and project-scoped "Show available" controls. ([MAD-1548](https://digirati.atlassian.net/browse/MAD-1548))

### Fixed

- Fixed themed site headers so the default site title is hidden when a theme-provided header is configured. ([NS-83](https://digirati.atlassian.net/browse/NS-83))

## [v2.3.1](https://github.com/digirati-co-uk/madoc-platform/compare/v2.3.0...v2.3.1)

### Added

- Added isolated account authentication routes and frontend bundle for non-public sites, covering login, registration, forgot password, reset password, activation, logout, and account entry redirects. (MAD-1534)
- Added collection-import task feedback showing imported versus expected manifest counts, with warning states for stopped or incomplete manifest imports. (NS-82)

### Changed

- Improved project and site configuration merging so nested option groups are preserved when configurations are saved, resolved, or migrated. (MAD-1544)
- Ordered tabular project CSV, contribution CSV, and canvas model exports by the saved tabular template column order.
- Updated tabular project setup so zoom-tracking defaults follow the setup wizard value, including when zoom tracking is disabled.
- Removed the extra "Create new project using this template" link from project admin pages to make the duplicate project flow clearer.

### Fixed

- Fixed HTML page block creation after dependency updates by deduping ProseMirror gapcursor modules in frontend Vite builds. (MAD-1543)
- Fixed localisation language preference updates failing with configurator conflicts by adding resilient config loading/saving with legacy fallback. (MAD-1542)
- Fixed non-public site redirects so unauthenticated users are sent through the account routes with safe relative redirect targets. (MAD-1534)
- Fixed project configuration regressions around generated PDF options and post-submission random-manifest behavior. (MAD-1544)
- Fixed duplicated project creation so new projects preserve the source project configuration and annotation style.
- Fixed tabular review flags not appearing or persisting in review mode, and kept approval blocking in sync with the latest revision data.
- Fixed a tabular save regression that pruned filtered or blank rows and shifted cell flag indexes before save.
- Fixed tabular export output so empty tabular rows are omitted, tabular system fields are present in copied templates, and flag/note data remains aligned with row and column order.
- Fixed canvas model exports for tabular projects so project IDs resolve correctly and exported row fields follow tabular column order.
- Fixed tabular project wizard back-button behavior in development and removed noisy console alerts from that flow.
- Fixed local Docker development setup mounting the old `yarn.lock` path instead of `pnpm-lock.yaml`.

## [v2.3.0](https://github.com/digirati-co-uk/madoc-platform/compare/v2.2.11...v2.3.0)

<!--

### Added

### Changed

### Fixed

### Removed

-->

### Added

- Added a new `tabular-project` template with a guided setup wizard for project details, contributor settings, model design, cast-a-net grid alignment, preview, and completion.
- Added a tabular contributor and review experience with split-view canvas/table editing, full-table mode, reference-image row tracking, flagged-cell panels, and flagged-cell counts in review lists.
- Added per-cell tabular flagging with comments, reviewer note conversion, and new dropdown, date, and read-only tabular column types.
- Added Typesense-backed site search with instant results, metadata facets, global-search autocomplete, and an admin playground for validating the live index.
- Added a global BullMQ queue inspector with live queue counts, sampled jobs, PM2 worker visibility, ETA tracking, and actions to resume the queue or cancel queued search-index work.
- Added a new `config-service` Node service with scoped configuration APIs, schema validation, version history, Docker support, and tests.
- Added project-template import from URL, URN, or uploaded JSON, plus duplicate and shareable tabular setup flows.
- Added image upload support in markdown page blocks.
- Added back the SVG site theme.
- Added a `trusted-user` site role for reviewer assignment and protected profile visibility workflows.
- Added a public site root IIIF collection endpoint and `madoc:id` fields in exported IIIF collections, manifests, and canvases.
- Added optional debug timing output for JSON/API responses and source manifest builds when debug mode is requested.

### Changed

- Upgraded core frontend and tooling dependencies across `madoc-ts` (including React 19, React Router 7, TypeScript/ESLint/Storybook updates, and related package migrations).
- Replaced deprecated drag/drop and select dependencies with maintained alternatives.
- Reworked tabular project creation into a validated setup workflow and improved admin project pages with better setup summaries, duplicate flows, and clearer configuration help text.
- Changed tabular contribution and review lifecycles to support clearer draft and continue-working states, in-context reviewer corrections, and unresolved-flag handoff to human review.
- Changed search indexing to a Typesense-first pipeline with richer manifest and canvas documents, while site search now falls back to the legacy UI when Typesense is disabled or unavailable.
- Changed full reindex behavior to clear older top-level search-index tasks before queueing a fresh run.
- Updated internal request routing, subrequest handling, SSR, and static-page rendering to use in-process requests and a shared streamed document renderer.
- Improved IIIF export compatibility so collections serialize as collections, collection items use the correct routes, source canvas IDs are preserved where available, and exported manifests return better CORS headers.
- Public collection browsing now defaults to published-only items, while admins can explicitly request unpublished results.
- Replaced the legacy HTML editor with a newer rich-text editor and improved inline capture-model editing for nested content.
- Mirador pages now load via the hosted Mirador embed instead of the old bundled viewer.
- Updated Docker, CI, and PM2 runtime configuration to support dependency changes and the new config service build.

### Fixed

- Fixed site collections and collection APIs exposing unpublished manifests to public users.
- Fixed metadata facet editor drag-and-drop behavior after the dependency migration.
- Fixed autocomplete integration issues, including stale cached entity suggestions and user autocomplete selection/reset behavior.
- Fixed project page download and file preview behavior.
- Fixed personal notes rendering and save-state flicker.
- Fixed markdown block editing and rendering after the React 19 migration.
- Fixed box and polygon selector behavior, including drawing and editing stability, marker styling, and region editing flow.
- Fixed atlas and viewer resize handling so canvas position and zoom are preserved more reliably while resizing or editing.
- Fixed logout so it clears all site-scoped JWT cookies and only allows safe relative redirects.
- Fixed API authentication, service-token signing, and expired-token refresh behavior after the crypto-stack upgrade.
- Fixed tabular approval so submissions with unresolved flagged cells cannot be approved.
- Fixed tabular row and flag persistence, export sanitization, and historical flag compatibility so flags and comments stay aligned across row edits, old payloads, and CSV exports.
- Fixed tabular editor and review UX issues including keyboard navigation, copy/paste, layout and sidebar behavior, fullscreen table handling, leave-page warnings, and row/column interaction glitches.
- Fixed cast-a-net alignment issues including initial load failures, drag/resize edge cases, overlap problems, zoom-tracking drift, and post-edit synchronization.
- Fixed search cleanup so unpublished manifests and canvases are removed from Typesense results instead of lingering as stale hits.
- Fixed IIIF export and embed access with improved serialization compatibility and private-network-friendly CORS responses.
- Fixed dependency compatibility regressions from the upgrade work (including `react-is` and lockfile issues).

## [v2.2.11](https://github.com/digirati-co-uk/madoc-platform/compare/v2.2.10...v2.2.11)

<!--

### Added

### Changed

### Fixed

### Removed

-->

### Changed

- Improved edit mode slot & block styles (MAD-1055)
- CSV exports to include original Manifest/Canvas URI (MAD-1530)
- Replaced Global -> All Users table with Tanstack table and added sorting & filtering (MAD-955)
- Admin interface: Content labelling and content readability improvements (MAD-1466)

### Fixed

- Typo in review dashboard 'changed' to 'change' (MAD-1472)
- Fixed unpublished manifests can still be reached using Google/Bing/etc (MAD-1054)
- Fixed CORS for annotation pages

### Added

- Added "Open in Theseus" link to Manifests

## [v2.2.10](https://github.com/digirati-co-uk/madoc-platform/compare/v2.2.9...v2.2.10)

### Added

- Added button to exclude all manifests from preview collection
- Added button to delete all contributions on a Manifest to hard-reset it (NS-67)
- Added filter by status option to review list table (MAD-1320)
- Added column resizing on review list table (MAD-1321)

### Changed

- Reviews can now publish to the projects curated feed (NS-60)
- Admin pages now use enhanced pagination
- Lazy loading canvas plaintext requests to avoid slow down on larger projects

### Fixed

- Fixed URL encoding of IIIF Collections and Manifests (NS-74)
- Fixed logic when unassigning a user from a Manifest task to also mark associated tasks and reviews as unassigned (NS-67)

## [v2.2.9](https://github.com/digirati-co-uk/madoc-platform/compare/v2.2.8...v2.2.9)

### Added

- Added improvements to pagination component, page selection dropdown (NS-68)
- Improved the deletion of all contributions by admin users (NS-76)
- Improved detection of "Max contributors" by filtering invalid tasks (NS-76)
- User email validation and migration to delete invalid users (NS-77)
- Added captcha with proof-of-work to registration page to deter spam (NS-77)
- Added method to manually mark an export as done and generate a zip (NS-75)

## [v2.2.8](https://github.com/digirati-co-uk/madoc-platform/compare/v2.2.7...v2.2.8)

### Added

- Added back in the Basic Google Analytics page block (NS-45) (NS-54)
- Added config option to continue contributions to another manifest after submission (MAD-1514)
- Added manifest and canvas labels on CSV export (MAD-1420)

### Fixed

- Fixed block editor button 'saved' instead of 'save' (MAD-1475)
- Fixed marking canvas as incomplete not marking manifest as incomplete (MAD-1516)
- Fixed CORS errors in embed item block

## [v2.2.7](https://github.com/digirati-co-uk/madoc-platform/compare/v2.2.6...v2.2.7)

### Added

- New button to filter manifest tasks from reviews (NS-66)
- Stale-while-revalidate memory cache and uses it for slow project queries
- Adds a new request trace and in-memory store of the slowest requests. (avg, max, count)

(note: The request trace be disabled with the environment variable flag: `DISABLE_SLOW_REQUEST_TRACKING=true`)

### Changed

- Disables server-side rendering on the 2 review/task pages.

## [v2.2.6](https://github.com/digirati-co-uk/madoc-platform/compare/v2.2.5...v2.2.6)

### Added

- New button to filter manifest tasks from reviews (NS-66)

### Fixed

- Fixed bug with large projects and adding content (NS-61)
- Fixed bug with filtering out Manifests/Collections when adding content to projects (NS-61)

## [v2.2.5](https://github.com/digirati-co-uk/madoc-platform/compare/v2.2.4...v2.2.5) - 22/05/2024

### Fixed

- Project feedback not working for all users
- Fixed model root bug with empty submissions (NS-62)
- Fixing paging issue when hiding completed Manifests (NS-59)

## [v2.2.4](https://github.com/digirati-co-uk/madoc-platform/compare/v2.2.3...v2.2.4) - 14/05/2024

### Fixed

- Adding Manifests to projects with large amounts of content
- Fixed status of Manifest task after submission
- Fixed "Hide completed" on very large collections

## [v2.2.3](https://github.com/digirati-co-uk/madoc-platform/compare/v2.2.2...v2.2.3) - 13/05/2024

### Added

- Added "line mode" on SVG selector
- Added "line box mode" on SVG selector
- Added "Circle" shape on SVG selector (40 points)
- New "cut" cursor when holding Shift on SVG selector
- Max height on search facets + scroll
- Added "Delete all manifests" to Delete Collection page (MAD-1461)
- Added a way to filter out Sites from the site list using `[archived]` in the site title. (MAD-1270)
- Added 2 new buttons to submissions in progress "Manually put into review" and "View submission" (MAD-1467)
- Added "Assignee" filtering to Review dashboard (MAD-1320)
- Added "Status" filtering to Review Dashboard (MAD-1320)
- Added "Clear filters" to Review Dashboard (MAD-1320)
- Added page block options to "Collection Filter Options" on project collections (MAD-1281)
- Added link to reviews from "Crowdsourcing" tab in project admin (MAD-1468)
- Added better links to and from register and login pages (NS-56)
- Added more information to system status page (NS-43)
- Added display names for React Contexts for better debugging
- Added new "Grid view" for projects, enabled in page blocks

### Fixed

- Fixed Atlas Viewer / Canvas Panel memory leak when browsing canvases
- Fixed bug with Polygon selector and not being able to drag a box to select points
- Fixed bug when selecting a polygon from the sidebar
- Fixed broken images on SVG cropped selector
- Fixed bug with maxOverZoom
- Fixed bug with refreshing task list
- Fixed server rendering (notification count, footer slot)
- Fixed registrations with an invitation on sites without registrations enabled (MAD-1388)
- Fixed tooltips on Manifest granularity project (MAD-1434)
- Fixed Locale name in heading (MAD-1152)
- Fixed token refreshing
- Fixed activity stream pagination (NS-52)
- Fixed visibility of selectors in document panel
- Fixed bug with max contributors (NS-57)
- Fixed visual bugs with Review Dashboard

### Changed

- Add short descriptions for admin Search & Metadata actions + correct site config. page titles (MAD-1466)
- Changed Default site-wide project configuration to use new form (MAD-1438)
- Made "Go to site" link a button on project admin (MAD-1465)
- Changed ordering of Manifest listing - newest first (MAD-1391)
- Changed notification refetch to every 15 minutes, instead of 2 minutes.
- Labels on Canvas navigation on a Manifest granularity project (MAD-1429)
- Changed size of document panel labels
- Made default annotation styles more visible for annotations panel (MAD-1362)
- Changed memory on individual Madoc services to better fit typical use.
- Updated `polygon-editor` to v0.0.2
- Updated `@iiif/vault` and `@iiif/vault-helpers` to `@iiif/helpers`
- Updated `@iiif/presentation-3` types to v2.x
- Updated `@atlas-viewer/atlas` to v2.x
- Updated `react-iiif-vault` to v1.x

## [v2.2.2](https://github.com/digirati-co-uk/madoc-platform/compare/v2.2.1...2.2.2)

### Added

- New descriptions and ordering for project templates (MAD-1428)
- New "Duplicate project" action on projects

### Fixed

- Fixed styling for Simple HTML Block (reset by tailwind / MAD-1449)
- Fixed incorrect button label on Manifest page (MAD-1447)
- Fixed blocking of project contribution in Manifest Granularity (MAD-1447)
- Fixed bug with correcting submissions when there are multiple choices (MAD-1453)
- Fixed project dashboard default option (MAD-1452)
- Fixed labeling of "Export project"

### Removed

- Removed config option `projectPageOptions.reviewerDashboard` (MAD-1452)

## [v2.2.1](https://github.com/digirati-co-uk/madoc-platform/compare/v2.2.0...v2.2.1)

### Added

- Experimental "Polygon" selector for capture models

### Fixed

- Fixed bug with manifest granularity capture models not appearing

### Removed

- Temporary removal of "Universal Viewer" page block

## [v2.2.0](https://github.com/digirati-co-uk/madoc-platform/compare/v2.1.4...v2.2.0)

[Full Release notes](https://docs.madoc.io/releases/v2.2)

### Overview

- User profiles + user data
- Project members
- Project feedback
- Project updates
- New project page blocks
- Site terms and conditions
- Configurable auto-complete
- IIIF Viewer changes
- Review dashboard
- Local Autosave
- Page block translations
- Technical changes

### Added

- New "custom auto-complete" configurations for external APIs (MAD-1408)
- New configuration to allow model field descriptions to be displayed as tooltips (MAD-1329)
- IIIF Collection endpoint for Madoc Collections (MAD-1407)
- New User preferences + profile options
- New customisable "Terms" page that users can accept
- Term API configuration admin interface
- Added TailwindCSS to the project
- Model fields can be dependent on each-others values

### Fixed

- Manifest canvas model now allows rotation (MAD-1425)
- Scroll on large field lists (MAD-1323)
- New cron-job to restart the queue at 3am every day (local to the server)

## [v2.1.4](https://github.com/digirati-co-uk/madoc-platform/compare/v2.1.3...v2.1.4)

### Fixes

- Metadata disappearing
- Check if max contributors includes current user (NS-31)
- Autocomplete display in sidebar (NS-29)
- Missing model translations (NS-36)
- Tags on capture model page (NS-37)
- Dropdown overflow bug
- Bug with deleting all contributions (MAD-1293)

## [v2.1.3](https://github.com/digirati-co-uk/madoc-platform/compare/v2.1.2...v2.1.3)

### Added

- Multi-lingual page blocks (NS-32)
- Added block customisations to Project header

### Fixed

- Fix bug when importing Manifests with long labels (NS-29)
- Fixed saving issue (MAD-1405)
- Fixed error on Review dashboard (MAD-1405)
- Fixed error for empty submission (MAD-1403)

## [v2.1.2](https://github.com/digirati-co-uk/madoc-platform/compare/v2.1.1...v2.1.2)

Hotfix release for submissions in progress.

### Fixed

- Fixed bug with save for later

## [v2.1.1](https://github.com/digirati-co-uk/madoc-platform/compare/v2.1.0...v2.1.1)

### Fixed

- Fixed bug with single line transcriptions in preview mode (NS-11)
- Fixed review screen resizer min width from 400px to 200px (NS-22)
- Fixed contributor buttons not following project config in collection (NS-23)
- Fixed missing translations in editor (NS-20)
- Fixed rejecting a submission sometimes removes accepted annotations (MAD-1315)
- Fixed allow multiple submissions when max contributions reached (MAD-1226)
- Fixed not able to add or update annotation styles (MAD-1222)
- Fixed allow empty search (MAD-1342)
- Fixed drafts not loading for manifest model (MAD-1316)
- Fixed 'View contributions' on manifest button taking user to empty task list
- Fixed review page not showing a manifest preview for manifest tasks and showing manifest title in 'canvas' column
- Fix manifest model showing as editable for a submitted and approved manifest task
- Fixed and updated `ManifestActions` and `ManifestUserNotifications` to allow the user to continue submissions, add another and view a completed
- Fixed only admins being able to review tasks, hide review actions if cant review (NS-17)
- Fixed autocomplete crashing (NS-28)
- Fixed infinite requests if no data when using infinite query
- Fixed pre-process IIIF Manifest metadata and descriptive fields for validity - 3000 character max (MAD-1379)
- Fixed regex on search snippet removing 'n' instead of '\n' MAD-1386
- Fixed importing multiple manifests breaks preview (MAD-1387)
- Fixed nested fields not showing up in document panel (NS-25)

### Added

- Added new "webhook" data model (no usages yet)
- Added more options to the footer grid block and nested fields (NS-14)
- Added notification for rejected submission and added view for rejected in contributions panel (MAD-1315)
- Ability to add custom nav items to the Global Menu block
- Added option item description to autocomplete (NS-26)
- Added required fields in capture model (MAD-211)
- Added ability to update manifest thumbnail (MAD-1314)
- Added not found pages for canvas, manifest, project and collection (MAD-1123)
- Added max number option for allowMultiple fields in capture model
- Added new Configuration page for projects (MAD-1365)

### Changed

- Changed language on user dash from 'reviews' to 'review tasks' to differentiate between the two
- Improved 'delete all contributions' by deleting all user tasks as well as capture model
- Changed the project heading block to contain optional image and start contributing button
- Added max number option for allowMultiple fields in capture model

### Changed

- Changed language on user dash from 'reviews' to 'review tasks' to differentiate between the two
- Improved 'delete all contributions' by deleting all user tasks as well as capture model

## [v2.1.0](https://github.com/digirati-co-uk/madoc-platform/compare/v2.0.8...v2.1.0)

This is a larger release and include changes to bring Madoc inline with Canvas Panel and Manifest Editor, and
supports a wider range of IIIF resources as a result.

- **🚀 Faster** - Smaller bundles and quicker page loads
- **✨ New Capture Model API** - Rewritten and simplified this will ensure any further development all happens in the same
  repository. There is a migration step, but it will also migrate on the fly as you go, so no changes required. Once we
  have verified everyone has migrated, we will remove the old service.
- **📦 New page blocks** - Lots of new page blocks have been added and extra customisation to existing ones
- **🎨 New theme options** - There are lots of new ways to customise Madoc headers/footers with page blocks or remote URLs
- **⚡️ Canvas Panel** - Madoc now uses Canvas Panel to render resources and will continue updating to view new types of
  IIIF resources while adding annotation support along the way

### Fixed

- Fixed creation of `GlobalHeader` page block slot (with `none` as the context)
- Fixed bug with loading canvases where annotations did not match the source canvas ID
- Fixed various SSR related bugs
- Fixed React key error on i18n configuration page
- Fixed bug with viewing IIIF media items
- Fixed bug where Capture model previewing in the backend would not refresh correctly
- Fixed bug where space-bar could not be used if region had not been confirmed in capture model editor
- Fixed bug with first entity selector not being revised correctly (and not saving)
- Fixed bug with capture model selectors self-referencing after being cloned
- Fixed bug with `hydrateCaptureModel` helper producing invalid entities
- Fixed missing labels when viewing "Document" in sidebar
- Fixed incorrect selector shown in "Preview" modal and "Document" sidebar.
- Fixed bug with success modal popup not always showing
- Fixed metadata page re-flowing issues on Manifest/Canvas pages
- Fixed z-index issue with the notification window being occluded
- Fixed task loading bug (incorrect cache key)
- Fixed SSR bugs relating to global header, footer and static pages (e.g. homepage)
- Fixed messaging when "Maximum number of contributors reached" instead of "This image is complete"
- Fixed z-index issue with manifest item filter
- Fixed styling of continue contributions block
- Fixed text overflow styling on review dashboard
- Fixed bug where you could not delete a project if the capture model had already been deleted
- Fixed missing structure in project export
- Fixed bug where some empty annotations were exported
- Fixed annotation format when exporting Presentation 3 Manifest (OA -> W3C)
- Fixed bug with read-only annotations disappearing
- Fixed message "login to contribute" on published projects
- Fixed notification showing on document panel when panel is empty
- Fixed bug where "choice" was not reset after making a submission
- Fixed manifest thumbnail bug where it sometimes skipped first canvas
- Fixed bug with "Start contributing" returning invalid results
- Fixed bug with "Max contributors" if user had already started working
- Fixed "Maximise window" to avoid cutting off the top section of the header
- Fixed firefox bug where "Define window" button was disabled if selector required
- Fixed Annotation styled hidden by default
- Fixed some fields showing in submission if empty
- Fixed email links sometimes not working in email clients - with option link to paste

### Added

- Remote header and footer support in themes [@todo provide docs]
- New Capture Model database within Madoc (previously external API)
  - Migration process integrated into Admin
  - Uses different API endpoint `/api/crowdsourcing` -> `/api/madoc/crowdsourcing`
- Added `iiif-builder` [IIIF Builder](https://github.com/IIIF-Commons/iiif-builder) from IIIF Commons
- New `CAPTURE_MODEL_API_MIGRATED` environment variable to avoid extra calls to old Capture Model API.
- Added `CanvasExplorer` capture model field type (editorial only) for selecting canvases within a Manifest context
- Added new page to Canvas admin page to see JSON representation
- Added "Download JSON" button to edit translation page in Admin
- Added support for import "remote" project templates from URL [@todo documentation / button in UI]
- New and Missing translations [@todo list]
- Added floating option to canvas status bar (green/orange/blue) styling option
- Added "Untitled" label for capture model entities without a label
- Added save on navigate away from capture model (disabled by default)
- Fixed bug with incorrect zoom on deep zoom images while navigating
- **Page blocks** - added block options for bread crumbs
- **Page blocks** - Added new "Footer Image Grid" block
- **Page blocks** - Added "Featured items" page block
- **Page blocks** - Added "Project contributors" page block
- **Page blocks** - Added full width option to IIIF Hero block
- **Page blocks** - Added lots of styling options to `Heading 1` block
- **Page blocks** - Added block options for "Single collection" block
- **Page blocks** - Added block options to "Spacer" with vertical and horizontal support
- **Page blocks** - Added block options to "Canvas Manifest pagination" block
- **Page blocks** - Added option to show both Canvas and Manifest labels in "Canvas Page Header" block
- **Page blocks** - Added new "External links" block
- **Page blocks** - Added new global footer slot to customise the footer globally
- **Page blocks** - Added inline menu options and option to hide "Homepage" in the global header
- **Page blocks** - Added block options to "Manifest actions" block
- **Page blocks** - Added block options to "Manifest canvas grid" block
- **Page blocks** - Added full width option to "Manifest hero" block
- **Page blocks** - Added block options to "Altas canvas viewer" block
- **Page blocks** - Added block options to "Pagination" block
- **Page blocks** - Added block options to "Manifest Canvas Grid" block
- **Page blocks** - Added block options to "Project Manifests" block
- **Page blocks** - Added block options to "Project Manifests" block
- **Page blocks** - Added new `project-footer` slot
- **Page blocks** - Added new block to embed items through iframe
- Added "reset error" option to attempt to recover from error states
- Added configuration option for vertical canvas zoom controls layout
- Added canvas rotation option (without annotation support)
- Added "Global font" to theme options
- Added error boundaries so only parts of a page crash (slots)
- Added error boundary to pages overridden by external plugins (to avoid crashing site, only page)
- Added extra theme options
  - option to put the black "user bar" above or below the theme header
  - Footer JS files
  - Footer inline JS
  - Header inline JS
  - Remote JS / Stylesheets in linked assets
  - HTML and "main" class names
- Added `createdAt` and `updatedAt` fields to capture models
- Added ability to create automated user types
- Added experimental Auto-review process
- Added new Export mechanism
  - Preview Manifest or Canvas exports in the Admin
  - Run a large project export as a background task and download a zip at the end
  - Supported exports:
    - Canvas API - A JSON document with each canvas from the API
    - Manifest API - A JSON document with each manifest from the API
    - Canvas model export - Export full raw capture models for each canvas
    - Canvas plaintext - export plaintext transcriptions for each document
    - Canvas annotation export - a JSON document with the output of each canvas annotations (w3c/oa/json)
    - Project API - A JSON document with project metadata
    - Simple CSV export - exports all capture models into a csv file.
- Added new interactions in the Document panel for annotations
- Added secondary view for "X hours ago" to show the date and time on click (browser preference)
- Added "Generate PDF" option for manifests using [pdiiif](https://pdiiif.jbaiter.de/) from (@jbaiter - [Repository](https://github.com/jbaiter/pdiiif))
- Added small indication under choices in the capture model UI with number of previous submissions
- Added new auto-complete endpoints migrated from Madoc 1.x
  - [searchFAST](http://fast.oclc.org/searchfast/)
  - [WikiData](https://www.wikidata.org)
- Added more Dutch translations (Thanks Davy Verbeke)

### Changed

- Node updated from 14 -> 18
- PM2 update from 4.x -> 5.x
- When creating a capture model revision in "edit mode" empty entities will be "forked" if allowMultiple=true
- Removed IIIF-Builder code and use published module (`iiif-builder` on NPM)
- Capture Model API endpoint `/api/crowdsourcing` -> `/api/madoc/crowdsourcing`
- Updated IIIF/Hyperion dependencies
  - `@atlas-viewer/atlas` [@todo use published version]
  - `@hyperion-framework/types` -> `@iiif/presentation-3`
  - `@hyperion-framework/presentation-2` -> `@iiif/presentation-2`
  - `@hyperion-framework/parser` -> `@iiif/parser`
  - `@hyperion-framework/vault` -> `@iiif/vault`
  - `@hyperion-framework/store` removed
  - `@hyperion-framework/react-vault` -> `react-iiif-vault`
- Updated `react-i18next` updated from `11.7.2` to `11.18.4`
- Updated React Router to 6.4 [@todo update to stable]
- `CollectionExplorer` capture model field type (editorial only) now uses smaller thumbnails
- Default query config from `refetchOnMount: true` to `refetchOnMount: 'always'`
- Changed Canvas/Manifest/Collection grids to
  use [CSS Grid](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_Grid_Layout)
- `useLayoutEffect` -> `useBrowserLayoutEffect` to try and fix SSR warnings
- CSS - Reduced box-shadows in capture model editor forms
- Changed all Atlas Viewer instances to use Canvas panel
- Simplified styling on search results
- Improved reviewer dashboard view
  - Sortable table headers
  - Resizable layout
  - Full row clickable
  - Focus mode & edit added
  - Clearer language
  - Side by side canvas preview and improved styling
  - Navigation between items in list
  - Default to no selected task
  - Added infinite scroll

### Removed

- Removed external Capture Model API
- Removed `AutoSelectDefineRegion` behaviour from capture model editor

### Security

- Pinned `ws` from `7.4.6` -> `8.8.0`

### Development

- Migrated build from Webpack to Vite
  - Split server builds (auth/queue/producer/server)
  - Added hot module reloading
  - Better module splitting in production (-70% bundle size)
  - Visual indicator that JS is still bundling in development
- Add HTTPS option for local development
- Helper scripts now have `.cjs` or `.mjs` extensions
- Consolidated all File paths to `services/madoc-ts/src/paths`
- Consolidated all environment variables to `services/madoc-ts/src/paths`
- Changed all `const { push } = useHistory()` to `const navigate = useNavigate()` (React Router upgrade)
- Change all `renderUniversalRoutes(...)` to `<Outlet />` (React Router upgrade)
- Change all `api.getIsServer()` checks to `<BrowserComponent />` wrapper (React router upgrade)
- Change all `<Redirect />` to `<Navigate />` (React router upgrade)
- Fork of `RegionHighlight`, `ResizeWorldItem` from Atlas viewer (may be removed in future)
- Capture model helper `captureModelShorthandText` for creating test fixtures (with values)
- Removed almost all external modules made available to plugins (breaks code-splitting,
  see [use-module.ts](https://github.com/digirati-co-uk/madoc-platform/blob/09d566aa4560dc72b878db089b4e1b834c608ed7/services/madoc-ts/src/frontend/shared/plugins/use-module.ts))
- Move Api keys database code to `ApiKeyRepository`
- Added flags that can be passed into the `BaseRepository` class
- Split out `ViewDocument` into more manageable components

## [2.0.8](https://github.com/digirati-co-uk/madoc-platform/releases/tag/v2.0.8) - 2022-08-24

### Added

- Additional Welsh translations (@NLW-paulm)

## [2.0.7](https://github.com/digirati-co-uk/madoc-platform/releases/tag/v2.0.7) - 2022-05-18

This is a hot fix release.

## [2.0.6](https://github.com/digirati-co-uk/madoc-platform/releases/tag/v2.0.6) - 2022-05-16

This is a hot fix release.

### Fixed

- Fixed cache invalidation bug on Admin
- Reverted change to cache time on FireFox
- Fixed invalid translations for static models
- Missing translations for configuration
- New configuration for pooled connections
- Fixed query string language config

## [2.0.5](https://github.com/digirati-co-uk/madoc-platform/releases/tag/v2.0.5) - 2022-05-06

### Added

- Added new alternative review page
- Added configuration for enabling "Merging"
- Added configuration for hiding/showing annotations on model and canvas page
- Added configuration for hiding/showing document regions on model and canvas page
- Added new Annotation styles for customising colors and borders of annotations
- Added new zoom controls
- Enabled new project template hook: `beforeCloneModel`
- Enabled new project template hook: `onRevisionApproved`
- Added support for Manifest capture models (only through project templates)
- Added configuration for background
- Added configuration for annotation hotspots
- **Experimental**: New capture model
  translations ([feedback](https://github.com/digirati-co-uk/madoc-platform/discussions/567))

### Fixed

- Regression with dropdown (reverts fix for overflow bug in popup)
- Fist selection on reviewer dashboard
- Fixed caching on languages
- Fixed rendering bugs with annotations
- Fixed cache time bug in Firefox
- Fixed vertical alignment of breadcrumbs

### Changed

- Updated react query to latest 2.x version (3.x is a breaking change)

## [2.0.4](https://github.com/digirati-co-uk/madoc-platform/releases/tag/v2.0.4) - 2022-03-22

### Fixed

- Fixed OCR page linking from menu
- Fixed missing OCR listed
- Styling of "Suggest edit" to be clearer
- Styling of "Breadcrumbs" and labelling
- Fixed default selected field "type" - it is now "text-field" making models quicker to create
- Fixed issue where you could not de-select an entity selector
- Fixed auto-selecting the "define" region when using editing an existing region
- Fixed error generating transcription from empty capture model (paragraphs).
- Fixed importing canvases (empty image service)

### Added

- Added refresh on 500 error page (usually appears during deployment)
- Added new "OCR Correction" project template
- Added basic theme support for plugins
- Added bulk import of manifests
- Support for advanced `labelledBy` in capture models
  - Allow replacements like `{fieldA} - {fieldB}`
  - Allow for empty value `{fieldA/No value provided}`
  - Allow for complex empty value `{firstName} - {lastName} {@empty/untitled person}`
- Ability to reorder fields in the structure editor
- Added project option for disabling "save for later"
- Added "Selector is required" to capture model editor
- Added required selector styling using disabled field sets.
- Added "canSubmit" which will disable the Submit button if required selectors are not complete
- Added new "international-field" type to capture models
- Added new "Disable preview popup" project configuration option
- Added support for choosing "Model root" in capture model editor
- Added configuration to hide "next canvas" when preview is disabled
- Added "tiny" variation of image wrapper [dev]
- Added preview for entity lists using selector if it's available
- Added "confirm" to deselect or confirm the current selector
- Added support for API calls as part of a page block (with server rendering) [dev]
- Added "Single project" page block
- Added "color" field for capture models
- Added "Single collection" page block
- Added "project explorer" capture model field (page blocks only)
- Added "collection explorer" capture model field (page blocks only)

### Changed

- The link in the top bar now always links to the site (previously the admin for admins).
- Changed size of the footer, minimised size
- Changed position of menu items in Admin to be more logical
- Split Add and Import collection pages, reflected in navigation
- Swapped manifests / collections order in admin
- Moved `<DocumentPreview />` from capture models to this repo
- Moved `@capture-models/*` packages into this repo (
  See [#529](https://github.com/digirati-co-uk/madoc-platform/pull/529))
- Changed back to choices styling
- Changed order of projects (the newest first)
- Updated Atlas to 2.0

### Removed

- Removed auto-save by default, causing errors and no immediate feedback to the user

## [2.0.3](https://github.com/digirati-co-uk/madoc-platform/releases/tag/v2.0.3) - 2022-02-17

### Added

- Added notifications number to "annotations" panel to show how many are available
- Added notifications number to "documents" panel to show how many are available
- Added notifications number to "transcription" panel to show when one is available
- Added email server status to system status page
- Added configuration option to allow new users to be contributors
- Added alpha page block for canvas panel
- Added removal of Manifest JSON saved to disk after import (no longer used)
- Added "source manifest" to admin
- Added the ability to specify a reason for rejecting a contribution

### Fixed

- Fixed inconsistencies in translations
- Fixed bug sending email after registering (case-sensitivity)
- Fixed setting roles when registering with invitation
- Fixed embedded hOCR without `"format": "text/vnd.hocr+html"`
- Fixed height of viewer on smaller displays
- Fixed scrolling to top on manifest pages
- Fixed scrolling to top on canvas pages
- Fixed not found error when logged in and resetting password

## [2.0.2](https://github.com/digirati-co-uk/madoc-platform/releases/tag/v2.0.2) - 2022-01-20

### Fixed

- Fixed logging in with lower-case email address
- Fixed updating user in admin with upper-case email
- Changed memory restart level to 300MB per instance
- Fixed large collection imports not collapsing elements
- Fixed bug where task would show as complete before completing
- Fixed bug where multiple search indexing or OCR tasks would be triggered
- Fixed retry of tasks when added to queue
- Fixed bug with 404 status not being handled correctly
- Fixed bug with `null` metadata values breaking admin
- Prevent error when deleting collection (task related)
- Fixed bug with invalid i18n configuration
- Fixed bug with missing sites when reducing statistics

## [2.0.1](https://github.com/digirati-co-uk/madoc-platform/releases/tag/v2.0.1) - 2021-11-19

### Added

- Added support for capture model "structure" in project templates
- Missing translations for capture models
- Added support for new capture model editor in review screen
- Added ability for Admins to "reset" capture models and remove contributions
- New configuration option for session refresh window (default 24 hours)
- Updated [react-beautiful-dnd](https://github.com/atlassian/react-beautiful-dnd/releases/tag/v13.1.0) with React 17 support
- Updated [react-accessible-dropdown-menu-hook](https://github.com/sparksuite/react-accessible-dropdown-menu-hook/releases)
- Updated [styled-components](https://github.com/styled-components/styled-components/blob/main/CHANGELOG.md#v530---2021-05-04)
- Updated [React + React DOM](https://github.com/facebook/react/blob/main/CHANGELOG.md#1700-october-20-2020) to v17
- Added new experimental [Universal Viewer](https://github.com/universalViewer/universalviewer) page block
- [Internal] Added new "api.crowdsourcing" namespace to consolidate crowdsourcing APIs together.
- [internal] Added better debugging names for capture model slots in React devtools
- Added more APIs to `@madoc.io/types` package (still experimental) for plugins to use.
- Added page for users to see their other sites from the dashboard
- Added new option to capture model autocomplete to make an initial request
- Added filtering and ordering to site listing page

### Fixed

- Fixed bug with resolving image services on content resources without heights/widths (via [@atlas-viewer/iiif-image-api](https://github.com/atlas-viewer/iiif-image-api/commit/4fd3266426d2608bc6a7e307e92687c197bd6e8d))
- Fixed bug where "No document exists" would appear multiple times in the sidebar
- Fixed bug where logged-out user would make requests to personal notes (with a 401)
- Fixed missing annotations on model page
- Fixed message "Maximum number of contributors reached" for logged-out user
- Fixed bug where short submissions would appear collapsed in sidebar
- Fixed re-fetching on window focus
- Fixed bug where draft annotations could be seen
- Skip choice in capture model when only one option
- Fixed "Back to choices" taking the user back too far
- Fixed double button issue where "Back to choices" would appear next to "Back"
- Fixed text wrapping of "Next [entity]" and "Prev [entity]" on capture model navigation
- Added missing translation tags to "Next [entity]" and "Prev [entity]"
- Fixed i18next-react integration with capture models
- Fixed layout styling with capture model editor
- Fixed "changes requested" notification
- Fixed missing cache-control headers on static assets
- Fixed "total collections" count when listing sites
- Fixed bug with sessions not refreshing when loading pages
- Fixed bug with cookie expire time not taking into account the refresh window
- Fixed keyboard navigation in top right menu
- Fixed broken manifest link in activity stream and exported manifests
- [internal] Fixed corrupted translation saving in development
- Fixed server-side rendering bug with dropdowns
- Fixed returning 200 status codes with no return body (changed to 204)
- Fixed scrolling overflow in admin menu
- Fixed missing title for site configuration + navigation
- Fixed title of "create site" page
- Fixed error message when sending user activation email
- Fixed bug with users being able to be created with the same email
- Fixed missing `@context` on exported Manifests
- Fixed image service (via hyperion framework)
- Fixed typo in language files

### Removed

- Removed redundant "Back to resource" button from crowdsourcing review page
- [dev dependency] Removed unused `fork-ts-checker-webpack-plugin` package

### Security

- Updated immer 8 -> 9 [CVE-2021-23436](https://github.com/advisories/GHSA-33f9-j839-rf8h) | [CVE-2021-3757](https://github.com/advisories/GHSA-c36v-fmgq-m8hx)
- Updated vm2 3.9.3 -> 3.9.5 [CVE-2021-23449](https://github.com/advisories/GHSA-rjf2-j2r6-q8gr)
- Updated PM2 4 -> 5 [Changelog](https://github.com/Unitech/pm2/blob/master/CHANGELOG.md#512)
- Updated BullMQ [Changelog](https://github.com/taskforcesh/bullmq/blob/master/docs/gitbook/changelog.md)
- [dev dependency] Updated Jest 26 -> 27
- [dev dependency] Updated Webpack 4 -> 5
- [dev dependency] Updated babel
- Updated Node to latest LTS
- [dev dependency] Various security patches

## [2.0.0](https://github.com/digirati-co-uk/madoc-platform/releases/tag/v2.0.0) - 2021-10-09

First stable release of Madoc 2.0
Check out the [documentation](https://docs.madoc.io)

For [Madoc v1.x](https://github.com/digirati-co-uk/madoc-platform/tree/v1.x) you can see the [changelog](https://github.com/digirati-co-uk/madoc-platform/blob/master/CHANGELOG.md)
