// Render multiple stills from a single bundle: node stills.mjs <outprefix> <f1,f2,...> [scale]
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import fs from "fs";
import path from "path";

const [pre, list, scale = "0.5"] = process.argv.slice(2);
fs.mkdirSync(path.dirname(path.resolve(pre + "0000.jpg")), { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts") });
const opts = { serveUrl, id: "ClassroomReel", chromiumOptions: { gl: "swangle" } };
const composition = await selectComposition(opts);
const frames = list.split(",").map(Number);
const t0 = Date.now();
for (const frame of frames) {
  await renderStill({
    ...opts,
    composition,
    frame,
    output: `${pre}${String(frame).padStart(4, "0")}.jpg`,
    imageFormat: "jpeg",
    jpegQuality: 88,
    scale: Number(scale),
    chromiumOptions: { gl: "swangle" },
  });
}
console.log("done", frames.length, "stills in", ((Date.now() - t0) / 1000).toFixed(1), "s");
