import { describe, expect, it, vi } from "vitest";
import { ConfigService } from "../src/configurator.js";
import { InMemoryConfigRepository } from "./helpers/in-memory-repository.js";

describe("conditional configuration writes", () => {
  it("allows only one of two writers that read the same version", async () => {
    const repo = new InMemoryConfigRepository();
    const service = new ConfigService(repo);
    const site = "urn:madoc:site:3";
    const created = await service.addConfig(
      {
        service: "OCR",
        config_context: [site, "concurrent-test"],
        config_data: {
          run: false,
          ocr_engine: "Google Vision",
          language: "Arabic",
        },
      },
      site,
    );
    expect(created.valid).toBe(true);
    const id = String(created.obj!.id);
    const initial = await service.restfulGetConfig(id, null, null, site);
    const original = repo.getLatestVersion.bind(repo);
    let readers = 0;
    let release!: () => void;
    const bothRead = new Promise<void>((resolve) => {
      release = resolve;
    });
    vi.spyOn(repo, "getLatestVersion").mockImplementation(async (key) => {
      const snapshot = await original(key);
      if (++readers === 2) release();
      await bothRead;
      return snapshot;
    });
    const results = await Promise.all([
      service.restfulPutConfig(
        id,
        { run: true, ocr_engine: "Google Vision", language: "Welsh" },
        initial![1],
        site,
      ),
      service.restfulPutConfig(
        id,
        { run: true, ocr_engine: "Google Vision", language: "English" },
        initial![1],
        site,
      ),
    ]);
    expect(results.filter((result) => result.err === null)).toHaveLength(1);
    expect(results.filter((result) => result.err === 412)).toHaveLength(1);
    expect(
      await repo.getAllVersions(String(created.obj!.scope_key)),
    ).toHaveLength(2);
  });
});
