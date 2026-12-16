import { writeFileSync } from "node:fs";
import { generate, fixtures } from "../lib/data/demo";
const demo = generate();
writeFileSync("lib/data/scenario.json", JSON.stringify(demo));
writeFileSync(
  "tests/reference.json",
  JSON.stringify({
    prices: fixtures()
      .slice(-82)
      .map((d) => d.prices),
    last: demo.series.at(-1),
    matrix: demo.matrix,
  }),
);
console.log(demo.series.length, demo.series.at(-1));
