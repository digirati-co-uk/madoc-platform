import { describe, expect, it, vi } from "vitest";
import { ConfigService } from "../src/configurator.js";
import { InMemoryConfigRepository } from "./helpers/in-memory-repository.js";

const site = "urn:madoc:site:3";
const payload = {
  service: "OCR",
  config_context: [site, "creation-test"],
  config_data: { run: false, ocr_engine: "Google Vision", language: "Welsh" },
};

describe("initial configuration creation", () => {
  it("commits only one record and initial history when concurrent requests see an empty scope", async () => {
    const repo = new InMemoryConfigRepository();
    const service = new ConfigService(repo);
    const read = repo.findExistingScope.bind(repo);
    let arrivals = 0;
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    vi.spyOn(repo, "findExistingScope").mockImplementation(async (key) => {
      const result = await read(key);
      if (++arrivals <= 2) {
        if (arrivals === 2) release();
        await gate;
      }
      return result;
    });
    const results = await Promise.all([
      service.addConfig(payload, site),
      service.addConfig(payload, site),
    ]);
    expect(results.filter((result) => result.valid)).toHaveLength(1);
    expect(results.filter((result) => result.err === 409)).toHaveLength(1);
    const winner = results.find((result) => result.valid)!;
    const stored = await repo.findById(String(winner.obj!.id), site);
    const history = await repo.getAllVersions(stored!.scope_key);
    expect(history).toHaveLength(1);
    const snapshot = await service.restfulGetConfig(
      stored!.id,
      null,
      null,
      site,
    );
    expect(snapshot?.[0]).toMatchObject({
      ...payload.config_data,
      version_id: stored!.version,
    });
    expect(stored!.version).toBeGreaterThan(0);
  });

  it.each([
    ["foreign-only", ["urn:madoc:site:2", "creation-test"]],
    ["mixed sites", [site, "urn:madoc:site:2", "creation-test"]],
    ["no site", ["global", "creation-test"]],
  ])("refuses %s creation before persistence", async (_label, scope) => {
    const repo = new InMemoryConfigRepository();
    const lookup = vi.spyOn(repo, "findExistingScope");
    const result = await new ConfigService(repo).addConfig(
      { ...payload, config_context: scope },
      site,
    );
    expect(result.err).toBe(403);
    expect(lookup).not.toHaveBeenCalled();
  });

  it("does not disclose a foreign record when a legacy ambiguous scope key collides", async () => {
    const repo = new InMemoryConfigRepository();
    vi.spyOn(repo, "findExistingScope").mockResolvedValue({
      id: "foreign-secret-id",
      scope_key: "collision",
      service: "OCR",
      scope: ["urn:madoc:site:2"],
      config_object: { private: true },
      created: new Date(),
      modified: new Date(),
      version: 1,
    });
    const result = await new ConfigService(repo).addConfig(payload, site);
    expect(result.err).toBe(409);
    expect(JSON.stringify(result)).not.toContain("foreign-secret-id");
    expect(JSON.stringify(result)).not.toContain("private");
  });

  it.each([
    { ...payload, config_context: [site, "a|b"] },
    { ...payload, service: "a|OCR" },
    { ...payload, config_context: [site, ""] },
  ])("rejects ambiguous or empty scope segments", async (input) => {
    const repo = new InMemoryConfigRepository();
    const lookup = vi.spyOn(repo, "findExistingScope");
    const result = await new ConfigService(repo).addConfig(input, site);
    expect(result.valid).toBe(false);
    expect(lookup).not.toHaveBeenCalled();
  });
});
