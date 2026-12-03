import type { SettingsInfo } from './settings-info';

/** Help shown beside settings, keyed by field ID. */
export const SETTINGS_HELP: Record<string, SettingsInfo> = {
  'details.is_public': {
    overview:
      'Let visitors view the public parts of this site without becoming members. Turning this off restricts site access to authorised users; it does not publish projects or imported material.',
    technical: {
      description:
        'Writes site.is_public. Site lookup admits public sites, administrators, or authenticated users with access to that site. Resource publication and route permissions are separate checks.',
    },
  },
  'locale.languages': {
    overview:
      'Choose which interface languages visitors can select and which languages editors can use for content. Selecting a language does not translate existing content.',
    technical: {
      description:
        'Writes locale.displayLanguages and locale.contentLanguages through updateLocalePreferences. The server renderer exposes these lists to language controls; useContentLanguages supplies content-editor language codes. Translation text is managed separately.',
    },
  },
  'system.accentColor': {
    overview: 'Choose the accent colour used by the site and admin interface, including interactive controls.',
  },
  'nav.siteTitle': {
    overview: 'Show the site name in the standard header.',
    technical: {
      description:
        'The control is inverted: on writes headerOptions.hideSiteTitle=false. GlobalMenuStack uses this only when a theme header is absent, and its own hideSiteTitle prop can override it.',
      caveats: [
        'Although this group is labelled Site setting, this control is saved in the project configuration store and can be overridden by project configuration.',
      ],
    },
  },
  'nav.projects': {
    overview: 'Offer a Projects link in the main navigation.',
    technical: {
      description:
        'On writes headerOptions.hideProjectsLink=false. GlobalSiteNavigation also requires enableProjects from the navigation options; this controls a link, not access to project URLs.',
      caveats: [
        'Although this group is labelled Site setting, this control is saved in the project configuration store and can be overridden by project configuration.',
      ],
    },
  },
  'nav.collections': {
    overview: 'Offer a Collections link in the main navigation.',
    technical: {
      description:
        'On writes headerOptions.hideCollectionsLink=false. GlobalSiteNavigation also requires enableCollections; collection browsing policy remains separate.',
      caveats: [
        'Although this group is labelled Site setting, this control is saved in the project configuration store and can be overridden by project configuration.',
      ],
    },
  },
  'nav.dashboard': {
    overview: 'Offer signed-in people a link to their dashboard.',
    technical: {
      description:
        'On writes headerOptions.hideDashboardLink=false. GlobalSiteNavigation requires a current user before rendering the dashboard link.',
      caveats: [
        'Although this group is labelled Site setting, this control is saved in the project configuration store and can be overridden by project configuration.',
      ],
    },
  },
  'nav.pages': {
    overview: 'Show navigation links for the site pages configured to appear in the menu.',
    technical: {
      description:
        'On writes headerOptions.hidePageNavLinks=false. GlobalSiteNavigation maps the configuration context navigation array, using each page path and navigationTitle or title. Extra links passed directly to the menu are independent.',
      caveats: [
        'Although this group is labelled Site setting, this control is saved in the project configuration store and can be overridden by project configuration.',
      ],
    },
  },
  'nav.search': {
    overview: 'Show the standard site search box. Hiding it does not disable search pages.',
    technical: {
      description:
        'On writes headerOptions.hideSearchBar=false. GlobalSearch reads this flag before displaying its control; resource search settings still decide which search destinations are available.',
      caveats: [
        'Although this group is labelled Site setting, this control is saved in the project configuration store and can be overridden by project configuration.',
      ],
    },
  },
  'system.footerLinksInNewTab': {
    overview: 'Open links in the standard footer in another browser tab.',
  },
  'projectPage.statistics': {
    overview: 'Show the project progress statistics wherever the standard statistics blocks are used.',
    technical: {
      description:
        'On writes version-2 projectPageOptions.hideStatistics=false, migrated to runtime hideStatistics. ProjectStatistics and ProjectStatisticsWithIcons return nothing when that flag is true; this does not change the underlying task counts.',
    },
  },
  'projectPage.collections': {
    overview: 'Show the project collection list when collection browsing is allowed.',
    technical: {
      description:
        'On writes projectPageOptions.hideProjectCollectionNavigation=false, migrated to runtime hideProjectCollectionNavigation. ProjectCollections also requires allowCollectionNavigation, a project and nonempty collection data.',
    },
  },
  'projectPage.manifests': {
    overview: 'Show the project document list when manifest browsing is allowed.',
    technical: {
      description:
        'On writes projectPageOptions.hideProjectManifestNavigation=false, migrated to runtime hideProjectManifestNavigation. ProjectManifests and ProjectManifestList also check allowManifestNavigation and project context.',
    },
  },
  'projectPage.startContributing': {
    overview:
      'Allow the standard project action block to show its Start contributing button when that block is configured to include it.',
    technical: {
      description:
        'On writes projectPageOptions.hideStartContributing=false. ProjectActions combines this with showContributingButton, whose block default is false, unless its startContributing display override is explicit. StartContributingButton applies the contribution flow.',
      caveats: [
        'Turning this on alone does not add a missing action block or enable its showContributingButton option.',
      ],
    },
  },
  'projectPage.search': {
    overview:
      'Show the search input supplied by the Search Resource block and the inherited search action on collection pages.',
    technical: {
      description:
        'On writes projectPageOptions.hideSearchButton=false. SearchResource reads this project-page option even in collection or manifest context. CollectionFilterOptions also combines it with block overrides; the label describes a button but SearchResource renders an input.',
    },
  },
  'projectPage.randomManifest': {
    overview: 'Show an action that takes people to a randomly selected document in the project.',
    technical: {
      description:
        'On writes projectPageOptions.hideRandomManifest=false. ProjectActions also checks allowCollectionNavigation and allows a per-block display override. The action invokes the random-resource route; availability and claim rules still apply.',
    },
  },
  'projectPage.randomCanvas': {
    overview: 'Show an action that takes people to a randomly selected image in the project.',
    technical: {
      description:
        'On writes projectPageOptions.hideRandomCanvas=false. ProjectActions also checks allowManifestNavigation and allows a per-block display override. The action invokes the random-resource route; availability and claim rules still apply.',
    },
  },
  'projectPage.theseus': {
    overview: 'Show an action to open the project collection in Theseus.',
    technical: {
      description:
        'On writes projectPageOptions.hideOpenInTheseus=false. ProjectActions supplies the backing collection ID to OpenInTheseusButton, which builds an IIIF-aware external viewer URL and opens a new tab.',
    },
  },
  'viewer.background': {
    overview: 'Set the background behind images in the Atlas viewer.',
    technical: {
      description:
        'Writes atlasBackground. SimpleAtlasViewer uses its style.backgroundColor first, then atlasBackground, then #E4E7F0. ViewExternalContent also supplies atlasBackground to the editor viewer.',
      caveats: ['This is an Atlas setting; embedded Mirador and Universal Viewer have their own appearance behaviour.'],
    },
  },
  'canvasPage.thumbnails': {
    overview: 'Show the strip of image thumbnails for navigating within a document.',
    technical: {
      description:
        'On writes version-2 canvasPageOptions.hideCanvasThumbnailNavigation=false, migrated to runtime hideCanvasThumbnailNavigation. ViewCanvas passes the flag into CanvasThumbnailNavigation; ViewCanvasModel also checks it for the footer strip.',
      caveats: [
        'The tabular contribution page suppresses its footer thumbnail navigation regardless of this setting. Custom slots can supply their own blocks.',
      ],
    },
  },
  'manifestPage.metadata': {
    overview: 'Show document-level metadata alongside the public image viewer.',
    technical: {
      description:
        'On writes version-2 manifestPageOptions.hideManifestMetadataOnCanvas=false, migrated to runtime hideManifestMetadataOnCanvas. ViewCanvas passes the value as the hidden prop of its default ManifestMetadata block.',
      caveats: [
        'This controls document metadata on canvas pages, rather than all metadata displays. Custom slot content may render metadata separately.',
      ],
    },
  },
  'manifestPage.thumbnailList': {
    overview:
      'Show the document thumbnail listing before visitors open an image. Turning this off normally opens the first image instead.',
    technical: {
      description:
        'On writes manifestPageOptions.skipManifestListingPage=false, migrated to runtime skipManifestListingPage. ViewManifest redirects to the first canvas when the runtime flag is true, the manifest has items, and the listing query parameter is absent.',
      caveats: ['A listing query parameter can force the listing to remain accessible.'],
    },
  },
  'manifestPage.canvasLabels': {
    overview: 'Show image names underneath thumbnails in the document grid.',
    technical: {
      description:
        'On writes manifestPageOptions.hideCanvasLabels=false. ManifestCanvasGrid reads it for thumbnail labels; its canvasLabels display override takes precedence. Hiding the visible label does not remove image alt text.',
    },
  },
  'manifestPage.filter': {
    overview: 'Show the standard document image-filter control where the project workflow supports it.',
    technical: {
      description:
        'On writes manifestPageOptions.hideFilterImages=false. ManifestActions renders ManifestItemFilter only for active or preparing projects and when capture-model editing is not on the manifest itself. Per-block filterImages overrides are applied first.',
      caveats: ['The grid block has a separate enableSearch option for filtering image labels.'],
    },
  },
  'manifestPage.direct': {
    overview:
      'Make document thumbnail links open an image contribution form directly when the person can claim or already has a claim on the document.',
    technical: {
      description:
        'Writes manifestPageOptions.directModelPage. ManifestCanvasGrid sets subRoute=model only when a manifest claim exists or canClaimManifest is true. The directModelPage block override wins; popup and in-page grid modes have their own link/rendering paths.',
      caveats: [
        'This changes thumbnail destinations; it does not redirect the document page itself or bypass claim permissions.',
      ],
    },
  },
  'manifestPage.covered': {
    overview: 'Fill thumbnail frames by cropping images to fit, which can cut off their edges.',
    technical: {
      description:
        'Writes manifestPageOptions.coveredImages. ManifestCanvasGrid passes the resolved flag as CroppedImage.$covered. A coveredImages display override wins; without one, either the configuration flag or imageStyle=covered enables the effect.',
    },
  },
  'manifestPage.rectangular': {
    overview: 'Use wider rectangular thumbnail frames in the document grid.',
    technical: {
      description:
        'Writes manifestPageOptions.rectangularImages. ManifestCanvasGrid resolves a per-block rectangularImages override and supplies CroppedImage.$rect. This changes thumbnail presentation, not source image dimensions.',
    },
  },
  'manifestPage.startContributing': {
    overview: 'Show the document contribution action when the project is accepting work and the person is eligible.',
    technical: {
      description:
        'On writes manifestPageOptions.hideStartContributing=false. ManifestActions also checks contribution permissions, project status, manifest completion, claim availability and review/in-progress work. Manifest-level capture, whole-manifest claims and canvas claims choose different actions.',
    },
  },
  'manifestPage.mirador': {
    overview: 'Show an action to open this document in Mirador.',
  },
  'manifestPage.theseus': {
    overview: 'Show an action to open this document in Theseus in another tab.',
    technical: {
      description:
        'On writes manifestPageOptions.hideOpenInTheseus=false. ManifestActions supplies manifestId and projectId to OpenInTheseusButton. The theseus block display override takes precedence.',
    },
  },
  'manifestPage.search': {
    overview: 'Show the Search this manifest action.',
    technical: {
      description:
        'On writes manifestPageOptions.hideSearchButton=false. ManifestActions links to the context-aware search subroute; the search block display override takes precedence. Hiding the action does not turn off search.',
    },
  },
  'manifestPage.randomCanvas': {
    overview: 'Show an action to visit a randomly selected available image from this document.',
    technical: {
      description:
        'On writes manifestPageOptions.hideRandomCanvas=false. ManifestActions renders GoToRandomCanvas after applying its randomCanvas display override; the shared random-resource route determines eligible images.',
    },
  },
  'manifestPage.pdf': {
    overview: 'Permit the Generate PDF action to appear where PDF generation is enabled.',
  },
  'manifestPage.iiifLogo': {
    overview: 'Show the IIIF drag-and-drop icon so the document can be opened in a compatible viewer.',
    technical: {
      description:
        'Writes manifestPageOptions.showIIIFLogo. ManifestActions displays IIIFDragIcon when enabled, after resolving the iiifLogo block override. The icon supplies the current manifest as IIIF drag data.',
    },
  },
  'canvasPage.annotations': {
    overview: 'Choose when published and imported annotation regions are overlaid on the public image.',
    technical: {
      description:
        'Writes canvasPageShowAnnotations; useReadOnlyAnnotations selects this value when isModelPage is false. The fallback is when-open. always enables this overlay layer; when-open enables it only while the sidebar is open on the annotations panel. Annotation styles can still hide the layer.',
      caveats: [
        'The highlighted option currently satisfies neither visibility condition in this hook, so this layer is omitted. The hook only applies highlight styles to regions already included; do not promise highlight-only rendering without checking or fixing this path. Other active-selector or revision layers can be independent.',
      ],
    },
  },
  'canvasPage.document': {
    overview: 'Choose when regions from published capture-model documents are overlaid on the public image.',
    technical: {
      description:
        'Writes canvasPageShowDocument; useReadOnlyAnnotations selects this value when isModelPage is false. The fallback is when-open. always enables this overlay layer; when-open enables it only while the sidebar is open on the document or revision-panel panel. Annotation styles can still hide the layer.',
      caveats: [
        'The highlighted option currently satisfies neither visibility condition in this hook, so this layer is omitted. The hook only applies highlight styles to regions already included; do not promise highlight-only rendering without checking or fixing this path. Other active-selector or revision layers can be independent.',
      ],
    },
  },
  'system.loginHeader': {
    overview: 'Display an administrator-written message above the login form. HTML markup is rendered as page content.',
    technical: {
      description:
        'Writes site.config.loginHeader. The page reads loginHeader from useSystemConfig and inserts nonempty content using dangerouslySetInnerHTML. This is HTML rather than Markdown or automatically translated text.',
      caveats: [
        'Keep markup suitable for direct insertion into the page. This control does not change authentication or registration policy.',
      ],
    },
  },
  'system.loginFooter': {
    overview: 'Display an administrator-written message below the login form. HTML markup is rendered as page content.',
    technical: {
      description:
        'Writes site.config.loginFooter. The page reads loginFooter from useSystemConfig and inserts nonempty content using dangerouslySetInnerHTML. This is HTML rather than Markdown or automatically translated text.',
      caveats: [
        'Keep markup suitable for direct insertion into the page. This control does not change authentication or registration policy.',
      ],
    },
  },
  'system.registerHeader': {
    overview:
      'Display an administrator-written message above the registration form. HTML markup is rendered as page content.',
    technical: {
      description:
        'Writes site.config.registerHeader. The page reads registerHeader from useSystemConfig and inserts nonempty content using dangerouslySetInnerHTML. This is HTML rather than Markdown or automatically translated text.',
      caveats: [
        'Keep markup suitable for direct insertion into the page. This control does not change authentication or registration policy.',
      ],
    },
  },
  'system.registerFooter': {
    overview:
      'Display an administrator-written message below the registration form. HTML markup is rendered as page content.',
    technical: {
      description:
        'Writes site.config.registerFooter. The page reads registerFooter from useSystemConfig and inserts nonempty content using dangerouslySetInnerHTML. This is HTML rather than Markdown or automatically translated text.',
      caveats: [
        'Keep markup suitable for direct insertion into the page. This control does not change authentication or registration policy.',
      ],
    },
  },
  'system.autoPublishImport': {
    overview:
      'Publish newly imported documents automatically. Collection imports also use this setting to publish their collection.',
    technical: {
      description:
        'Writes site.config.autoPublishImport. The manifest import completion handler publishes the resource and enqueues a nonrecursive search-index task when no search-index child already exists. Collection import completion publishes the collection. This acts at import completion rather than retroactively publishing all content.',
      caveats: [
        'Publication and indexing remain subject to the active runtime and service capabilities; this does not launch a project.',
      ],
    },
  },
  'import.ocr': {
    overview:
      'Queue OCR extraction automatically when a IIIF document import finishes. It processes OCR available through the OCR import workflow.',
    technical: {
      description:
        'On writes skipAutomaticOCRImport=false. import-manifest loads site configuration, checks for an existing madoc-ocr-manifest child, and creates an OCR manifest task when extraction has not already been queued.',
    },
  },
  'suggestions.collection': {
    overview:
      'Let contributors propose corrections or additions to collection metadata for review, rather than immediately editing the published description.',
    technical: {
      description:
        'Writes metadataSuggestions.collection. useMetadataSuggestionConfiguration defaults it to false. Metadata display components expose a suggestion link for eligible users; SuggestMetadata checks resource type and submits a delegated update-collection-metadata request. The page requires models.contribute or site.admin.',
      caveats: ['This controls the suggestion interface, not a direct metadata-write permission.'],
    },
  },
  'suggestions.manifest': {
    overview:
      'Let contributors propose corrections or additions to manifest metadata for review, rather than immediately editing the published description.',
    technical: {
      description:
        'Writes metadataSuggestions.manifest. useMetadataSuggestionConfiguration defaults it to false. Metadata display components expose a suggestion link for eligible users; SuggestMetadata checks resource type and submits a delegated update-manifest-metadata request. The page requires models.contribute or site.admin.',
      caveats: [
        'This controls the suggestion interface, not a direct metadata-write permission. The manifest suggestion link is suppressed when capture-model editing is on the manifest.',
      ],
    },
  },
  'suggestions.canvas': {
    overview:
      'Let contributors propose corrections or additions to image metadata for review, rather than immediately editing the published description.',
    technical: {
      description:
        'Writes metadataSuggestions.canvas. useMetadataSuggestionConfiguration defaults it to false. Metadata display components expose a suggestion link for eligible users; SuggestMetadata checks resource type and submits a delegated update-canvas-metadata request. The page requires models.contribute or site.admin.',
      caveats: ['This controls the suggestion interface, not a direct metadata-write permission.'],
    },
  },
  'feeds.manifest': {
    overview:
      'Record completed documents in a project activity feed that other systems can follow. Enabling it does not backfill earlier completions.',
  },
  'feeds.curated': {
    overview:
      'Offer a curated project feed so reviewers or administrators can explicitly publish a document to it. This is separate from making a resource publicly visible.',
    technical: {
      description:
        'Writes activityStreams.curated; useActivityStreamConfig defaults it to true. ManifestTaskProgress uses it to show the publish-to-curated-stream action. update-curated-feed sends activities to curated-project-manifests and applies its own authorisation checks.',
      caveats: [
        'This toggle controls the feed action in the interface; it is not a resource visibility or publication permission.',
      ],
    },
  },
  'browse.collections': {
    overview:
      'Allow ordinary collection browsing within the configured context. Turning it off favours assigned-work and random-resource workflows.',
    technical: {
      description:
        'Writes version-2 navigation.allowCollectionNavigation, migrated to runtime allowCollectionNavigation. ProjectCollections requires this flag; project and collection action blocks use it for random-manifest browsing. The Typesense tab resolver also suppresses the corresponding resource type when navigation is explicitly false.',
      caveats: [
        'Navigation controls guide the interface; they do not replace backend permissions or make a public resource private.',
      ],
    },
  },
  'browse.manifests': {
    overview:
      'Allow ordinary document browsing within the configured context. Turning it off favours assigned-work and random-resource workflows.',
    technical: {
      description:
        'Writes version-2 navigation.allowManifestNavigation, migrated to runtime allowManifestNavigation. ProjectManifests requires this flag; project and collection action blocks use it for random-canvas browsing. The Typesense tab resolver also suppresses the corresponding resource type when navigation is explicitly false.',
      caveats: [
        'Navigation controls guide the interface; they do not replace backend permissions or make a public resource private.',
      ],
    },
  },
  'browse.canvases': {
    overview:
      'Allow ordinary image browsing within the configured context. Turning it off favours assigned-work and random-resource workflows.',
    technical: {
      description:
        'Writes version-2 navigation.allowCanvasNavigation, migrated to runtime allowCanvasNavigation. usePreventCanvasNavigation suppresses navigation content without a manifest claim when this flag is false; administrators and users with models.revision bypass that suppression. Canvas navigation hooks also consume the flag. The Typesense tab resolver also suppresses the corresponding resource type when navigation is explicitly false.',
      caveats: [
        'Navigation controls guide the interface; they do not replace backend permissions or make a public resource private.',
      ],
    },
  },
  'search.collections': {
    overview: 'Include collections among the resource types offered by standard search.',
    technical: {
      description:
        'Writes typesenseOptions.collections. resolveTypesenseTabOptions and getTypesenseResourceTypes build the available resource list, which also constrains the Typesense filter. allowCollectionNavigation=false suppresses this type even when the option is enabled.',
      caveats: [
        'This controls standard resource search, rather than creating an index or changing access rights. Custom search indexes can use their own configuration.',
      ],
    },
  },
  'search.manifests': {
    overview: 'Include documents among the resource types offered by standard search.',
    technical: {
      description:
        'Writes typesenseOptions.manifests. resolveTypesenseTabOptions and getTypesenseResourceTypes build the available resource list, which also constrains the Typesense filter. allowManifestNavigation=false suppresses this type even when the option is enabled.',
      caveats: [
        'This controls standard resource search, rather than creating an index or changing access rights. Custom search indexes can use their own configuration.',
      ],
    },
  },
  'search.canvases': {
    overview: 'Include images among the resource types offered by standard search.',
    technical: {
      description:
        'Writes typesenseOptions.canvases. resolveTypesenseTabOptions and getTypesenseResourceTypes build the available resource list, which also constrains the Typesense filter. allowCanvasNavigation=false suppresses this type even when the option is enabled.',
      caveats: [
        'This controls standard resource search, rather than creating an index or changing access rights. Custom search indexes can use their own configuration.',
      ],
    },
  },
  'search.projects': {
    overview: 'Include projects among the resource types offered by standard search.',
    technical: {
      description:
        'Writes typesenseOptions.projects. resolveTypesenseTabOptions and getTypesenseResourceTypes build the available resource list, which also constrains the Typesense filter. Project results are suppressed inside a project-scoped search.',
      caveats: [
        'This controls standard resource search, rather than creating an index or changing access rights. Custom search indexes can use their own configuration.',
      ],
    },
  },
  'search.all': {
    overview: 'Offer an All resources tab to search the enabled resource types together.',
    technical: {
      description:
        'Writes typesenseOptions.allResources. The search page uses this flag for showAllResources and chooses the first enabled resource type when All resources is disabled. Resource-type and context filters still apply.',
      caveats: ['All resources means the enabled and permitted types in the current search context.'],
    },
  },
  'search.infiniteScroll': {
    overview: 'Load additional search results as visitors scroll. Turn this off to use page navigation.',
    technical: {
      description:
        'Writes searchOptions.infiniteScroll. TypesenseSearch treats any value except false as enabled and switches between the infinite-results control and pagination. This does not change the separate admin library browsing preference.',
      caveats: [
        'Runtime defaults to enabled when omitted, while the generic settings toggle reader treats an absent stored value as false. Check the resolved configuration before presenting a default.',
      ],
    },
  },
  'search.nonLatin': {
    overview:
      'The older search form sends a non-Latin search flag, but this switch currently does not change how the active search backends match text.',
  },
  'search.multiField': {
    overview:
      'The older search form sends a multiple-fields flag, but the active Typesense adapter already searches several fixed fields regardless of this switch.',
  },
  'search.facetCount': {
    overview: 'Show the result counts beside search filter values. The counts come from the active search backend.',
  },
  'search.onlyManifests': {
    overview:
      'Use document-only defaults for the older search configuration. Explicit resource-type choices can still take precedence in the newer search interface.',
    technical: {
      description:
        'Writes searchOptions.onlyShowManifests. useSearch requests iiif_type=Manifest when enabled. resolveTypesenseTabOptions uses it to default All resources, projects, collections and canvases off, with manifests on; explicit typesenseOptions override those defaults.',
      caveats: [
        'This legacy option is a fallback for newer tab options, not an unconditional document-only restriction across all search interfaces.',
      ],
    },
  },
  'system.searchIndexing': {
    overview:
      'Allow normal search-index updates. Turning this off skips indexing requests unless they explicitly force an update.',
    technical: {
      description:
        'On writes site.config.disableSearchIndexing=false. Canvas, collection and project indexing endpoints return noSearch when the disable flag is true and force=true is absent. This gate applies to indexing requests beyond contributions.',
    },
  },
  'search.strategy': {
    overview:
      'Choose the query mode sent by the older search interface. Its effect depends on the active backend; the current Typesense adapter ignores it.',
  },
  'contrib.mode': {
    overview:
      'Choose the annotation or transcription workflow. Transcription mode changes how existing work is resumed, how work is assigned and which manifest claims can expire.',
    technical: {
      description:
        'Writes contributionMode, defaulting to annotation in useContributionMode. Consumers include useContinueSubmission, AssignCanvasToUser, assign-random-resource and the manifest-expiry cron. It is independent of claimGranularity and the project template/editor.',
      caveats: [
        'This is a workflow switch, not a conversion of existing capture-model data or a replacement for the project template.',
      ],
    },
  },
  'contrib.max': {
    overview:
      'Limit how many distinct people can hold contributions on a resource. Leave empty for no configured limit; existing contributors can continue eligible work.',
    technical: {
      description:
        'Writes maxContributionsPerResource. postProcessConfiguration converts an empty value to false. canUserClaimResource counts distinct other assignees on non-rejected crowdsourcing subtasks, using task.state.maxContributors before configuration. Claim creation copies the setting to structural task state.',
      caveats: [
        'Existing resource tasks can retain a copied limit. This is a contributor-capacity limit, not the number of reviewer approvals or the number of fields submitted.',
      ],
    },
  },
  'contrib.fork': {
    overview:
      'Start independent submissions instead of building each new contribution into the existing shared document structure.',
    technical: {
      description:
        'Writes forkMode. CanvasSimpleEditor and ManifestCaptureModelEditor pass it through to AutoSelectingRevision, which selects a fork path even when the current view has no model-root entries. Existing revisions are not rewritten.',
      caveats: ['Repeat-submission limits and review merging are separate controls.'],
    },
  },
  'contrib.repeat': {
    overview:
      'Allow a person to create another submission on the same resource when the other contribution rules allow it.',
    technical: {
      caveats: [
        'This does not by itself reopen submitted or rejected work or bypass resource completion and capacity rules.',
      ],
    },
  },
  'assign.granularity': {
    overview:
      'Choose whether claiming work reserves one image or the whole document. A whole-document claim can govern access to its image-level work.',
    technical: {
      description:
        'Writes claimGranularity, with canvas as the claim-route fallback. Claim preparation and creation create or reuse the appropriate manifest/canvas task relationships; frontend contribution and navigation hooks choose their flow from the same setting.',
      caveats: [
        'The separate showCaptureModelOnManifest template option controls whether the form itself edits at document level. Whole-document assignment alone does not move the form.',
      ],
    },
  },
  'assign.sequential': {
    overview:
      'Bias random work selection towards earlier available documents and images. It does not enforce a strict sequence.',
    technical: {
      description:
        'Writes version-2 assigningCanvas.priorityRandomness, migrated to runtime priorityRandomness. assign-random-resource restricts the random document pool to the first five and the candidate image pool to the first ten. randomCanvas then chooses a random candidate or the first candidate.',
      caveats: ['Eligibility and exhausted-resource filtering also affect the order in which images are assigned.'],
    },
  },
  'assign.random': {
    overview: 'Offer the random-image assignment control to eligible contributors in the restricted-browsing workflow.',
    technical: {
      description:
        'Writes version-2 assigningCanvas.randomlyAssignCanvas, migrated to runtime randomlyAssignCanvas. usePreventCanvasNavigation exposes it; RandomlyAssignCanvas shows its random-image claim UI when the person can contribute. Whole-manifest claims use a different branch.',
      caveats: [
        'This shows an assignment option; it does not choose the random-selection algorithm. The separate randomCanvas setting controls which candidate image is picked.',
      ],
    },
  },
  'assign.randomCanvas': {
    overview:
      'Choose a random eligible image when selecting a random resource. Turn this off to take the first eligible image from the selected document.',
    technical: {
      description:
        'Writes randomCanvas. assign-random-resource first chooses a document, filters unavailable images, optionally limits candidates to the first ten under priorityRandomness, then uses a random index when randomCanvas is true or index zero otherwise. Failed claim preparation advances to another candidate.',
    },
  },
  'assign.short': {
    overview:
      'Expire unstarted document claims after the configured number of minutes in transcription projects. The fallback is 10 minutes.',
    technical: {
      description:
        'Writes shortExpiryTime. checkExpiredManifests uses Number(config.shortExpiryTime) || 10, scans active/preparing projects in transcription mode, and expires manifest-subject crowdsourcing-task records with status 0 whose modified_at is older than the threshold. It sets status=-1 and status_text=expired.',
      caveats: [
        'This cron does not expire every canvas task. Zero or an invalid numeric value falls back to the default, and expiry is based on task modification time rather than time spent with a browser tab open.',
      ],
    },
  },
  'assign.long': {
    overview:
      'Expire in-progress document claims after the configured number of minutes in transcription projects. The fallback is 1440 minutes.',
    technical: {
      description:
        'Writes longExpiryTime. checkExpiredManifests uses Number(config.longExpiryTime) || 1440, scans active/preparing projects in transcription mode, and expires manifest-subject crowdsourcing-task records with status 1 whose modified_at is older than the threshold. It sets status=-1 and status_text=expired.',
      caveats: [
        'This cron does not expire every canvas task. Zero or an invalid numeric value falls back to the default, and expiry is based on task modification time rather than time spent with a browser tab open.',
      ],
    },
  },
  'assign.warning': {
    overview:
      'Display an expiry warning on eligible contribution views after a task has been unchanged for the configured interval. This warning does not itself expire the task.',
    technical: {
      description:
        'Writes contributionWarningTime, copied into structural and contribution task state as warningTime. CanvasTaskWarningMessage and useCrowdsourcingTaskDetails compare Date.now() minus task.modified_at directly against warningTime.',
      caveats: ['The warning threshold is measured in milliseconds.'],
    },
  },
  'editor.orientation': {
    overview:
      'Choose the initial form position: below the image or beside it. Editors that provide a layout switch let contributors change this while working.',
    technical: {
      description:
        'Writes defaultEditorOrientation. CanvasSimpleEditor and the shared Editor initialise isVertical from an exact comparison with vertical. The settings select falls back to vertical, while a missing runtime value fails that comparison.',
      caveats: ['Custom and tabular editors can use their own layout, so this is not a universal layout guarantee.'],
    },
  },
  'editor.polygon': {
    overview:
      'Choose the initial region drawing tool: a box or a free polygon. A contributor’s saved tool preference takes priority.',
    technical: {
      description:
        'Writes defaultPolygonTool. PolygonControls accepts a valid locally stored tool first, then pen when configured, otherwise box.',
    },
  },
  'editor.viewerControls': {
    overview: 'Show the image viewer’s zoom and home controls in the contribution editor.',
    technical: {
      description:
        'On writes modelPageOptions.hideViewerControls=false. CoreModelEditor and the tabular canvas receive this hide flag; SimpleAtlasViewer applies its hide behaviour specifically on model pages.',
      caveats: ['Hiding controls does not disable all gesture-based navigation or change source images.'],
    },
  },
  'editor.rotation': {
    overview: 'Offer image rotation controls in viewers and review screens that use this editor option.',
    technical: {
      description:
        'Writes modelPageOptions.enableRotation. CanvasSimpleEditor, SimpleAtlasViewer, the tabular editor canvas and review-listing single-review use it to render rotation UI. The runtime fallback at these consumers is false.',
      caveats: ['This rotates the viewer presentation rather than rewriting the underlying image.'],
    },
  },
  'editor.splitView': {
    overview:
      'Offer a Split view browser panel for exploring the project’s IIIF material and opening selected content in viewers.',
    technical: {
      description:
        'Writes modelPageOptions.enableSplitView. useBrowserPanel hides its menu item unless there is project context and the flag is enabled. The panel loads IIIFExplorer from the project collection export and offers external viewer targets.',
      caveats: ['This is the optional browser panel, rather than the below/beside editor orientation setting.'],
    },
  },
  'editor.resizing': {
    overview: 'Let people drag supported editor dividers to resize panels.',
    technical: {
      description:
        'Writes modelPageOptions.enableEditorResizing. CoreModelEditor, manifest editing/review layouts and tabular editing/review pass it to split or resizable panel components. Several runtime consumers default it to true.',
      caveats: [
        'An omitted runtime value often enables resizing, while the generic settings toggle reader treats absence as false. Panel size constraints still apply.',
      ],
    },
  },
  'editor.tooltips': {
    overview:
      'Show field descriptions in tooltips in supported contribution forms, including table header descriptions.',
    technical: {
      description:
        'Writes modelPageOptions.enableTooltipDescriptions. CanvasSimpleEditor and ManifestCaptureModelEditor set visualConfig.descriptionTooltip. The tabular editor passes it to showHeaderTooltips. Runtime defaults at these entrypoints are false.',
    },
  },
  'editor.fixedBar': {
    overview: 'Keep the transcription workflow bar fixed while working through images.',
    technical: {
      description:
        'Writes modelPageOptions.fixedTranscriptionBar. TranscriberModeWorkflowBar passes it as the fixed prop of its workflow bar component; this affects that bar, not every editor toolbar.',
    },
  },
  'editor.autosave': {
    overview:
      'Keep a recovery copy of nonempty work in this browser and offer to restore it later. Contributors still need to save or submit through the normal workflow.',
    technical: {
      description:
        'Writes modelPageOptions.enableAutoSave. Standard canvas and manifest editors enable the AutosaveRevision feature, which uses localforage to store the current revision under autosave-<captureModelId> on a ten-second interval when the document changes. Recovery restores the saved revision into the editor.',
      caveats: [
        'This implementation is browser-local recovery, not automatic server submission or synchronisation between devices. A custom editor may implement its own persistence.',
      ],
    },
  },
  'editor.notes': {
    overview:
      'Offer personal notes for signed-in people in the image/project interface. Notes are intended for their author’s own use.',
    technical: {
      description:
        'Writes version-2 modelPageOptions.allowPersonalNotes, migrated to runtime allowPersonalNotes. The personal-notes canvas menu accepts either location for compatibility; ProjectActions checks the flat runtime flag and a current user.',
      caveats: ['This enables the notes interface; it does not add notes to the public contribution document.'],
    },
  },
  'editor.contribAnnotations': {
    overview: 'Choose when published and imported annotation regions are overlaid on the contribution image.',
    technical: {
      description:
        'Writes modelPageShowAnnotations; useReadOnlyAnnotations selects this value when isModelPage is true. The fallback is when-open. always enables this overlay layer; when-open enables it only while the sidebar is open on the annotations panel. Annotation styles can still hide the layer.',
      caveats: [
        'The highlighted option currently satisfies neither visibility condition in this hook, so this layer is omitted. The hook only applies highlight styles to regions already included; do not promise highlight-only rendering without checking or fixing this path. Other active-selector or revision layers can be independent.',
      ],
    },
  },
  'editor.contribDocument': {
    overview: 'Choose when regions from published capture-model documents are overlaid on the contribution image.',
    technical: {
      description:
        'Writes modelPageShowDocument; useReadOnlyAnnotations selects this value when isModelPage is true. The fallback is when-open. always enables this overlay layer; when-open enables it only while the sidebar is open on the document or revision-panel panel. Annotation styles can still hide the layer.',
      caveats: [
        'The highlighted option currently satisfies neither visibility condition in this hook, so this layer is omitted. The hook only applies highlight styles to regions already included; do not promise highlight-only rendering without checking or fixing this path. Other active-selector or revision layers can be independent.',
      ],
    },
  },
  'editor.cellFlagging': {
    overview: 'Let contributors flag table cells and add comments so uncertain work can be handled by a person.',
    technical: {
      description:
        'Writes modelPageOptions.enableCellFlagging. The tabular editor and sidebar use it to expose the flag panel. AutomaticReviewBot skips submissions that still contain flagged cells, and legacy reviewer assignment avoids automated users for flagged submissions.',
      caveats: [
        'Tabular projects only. The editor defaults to enabled when the option is absent; hiding the panel does not resolve existing flags.',
      ],
    },
  },
  'editor.zoomTracking': {
    overview: 'Enable table-row tracking so the table and image can stay aligned while contributors work.',
    technical: {
      description:
        'Writes modelPageOptions.enableZoomTracking. resolveTabularZoomTrackingEnabled uses an explicit boolean first, then the legacy disableZoomTrackingOverlay option, then the caller/template default. The tabular edit and review renderers resolve this setting before configuring tracking.',
      caveats: [
        'Requires the tabular editor and suitable image/grid geometry. Template defaults may enable tracking when this key is absent.',
      ],
    },
  },
  'editor.zoomToggle': {
    overview: 'Show the control that lets a contributor turn table-row tracking on or off.',
    technical: {
      description:
        'On writes modelPageOptions.hideZoomTrackingToggle=false. The tabular canvas combines the flag with showZoomTrackingUi before rendering the toggle; this is separate from the tracking-enabled value.',
      caveats: [
        'Shown in settings only while editor.zoomTracking is on. Showing the control does not create tracking geometry or enable tracking by itself.',
      ],
    },
  },
  'editor.zoomNudge': {
    overview: 'Show the small adjustment controls for aligning table-row tracking with the image.',
    technical: {
      description:
        'On writes modelPageOptions.hideZoomTrackingNudgeControls=false. The tabular editor/canvas combines this flag with its legacy hideNudgeControls input before deciding whether to show nudge controls.',
      caveats: [
        'Shown in settings only while editor.zoomTracking is on. Other tracking/layout conditions can still hide these controls.',
      ],
    },
  },
  'editor.tabularRows': {
    overview:
      'Choose how many empty rows are initially added to a new table draft. Existing drafts keep their contents.',
    technical: {
      description:
        'Writes tabularDefaultRowCount. parseTabularRowCount parses integer input and clamps it to 1–200; parseTabularRowCountOrDefault falls back to 5. postProcessConfiguration removes an empty value, and the tabular editor resolves the value for initial draft rows.',
      caveats: ['Tabular projects only. This is an initial row count, not a hard maximum on the contributor’s table.'],
    },
  },
  'editor.tabularHeader': {
    overview: 'Choose the image overlay colour used for the header row in table projects.',
    technical: {
      description:
        'Writes tabularHeaderOverlayColor. getTabularOverlayColors returns a trimmed nonempty override for the tabular rendering pipeline. TABULAR_OVERLAY_DEFAULT_COLORS defines #ff69b4 for this overlay when the renderer uses fallback colours.',
      caveats: [
        'Tabular projects only. This changes the overlay presentation, not table cell values or source images.',
      ],
    },
  },
  'editor.tabularRow': {
    overview: 'Choose the image overlay colour used for the highlighted row in table projects.',
    technical: {
      description:
        'Writes tabularActiveRowOverlayColor. getTabularOverlayColors returns a trimmed nonempty override for the tabular rendering pipeline. TABULAR_OVERLAY_DEFAULT_COLORS defines #36b37e for this overlay when the renderer uses fallback colours.',
      caveats: [
        'Tabular projects only. This changes the overlay presentation, not table cell values or source images.',
      ],
    },
  },
  'editor.tabularCell': {
    overview: 'Choose the image overlay colour used for the highlighted cell in table projects.',
    technical: {
      description:
        'Writes tabularActiveCellOverlayColor. getTabularOverlayColors returns a trimmed nonempty override for the tabular rendering pipeline. TABULAR_OVERLAY_DEFAULT_COLORS defines #168c53 for this overlay when the renderer uses fallback colours.',
      caveats: [
        'Tabular projects only. This changes the overlay presentation, not table cell values or source images.',
      ],
    },
  },
  'submit.preview': {
    overview:
      'Let contributors check a preview before the final submission action. Turning it off uses the direct submission flow in supported editors.',
    technical: {
      description:
        'On writes version-2 submissionOptions.disablePreview=false, migrated into runtime modelPageOptions.disablePreview. CoreModelEditor selects its preview or SubmitWithoutPreview path; manifest and tabular editors also branch on this option.',
      caveats: [
        'Custom editors can provide a different preview interaction. This setting does not remove review requirements.',
      ],
    },
  },
  'submit.saveForLater': {
    overview: 'Show the Save for later action for saving a draft without submitting it for review.',
    technical: {
      description:
        'On writes modelPageOptions.disableSaveForLater=false. CoreModelEditor passes it to editor slots; DefaultSubmitButton and SubmitWithoutPreview conditionally render draft-save actions. The tabular editor also checks this flag.',
      caveats: ['This controls the explicit save action; browser-local autosave recovery is a separate setting.'],
    },
  },
  'submit.saveBeside': {
    overview: 'Place a Save for later action beside Submit in the standard submission controls.',
    technical: {
      description:
        'Writes version-2 submissionOptions.showSaveForLaterAlongsideSubmit, migrated into runtime modelPageOptions.showSaveForLaterAlongsideSubmit. DefaultSubmitButton shows it only when disableSaveForLater is false, including its submission-error state.',
      caveats: [
        'Available in settings only while Save for later is enabled. Custom editors may lay out their actions differently.',
      ],
    },
  },
  'submit.nextPrompt': {
    overview: 'Offer the next image after submitting work when another image is available.',
    technical: {
      description:
        'On writes version-2 submissionOptions.disableNextCanvas=false, migrated into runtime modelPageOptions.disableNextCanvas. Standard and manifest editors use it in post-submission navigation; the tabular editor omits nextImageHref when it is true.',
      caveats: ['This does not guarantee that another eligible image exists.'],
    },
  },
  'submit.randomManifest': {
    overview: 'Offer a random document after the last available image in the current document has been submitted.',
    technical: {
      description:
        'Writes version-2 showRandomManifestAfterSubmission, migrated into runtime modelPageOptions.showRandomManifestAfterSubmission. DefaultPostSubmission accepts either key for compatibility and only shows the random-document alternative when there is no next canvas and allowCollectionNavigation is enabled.',
      caveats: ['This is a post-submission alternative, rather than an automatic claim on another document.'],
    },
  },
  'submit.editAfterSubmit': {
    overview:
      'Permit further work after submission where task ownership, revision state and the remaining contribution rules allow it.',
    technical: {
      caveats: [
        'This does not grant unrestricted editing of accepted revisions or another person’s work. Changes-requested tasks have their own continuation path.',
      ],
    },
  },
  'submit.editAfterReject': {
    overview: 'Allow someone whose contribution was rejected to try again if the other claim rules permit it.',
    technical: {
      description:
        'On writes version-2 submissionOptions.preventContributionAfterRejection=false, migrated into runtime modelPageOptions. Claim eligibility rejects a user with a rejected subtask when prevention is true; canvas and manifest task hooks also apply this restriction.',
      caveats: [
        'Allowing another attempt is separate from directly editing a rejected revision, completion limits and repeat-submission policy.',
      ],
    },
  },
  'submit.afterExpiry': {
    overview:
      'Allow the workflow to keep expired or unassigned document claims available for continuation where supported.',
    technical: {
      description:
        'On writes version-2 submissionOptions.preventContributionAfterManifestUnassign=false, migrated into runtime modelPageOptions. useClaimManifest filters status -1 claims when prevention is true; site-manifest-tasks and the tabular editor also use the flag to gate continuation.',
    },
  },
  'review.admins': {
    overview:
      'Include administrators when assigning randomly from site reviewers. Administrators chosen in a named reviewer pool are eligible independently of this setting.',
  },
  'review.pool': {
    overview:
      'Choose active site reviewers, trusted users or administrators for automatic assignment. A named pool takes precedence over random site assignment. If no one in that pool is eligible, the review stays unassigned.',
  },
  'review.groupManifest': {
    overview: 'Keep reviews for the same document with one eligible reviewer when contributors claim whole documents.',
  },
  'review.approvals': {
    overview:
      'Set the resource-completion threshold associated with contributions from distinct people. This is not a count of independent reviewer votes on a single submission.',
  },
  'review.merge': {
    overview: 'Offer the merge interaction in the standard contribution review preview.',
    technical: {
      description:
        'Writes reviewOptions.allowMerging. PreviewCrowdsourcingTask conditionally renders its merging interface when enabled. This is a review-interface control, independent of forkMode and normal revision-write permissions.',
      caveats: [
        'Do not treat hiding a merge control as a backend access policy or assume every custom review renderer uses it.',
      ],
    },
  },
  'review.auto': {
    overview:
      'Permit the automatic-review bot to approve eligible submissions assigned through its automation workflow.',
    technical: {
      description:
        'Writes reviewOptions.enableAutoReview. AutomaticReviewBot handles review created/assigned events and its manual review-all-assigned action. It skips rejected/completed review tasks, loads contributions linked to that review, skips missing revisions and unresolved table-cell flags, then invokes normal review approval.',
    },
  },
  'complete.show': {
    overview: 'Keep documents visible in the project listing after they have progressed or completed.',
    technical: {
      description:
        'On writes hideCompletedResources=false. When the runtime flag is true, useProjectManifests requests the backing collection with hide_status=2,3. The filter is applied to project manifest listing data, rather than deleting or unpublishing resources.',
      caveats: [
        'The hidden statuses include 2 (in progress/in review) as well as 3 (complete), despite the completed-resources label. Other listings and direct URLs can still show the resource.',
      ],
    },
  },
  'complete.further': {
    overview:
      'Permit additional image submissions after an image is marked complete, subject to capacity, role and repeat-submission rules.',
    technical: {
      description:
        'Writes allowSubmissionsWhenCanvasComplete. site-canvas-tasks and useCanvasUserTasks use it to avoid the completed-parent block; the task page also checks the parent-complete condition. Other claim and revision checks remain independent.',
      caveats: [
        'This does not clear the completion status or guarantee that a new claim passes the other eligibility checks.',
      ],
    },
  },
};
