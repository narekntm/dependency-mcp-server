import { GraphSchema } from "./graph.js";
export const fixture = GraphSchema.parse({
  repositories: [
    { id: "catalog-api", purpose: "Provides product data" },
    { id: "checkout", purpose: "Calculates order totals" },
    { id: "storefront", purpose: "Displays products" },
    { id: "analytics", purpose: "Aggregates order events" },
    { id: "status-page", purpose: "Independent availability page" },
  ],
  dependencies: [
    {
      consumer: "checkout",
      provider: "catalog-api",
      contract: "product.price",
      evidence: {
        id: "E1",
        path: "checkout/src/product-client.ts",
        line: 18,
        observation:
          "Synthetic consumer reads product.price to calculate totals.",
      },
    },
    {
      consumer: "storefront",
      provider: "catalog-api",
      contract: "product.price",
      evidence: {
        id: "E2",
        path: "storefront/src/product-card.ts",
        line: 24,
        observation: "Synthetic consumer formats product.price for display.",
      },
    },
    {
      consumer: "analytics",
      provider: "checkout",
      contract: "order.total",
      evidence: {
        id: "E3",
        path: "analytics/src/order-consumer.ts",
        line: 12,
        observation:
          "Synthetic consumer reads order totals produced by checkout.",
      },
    },
  ],
});
