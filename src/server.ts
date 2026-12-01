import { McpServer } from "@modelcontextprotocol/server";
import { ImpactInput, analyzeImpact } from "./graph.js";
import { fixture } from "./fixture.js";

const annotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};
export function createServer() {
  const server = new McpServer({
    name: "dependency-mcp-server",
    version: "1.0.0",
  });
  server.registerTool(
    "dependency_list_repositories",
    {
      title: "List synthetic repositories",
      description:
        "List the fictional repositories available in this offline demonstration.",
      annotations,
    },
    async () => ({
      content: [
        { type: "text", text: JSON.stringify(fixture.repositories, null, 2) },
      ],
      structuredContent: { repositories: fixture.repositories },
    }),
  );
  server.registerTool(
    "dependency_analyze_impact",
    {
      title: "Explain possible downstream impact",
      description:
        "Trace consumers of a changed contract in a synthetic dependency graph. Returns cited fixture evidence, direct/transitive paths and coverage limits. Does not scan real repositories or prove breakage.",
      inputSchema: ImpactInput,
      annotations,
    },
    async (input) => {
      const result = analyzeImpact(fixture, input);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        structuredContent: result,
      };
    },
  );
  return server;
}
