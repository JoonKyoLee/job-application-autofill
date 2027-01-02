import { mkdir, readFile, writeFile } from "node:fs/promises";
import { Ajv2020 } from "ajv/dist/2020.js";
import standaloneCode from "ajv/dist/standalone/index.js";
import addFormats from "ajv-formats";
import { build } from "esbuild";

const root = import.meta.dirname;
const outdir = `${root}/generated`;

const schema = JSON.parse(await readFile(`${root}/../shared/profile.schema.json`, "utf8"));

// ajv는 실행 중에 코드를 만들어 검증하는데 익스텐션의 CSP가 이를 막는다.
// 그래서 검증 함수를 미리 만들어 둔다. 옵션은 shared의 스키마 테스트와 맞춘다
const ajv = new Ajv2020({ strict: true, strictRequired: false, inlineRefs: false, code: { source: true, esm: true } });
addFormats.default(ajv);

await mkdir(outdir, { recursive: true });
await build({
  stdin: { contents: standaloneCode.default(ajv, ajv.compile(schema)), resolveDir: root },
  outfile: `${outdir}/validate-profile.js`,
  bundle: true,
  format: "esm",
});
await writeFile(
  `${outdir}/validate-profile.d.ts`,
  "export default function validate(value: unknown): boolean;\n",
);
