import { test } from "node:test";
import assert from "node:assert/strict";
import { analyzeImpact } from "../src/graph.js";
import { fixture } from "../src/fixture.js";

const input = { repository: "catalog-api", contract: "product.price" };
test("traces direct and transitive consumers with source evidence", () => {
  const result = analyzeImpact(fixture, input);
  assert.deepEqual(
    result.impacted.map((r) => [r.repository, r.relationship]),
    [
      ["analytics", "transitive"],
      ["checkout", "direct"],
      ["storefront", "direct"],
    ],
  );
  assert.deepEqual(
    result.impacted[0]!.paths[0]!.evidence.map((e) => e.id),
    ["E1", "E3"],
  );
  assert.equal(result.impacted[0]!.paths[0]!.evidence[1]!.line, 12);
});
test("does not flag unrelated repositories or other provider contracts", () => {
  assert.equal(
    analyzeImpact(fixture, { ...input, contract: "product.description" })
      .impacted.length,
    0,
  );
});
test("reports depth truncation rather than implying full coverage", () => {
  const result = analyzeImpact(fixture, { ...input, maxDepth: 1 });
  assert.equal(result.coverage.depthLimited, true);
  assert.equal(
    result.impacted.some((r) => r.repository === "analytics"),
    false,
  );
});
test("terminates cycles without reporting the changed provider as its own consumer", () => {
  const graph = structuredClone(fixture);
  graph.dependencies.push({
    consumer: "catalog-api",
    provider: "analytics",
    contract: "metrics",
    evidence: {
      id: "cycle",
      path: "catalog-api/src/metrics.ts",
      line: 1,
      observation: "Synthetic cycle",
    },
  });
  assert.equal(
    analyzeImpact(graph, { ...input, maxDepth: 8 }).impacted.length,
    3,
  );
});
test("preserves multiple evidence paths through a diamond", () => {
  const graph = structuredClone(fixture);
  graph.dependencies.push({
    consumer: "analytics",
    provider: "storefront",
    contract: "clicks",
    evidence: {
      id: "E4",
      path: "analytics/src/clicks.ts",
      line: 2,
      observation: "Synthetic additional route",
    },
  });
  assert.equal(analyzeImpact(graph, input).impacted[0]!.paths.length, 2);
});
test("rejects unknown providers, invalid depth and malformed graph edges", () => {
  assert.throws(
    () => analyzeImpact(fixture, { ...input, repository: "missing" }),
    /Unknown repository/,
  );
  assert.throws(() => analyzeImpact(fixture, { ...input, maxDepth: 0 }));
  const graph = structuredClone(fixture);
  graph.dependencies[0]!.consumer = "missing";
  assert.throws(() => analyzeImpact(graph, input), /unknown repository/);
});

test("rejects duplicate repository and evidence identities", () => {
  const duplicateRepo = structuredClone(fixture);
  duplicateRepo.repositories.push({ ...duplicateRepo.repositories[0]! });
  assert.throws(
    () => analyzeImpact(duplicateRepo, input),
    /Duplicate repository/,
  );
  const duplicateEvidence = structuredClone(fixture);
  duplicateEvidence.dependencies[1]!.evidence.id = "E1";
  assert.throws(
    () => analyzeImpact(duplicateEvidence, input),
    /Duplicate evidence/,
  );
});

test("reports path exploration truncation on highly connected graphs", () => {
  const repositories = Array.from({ length: 9 }, (_, i) => ({
    id: `r${i}`,
    purpose: "Synthetic stress fixture",
  }));
  const dependencies = [];
  for (let provider = 0; provider < 8; provider++)
    for (let consumer = provider + 1; consumer < 9; consumer++) {
      dependencies.push({
        provider: `r${provider}`,
        consumer: `r${consumer}`,
        contract: "value",
        evidence: {
          id: `e${provider}-${consumer}`,
          path: `r${consumer}/fixture.ts`,
          line: 1,
          observation: "Synthetic edge",
        },
      });
    }
  const result = analyzeImpact(
    { repositories, dependencies },
    { repository: "r0", contract: "value", maxDepth: 8 },
  );
  assert.equal(result.coverage.pathLimited, true);
  assert.equal(
    result.impacted.reduce((count, r) => count + r.paths.length, 0),
    200,
  );
});
