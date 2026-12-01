import { analyzeImpact } from "./graph.js";
import { fixture } from "./fixture.js";
console.log(
  JSON.stringify(
    analyzeImpact(fixture, {
      repository: "catalog-api",
      contract: "product.price",
    }),
    null,
    2,
  ),
);
