import { test } from "node:test";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
test(
  "real stdio client discovers tools, calls analysis and gets actionable errors",
  { timeout: 15000 },
  async () => {
    const client = new Client({ name: "demo-verification", version: "1.0.0" });
    try {
      await client.connect(
        new StdioClientTransport({
          command: process.execPath,
          args: ["dist/src/index.js"],
        }),
      );
      const { tools } = await client.listTools();
      assert.deepEqual(tools.map((t) => t.name).sort(), [
        "dependency_analyze_impact",
        "dependency_list_repositories",
      ]);
      const result = await client.callTool({
        name: "dependency_analyze_impact",
        arguments: {
          repository: "catalog-api",
          contract: "product.price",
        },
      });
      assert.equal(result.isError, undefined);
      assert.equal(
        (result.structuredContent as { impacted: unknown[] }).impacted.length,
        3,
      );
      const invalid = await client.callTool({
        name: "dependency_analyze_impact",
        arguments: {
          repository: "missing",
          contract: "product.price",
        },
      });
      assert.equal(invalid.isError, true);
      const badDepth = await client.callTool({
        name: "dependency_analyze_impact",
        arguments: {
          repository: "catalog-api",
          contract: "product.price",
          maxDepth: 0,
        },
      });
      assert.equal(badDepth.isError, true);
    } finally {
      await client.close();
    }
  },
);
