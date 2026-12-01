export function getRevisionFieldFromPath<T extends any = any>(
  state: any,
  path: Array<[string, string]>,
  customRevisionId?: string | null
): T | null {
  const revisionId = customRevisionId ? customRevisionId : state.currentRevisionId;

  if (!revisionId || !state.revisions[revisionId]) {
    // Error?
    return null;
  }

  let current = state.revisions[revisionId].document;

  if (!current) {
    // Error?
    return null;
  }

  for (const [prop, id] of path) {
    if (current.type === 'entity') {
      const property = current.properties[prop];

      const next = (property as Array<{ id: string; revises?: string }> | undefined)?.find(
        field => field.id === id || field.revises === id
      );
      if (!next) {
        return null;
      }
      current = next;
    }
  }

  return (current as any) as T;
}
