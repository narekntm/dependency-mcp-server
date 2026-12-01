import * as z from "zod/v4";

const Repo = z.object({ id: z.string().min(1).max(80), purpose: z.string() });
const Evidence = z.object({
  id: z.string(),
  path: z.string(),
  line: z.number().int().positive(),
  observation: z.string(),
});
const Edge = z.object({
  consumer: z.string(),
  provider: z.string(),
  contract: z.string(),
  evidence: Evidence,
});
export const GraphSchema = z
  .object({
    repositories: z.array(Repo).min(1).max(100),
    dependencies: z.array(Edge).max(200),
  })
  .superRefine((graph, ctx) => {
    const ids = new Set<string>();
    graph.repositories.forEach((r, i) => {
      if (ids.has(r.id))
        ctx.addIssue({
          code: "custom",
          message: "Duplicate repository id",
          path: ["repositories", i, "id"],
        });
      ids.add(r.id);
    });
    const evidenceIds = new Set<string>();
    graph.dependencies.forEach((e, i) => {
      if (!ids.has(e.consumer) || !ids.has(e.provider))
        ctx.addIssue({
          code: "custom",
          message: "Dependency references an unknown repository",
          path: ["dependencies", i],
        });
      if (evidenceIds.has(e.evidence.id))
        ctx.addIssue({
          code: "custom",
          message: "Duplicate evidence id",
          path: ["dependencies", i, "evidence", "id"],
        });
      evidenceIds.add(e.evidence.id);
    });
  });
export type Graph = z.infer<typeof GraphSchema>;
export const ImpactInput = z.strictObject({
  repository: z
    .string()
    .min(1)
    .max(80)
    .describe("Changed provider, e.g. catalog-api"),
  contract: z
    .string()
    .min(1)
    .max(120)
    .describe("Changed contract, e.g. product.price"),
  maxDepth: z
    .number()
    .int()
    .min(1)
    .max(8)
    .default(3)
    .describe("Maximum downstream hops"),
});
export type ImpactInput = z.input<typeof ImpactInput>;

export function analyzeImpact(rawGraph: unknown, rawInput: ImpactInput) {
  const graph = GraphSchema.parse(rawGraph);
  const input = ImpactInput.parse(rawInput);
  if (!graph.repositories.some((r) => r.id === input.repository))
    throw new Error(
      "Unknown repository. Use dependency_list_repositories to choose a fixture repository.",
    );
  type Route = { repositories: string[]; evidence: z.infer<typeof Evidence>[] };
  const queue: Route[] = [{ repositories: [input.repository], evidence: [] }];
  const impacted = new Map<string, Route[]>();
  let depthLimited = false;
  let pathLimited = false;
  let explored = 0;
  while (queue.length) {
    const route = queue.shift()!;
    const provider = route.repositories.at(-1)!;
    const outgoing = graph.dependencies
      .filter(
        (e) =>
          e.provider === provider &&
          (route.evidence.length > 0 || e.contract === input.contract) &&
          !route.repositories.includes(e.consumer),
      )
      .sort(
        (a, b) =>
          a.consumer.localeCompare(b.consumer) ||
          a.evidence.id.localeCompare(b.evidence.id),
      );
    if (route.evidence.length >= input.maxDepth) {
      if (outgoing.length) depthLimited = true;
      continue;
    }
    for (const edge of outgoing) {
      if (explored >= 200) {
        pathLimited = true;
        break;
      }
      explored++;
      const next = {
        repositories: [...route.repositories, edge.consumer],
        evidence: [...route.evidence, edge.evidence],
      };
      const routes = impacted.get(edge.consumer) ?? [];
      routes.push(next);
      impacted.set(edge.consumer, routes);
      queue.push(next);
    }
    if (pathLimited) break;
  }
  return {
    changedRepository: input.repository,
    changedContract: input.contract,
    scope:
      "Synthetic fixture graph only; possible impact, not a verified breakage.",
    direction: "Paths run from the changed provider to downstream consumers.",
    impacted: Array.from(impacted)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([repository, routes]) => ({
        repository,
        relationship: routes.some((r) => r.evidence.length === 1)
          ? "direct"
          : "transitive",
        reviewPriority: routes.some((r) => r.evidence.length === 1)
          ? "high"
          : "medium",
        reason:
          "Review priority follows dependency distance; it is not a severity prediction.",
        paths: routes,
      })),
    coverage: {
      maxDepth: input.maxDepth,
      depthLimited,
      pathLimited,
      unknowns: [
        "Runtime behavior",
        "Undocumented consumers",
        "Whether the proposed change is backward compatible",
      ],
    },
  };
}
