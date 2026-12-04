export function standardExportLinks(host: string, siteSlug: string | undefined, projectSlug: string) {
  if (!siteSlug) return undefined;

  const siteUrl = new URL(`/s/${encodeURIComponent(siteSlug)}`, host).href;
  const projectSegment = encodeURIComponent(projectSlug);
  const projectUrl = `${siteUrl}/projects/${projectSegment}`;
  const apiUrl = `${siteUrl}/madoc/api`;

  return {
    siteUrl,
    projectUrl,
    collectionUrl: (id: number) => `${apiUrl}/collections/${id}/export/3.0`,
    manifestUrl: (id: number) => `${projectUrl}/manifests/${id}`,
    manifestIIIFUrl: (id: number) => `${apiUrl}/projects/${projectSegment}/export/manifest/${id}/3.0`,
  };
}
