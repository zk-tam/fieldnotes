import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import config from "../next.config.mjs";

const build = readFileSync(".next/BUILD_ID", "utf8").trim();
const files = [
  "/",
  "/192.png",
  "/512.png",
  "/manifest.webmanifest",
  "/pdf.worker.min.mjs",
  ...["standard_fonts", "wasm"].flatMap((dir) =>
    readdirSync("public/" + dir)
      .filter((file) => !file.startsWith("LICENSE"))
      .map((file) => "/" + dir + "/" + file),
  ),
  ...readdirSync(".next/static", { recursive: true })
    .filter((file) => /\.(js|css|woff2)$/.test(file))
    .map((file) => "/_next/static/" + file.replaceAll("\\", "/")),
];
const workspace = pathToFileURL(process.cwd()).href;
for (const path of files) {
  if (!path.startsWith("/_next/") || !path.endsWith(".js")) continue;
  const bundle = readFileSync(path.replace("/_next/", ".next/"));
  if (bundle.includes(workspace) || bundle.includes(process.cwd())) {
    throw new Error("Local build path in browser bundle " + path);
  }
}
const samples = JSON.parse(config.env.NEXT_PUBLIC_SAMPLES).map(
  (file) => "/books/" + file,
);
const manifest = { version: "fieldnotes-" + build, files, samples };
writeFileSync(
  "public/sw.js",
  "const { version, files, samples } = " +
    JSON.stringify(manifest) +
    ";\n" +
    readFileSync("scripts/worker.js", "utf8"),
);
console.log(
  `Offline manifest: ${files.length} app files, ${samples.length} local samples`,
);
