# Dependency MCP server

A small TypeScript demo of evidence-backed dependency impact analysis.

**All repositories and source references in the fixture are fictional.** This is a new educational implementation, not a release of an employer's system. The server reads an in-memory fixture; it does not scan repositories, call a model, access Jira or change code.

## Try it

Requires Node.js 22 or newer and npm.

```sh
git clone https://github.com/narekntm/dependency-mcp-server.git
cd dependency-mcp-server
npm ci
npm run check
npm run demo
```

The demo asks what may be affected if `catalog-api` changes `product.price`.

```text
catalog-api
  ├─ checkout      direct consumer, evidence E1
  │   └─ analytics transitive consumer, evidence E1 → E3
  └─ storefront    direct consumer, evidence E2

status-page        unrelated in the fixture
```

The JSON report includes each path, its illustrative file/line evidence, review priority and coverage limits. Fixture paths describe fictional evidence and do not point to source files in this repository.

## Connect an MCP host

First run `npm run build`. Add the following to your host's MCP server configuration, replacing the path with your absolute checkout path:

```json
{
  "mcpServers": {
    "dependency-demo": {
      "command": "node",
      "args": ["/absolute/path/dependency-mcp-server/dist/src/index.js"]
    }
  }
}
```

On Windows, use an absolute path such as `C:/Projects/dependency-mcp-server/dist/src/index.js`. No API key is needed. The client starts the stdio server; do not run a second server separately.

Tools:

| Tool                           | Purpose                                                     |
| ------------------------------ | ----------------------------------------------------------- |
| `dependency_list_repositories` | List the fictional repositories                             |
| `dependency_analyze_impact`    | Trace downstream consumers of a provider's changed contract |

Example arguments:

```json
{ "repository": "catalog-api", "contract": "product.price", "maxDepth": 3 }
```

## Design

```mermaid
flowchart LR
  F[Validated synthetic graph] --> A[Bounded impact traversal]
  I[Validated tool arguments] --> A
  A --> R[Cited paths and coverage limits]
  R --> M[Read-only MCP response]
```

- A consumer depends on a provider. Analysis walks the reverse direction from the changed provider to downstream consumers.
- The first hop must match the changed contract; subsequent hops flag potential downstream exposure.
- Traversal retains multiple paths and prevents cycles within each path.
- Limits on graph size, path exploration and depth bound the work. The result reports truncation.
- Direct consumers receive higher review priority. Priority is a distance heuristic, not proof of severity or breakage.
- The MCP adapter stays separate from the graph algorithm. Both are exercised in tests.
- No network access, file writes or external credentials are used by the server. The MCP transport is stdio only.

## Validation

`npm run check` compiles strict TypeScript and runs graph behavior tests plus an actual stdio client/server test. Tests cover direct/transitive evidence, unrelated contracts, depth limits, cycles, multiple paths, malformed inputs and protocol errors.

GitHub Actions runs the checks on Linux and Windows with Node 22 and 24.

## Deliberate limits

A static dependency is a reason to investigate. This demo cannot determine runtime breakage, discover undocumented consumers or prove compatibility. A production implementation would also need real extraction, freshness/provenance handling, authentication, access control and scale testing.

## Context and authorship

Created by Narek Ter-Martirosyan using AI-assisted development, with architecture, review and validation as part of the work. [Engineering case studies](https://github.com/narekntm/engineering-showcase) explain the broader experience that motivated this demonstration.

MIT license applies to the code in this repository.
