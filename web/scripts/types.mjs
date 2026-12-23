// Rebuild src/api/types.ts from the Pydantic schema. Never edit types.ts by hand:
// change backend/replay/models.py, then run `npm run types`.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { compile } from "json-schema-to-typescript";

const schema = JSON.parse(
  execFileSync("uv", ["run", "--project", "../backend", "replay", "schema"], { encoding: "utf8" }),
);
const ts = await compile(schema, "Api", {
  bannerComment:
    "/* Generated from backend/replay/models.py by `npm run types`. Don't edit by hand. */",
  additionalProperties: false,
  unreachableDefinitions: false,
  format: true,
});
writeFileSync(new URL("../src/api/types.ts", import.meta.url), ts);
console.log("Wrote src/api/types.ts");
