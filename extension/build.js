import { cp, rm } from "node:fs/promises";
import { build } from "esbuild";

const root = import.meta.dirname;
const outdir = `${root}/dist`;

await rm(outdir, { recursive: true, force: true });
await cp(`${root}/public`, outdir, { recursive: true });

// 주입하는 스크립트는 import를 쓸 수 없어서 파일마다 하나로 묶는다
await build({
  entryPoints: ["popup", "service-worker", "content"].map((name) => `${root}/src/${name}.ts`),
  outdir,
  bundle: true,
  format: "iife",
  target: "chrome120",
});
