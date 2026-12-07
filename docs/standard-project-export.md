# Standard project export v1

Madoc's Standard export is a ZIP for offline ingestion into Data Foundry. The
archive is named with the UTC request date and a short project slug, for
example `2026-11-30-drawing-volumes.zip`. Its top-level folder matches the ZIP
filename without the extension. Paths below are relative to that folder. JSON and CSV are UTF-8. Identifiers in paths are Madoc
IDs. IIIF source identifiers in the payload point to the original resources.

| Path | Contents |
| --- | --- |
| `export-summary.json` | Optional preview index for v1 consumers. The entry is written first in new archives. |
| `export-metadata.json` | Version, run scope, publication filter and coverage. |
| `project-metadata.json` | Project `id`, `slug`, `collection_id`, `capture_model_id`, and available language maps in `label` and `summary`. `manifest_count` and `canvas_count` describe the whole project, including when the export is scoped. |
| `manifests/<mid>/api.json` | Madoc manifest ID and original URI, available language maps, bibliographic metadata, rights and attribution. `madoc_url` opens the project viewer and `iiif_url` links to its Presentation 3 manifest. `canvas_order` lists the selected canvas IDs in manifest order. |
| `manifests/<mid>/api/<cid>.json` | Madoc Canvas API object, with `source_id`, label, pixel width and height, and the available thumbnails, paintings and image services. Every selected canvas is included, even when it has no published model. |
| `manifests/<mid>/models/<pid>/json/<cid>.json` | Simplified published capture-model data when a model is present. Consumers should allow optional values and repeated entries. |
| `manifests/<mid>/models/<pid>/capture-model/<cid>.json` | Full published capture-model data when present. Use this representation for field and entity IDs, revision structure, and original selector precision. |
| `manifests/<mid>/annotations/<pid>/w3c-annotation/<cid>.json` | A resolved W3C AnnotationPage with inline `items`. A canvas with no annotations has an empty items array. |
| `project-data/contributions.csv` | Optional approved field-revision provenance, with contribution IDs, model/document IDs, field keys and revision lineage. Rows can carry a field path and selector geometry. The Standard CSV omits contributor identity. The optional `image_service_url` and `image_region_url` columns identify a compatible image service and a crop. |
| `errors.jsonl`, `README-errors.txt` | Machine-readable per-item errors and a human summary for a partial archive. |

Madoc uses `api.json` for manifest metadata. For earlier bundles, Foundry can
read `manifest.json`, manifest URI in `source`, and the legacy annotation
directory `annotations/unknown/w3c-annotation`. Use `source_id` when it is
present. When a canvas has several published models, the model files contain
a `models` array ordered by model ID. A single model keeps its object shape. Consume language maps directly whenever a downstream field needs
multiple languages. Source image and authority links can be used by viewers
after ingestion. Deriving records from the ZIP requires no source requests.
Contribution CSVs include `canvas_width` and `canvas_height` in pixels when
known, so consumers can scale region geometry without looking up each canvas.

The preview index contains `project` (identity, translated `label` and `summary`, and
whole-project `manifest_count` and `canvas_count` when available), `manifests`, and
`contributions`. The manifest array contains one item per successfully exported
manifest descriptor, ordered by Madoc ID. Each item has `id`, `label`, `thumbnail`,
`madoc_url`, `iiif_url`, `canvas_count` for the selected canvas order, and
`contributed_canvases` for the number of its canvases represented in the CSV.
The latter is `null` when contribution statistics are unavailable. Check the
descriptor’s `status` and `scope` for expected coverage in partial archives.

`contributions` is `null` when the approved contributions CSV is absent. Otherwise
`values`, `submissions`, and `canvases` count its rows, distinct contributing
revisions, and distinct canvas IDs. `fields` lists the six most frequent field
keys with their counts. `samples` holds up to three short plain-text excerpts on
distinct canvases, each with `text`, `manifest_id`, `canvas_id`, `canvas_label`
and `thumbnail` when available. The summary includes no contributor identity.
An empty CSV has zero counts and no samples. Older v1 archives can omit the
preview index and still use the descriptor and project metadata.

Resolved W3C annotations can include `madoc:imageRegionUrl`. Crops use
rectangular bounds and a width of up to 256 pixels. They are available for
a single full-canvas painting with matching image dimensions and a service
that advertises pixel-region and width-based requests. Polygon selectors
retain their original geometry. The ZIP stores the crop URL.

The descriptor has these fields:

| Field | Value |
| --- | --- |
| `format`, `version` | `madoc-standard-export`, integer `1`. |
| `run_id`, `retry_of` | Opaque export run identifier and optional predecessor. |
| `project_id`, `project_slug` | Madoc project identity. |
| `site_url`, `project_url` | Source Madoc site and project URLs. |
| `project_iiif_collection_url` | Live Presentation 3 collection for the whole project. Use `scope` and the archive manifest files to identify resources included in a scoped export. |
| `scope` | Object with `type` and `id`. A single manifest selection uses type `manifest`. An explicit set can include `manifest_ids` alongside the project type and ID. The optional `manifest_count` and `canvas_count` are distinct Madoc IDs in the saved export selection, including canvases without annotations. These are expected totals, even when the archive is partial. |
| `publication` | `published`. |
| `started_at`, `finished_at` | ISO 8601 timestamps that describe the observation window. |
| `status` | `complete` or `partial`. |
| `include_contributions` | Whether the revision CSV was requested. |
| `counts` | Numbers of `expected`, `succeeded`, `empty` and `failed` work items. An empty item was processed successfully and produced no data. |

Each line in `errors.jsonl` has `subject` (object with Madoc resource `type`
and `id`), optional `parent_id`, `format`, `stage`, `code`, `attempts`,
and a safe `message`. An archive with a partial descriptor can be downloaded
for inspection and recovery. Foundry requires complete coverage before
publishing derived tables. A repaired archive identifies its predecessor
when a retry reuses staged output.

For a complete archive, compare imported canvas IDs with the union of the
manifest `canvas_order` lists and check for duplicate imported canvas IDs.
Use the manifest ID and canvas ID together if the imported records represent
manifest membership. For older ZIPs without the scoped totals, the same lists
provide the expected canvas IDs. In a preview, show the scoped count beside
the project total when they differ.

The [contract fixture](../services/madoc-ts/__tests__/extensions/project-export/fixtures/standard-export-v1.json)
maps relative ZIP paths to file contents. It includes bilingual metadata, two
canvases in nonnumeric order, one empty canvas, a regional annotation, and
a provenance row. Its image and annotation URLs are illustrative.
