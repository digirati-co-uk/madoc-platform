import type { ConfigRow, ConfigSnapshot } from "./types.js";

export function toSnapshot(row: ConfigRow): ConfigSnapshot {
  return {
    id: row.id,
    scope_key: row.scope_key,
    service: row.service,
    scope: row.scope,
    config_object: row.config_object,
    created: row.created.toISOString(),
    modified: row.modified.toISOString(),
  };
}

export function serializeSnapshot(snapshot: ConfigSnapshot): string {
  return JSON.stringify([
    {
      model: "configurator.testconfiguuidscopekey",
      pk: snapshot.scope_key,
      fields: {
        id: snapshot.id,
        scope_key: snapshot.scope_key,
        service: snapshot.service,
        scope: snapshot.scope,
        config_object: snapshot.config_object,
        created: snapshot.created,
        modified: snapshot.modified,
      },
    },
  ]);
}
