// The local book folder is intentionally never an input to this build step.
import { mkdir, writeFile, unlink, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { access } from "../src/readings.ts";

const dir = "public/reading-cache";
const index = dir + "/index.json";
const enabled =
  (process.env.FIELDNOTES_PREPARE_READINGS ?? process.env.VERCEL) === "1";

// The scanned course excerpt can take minutes as one sequential response.
// Read a few bounded ranges concurrently, validating each piece before use.
async function download(url, split) {
  const signal = AbortSignal.timeout(180000);
  async function read(range) {
    const response = await fetch(url, {
      redirect: "error",
      signal,
      headers: range ? { Range: range, "Accept-Encoding": "identity" } : {},
    });
    if (!response.ok || !response.body) throw Error("Unavailable");
    const parts = [];
    let size = 0;
    for await (const part of response.body) {
      size += part.length;
      if (size > 16 * 1024 * 1024) throw Error("Exceeded preview size limit");
      parts.push(part);
    }
    return {
      bytes: Buffer.concat(parts),
      range: response.headers.get("content-range"),
    };
  }
  const first = await read(split ? "bytes=0-65535" : undefined);
  if (!first.range) return first.bytes;
  const total = Number(first.range.match(/^bytes 0-65535\/(\d+)$/)?.[1]);
  if (!total || total > 16 * 1024 * 1024 || first.bytes.length !== 65536)
    throw Error("Invalid size");
  const chunk = Math.ceil((total - 65536) / 4);
  const parts = await Promise.all(
    Array.from({ length: 4 }, async (_, i) => {
      const start = 65536 + i * chunk;
      const end = Math.min(total, start + chunk) - 1;
      const { bytes, range } = await read("bytes=" + start + "-" + end);
      if (
        range !== "bytes " + start + "-" + end + "/" + total ||
        bytes.length !== end - start + 1
      )
        throw Error("Incomplete range");
      return bytes;
    }),
  );
  return Buffer.concat([first.bytes, ...parts]);
}

if (enabled) {
  await mkdir(dir, { recursive: true });
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const { createCanvas } = await import("@napi-rs/canvas");
  const cache = {};
  const version = createHash("sha256")
    .update(await readFile(import.meta.filename))
    .digest("hex")
    .slice(0, 8);
  const sources = access.flatMap(
    ({ slug, sample, selection, sampleRotation }) => [
      [slug + "-preview.pdf", sample, sampleRotation ?? 0],
      ...(selection ? [[slug + "-chapters.pdf", selection, 0]] : []),
    ],
  );
  // Start the slowest origin early. Keep rendering concurrency bounded.
  async function worker() {
    while (sources.length) {
      const [file, url, rotation] = sources.shift();
      let task;
      try {
        const data = await download(
          url,
          file === "pyramid-principle-preview.pdf",
        );
        if (!data.subarray(0, 5).equals(Buffer.from("%PDF-")))
          throw Error("Invalid PDF");
        const hash = createHash("sha256")
          .update(data)
          .digest("hex")
          .slice(0, 16);
        task = getDocument({
          data: new Uint8Array(data),
          verbosity: 0,
          standardFontDataUrl: process.cwd() + "/public/standard_fonts/",
          wasmUrl: process.cwd() + "/public/wasm/",
        });
        const doc = await task.promise;
        if (doc.numPages > 200) throw Error("Exceeded preview page limit");
        const folder = dir + "/" + version + "-" + hash;
        await mkdir(folder, { recursive: true });
        for (let n = 1; n <= doc.numPages; n++) {
          const page = await doc.getPage(n);
          const angle = (page.rotate + rotation) % 360;
          const base = page.getViewport({ scale: 1, rotation: angle });
          const viewport = page.getViewport({
            scale: Math.min(1680 / base.width, 2300 / base.height),
            rotation: angle,
          });
          const canvas = createCanvas(
            Math.ceil(viewport.width),
            Math.ceil(viewport.height),
          );
          await page.render({ canvas, viewport }).promise;
          await writeFile(
            folder + "/" + n + ".webp",
            await canvas.encode("webp", 86),
          );
          page.cleanup();
          canvas.width = 1;
        }
        cache[file] = {
          root: "/" + folder.slice("public/".length),
          numPages: doc.numPages,
        };
        console.log("Prepared", file, doc.numPages, "pages");
      } catch (error) {
        console.warn("Using live reader for", file, error.message);
      } finally {
        await task?.destroy();
      }
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  await writeFile(index, JSON.stringify(cache));
} else {
  await unlink(index).catch((error) => {
    if (error.code !== "ENOENT") throw error;
  });
}
