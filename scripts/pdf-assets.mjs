import { copyFileSync } from "node:fs";

// Serve the worker with the same version as the dynamically imported PDF.js.
copyFileSync(
  "node_modules/pdfjs-dist/build/pdf.worker.min.mjs",
  "public/pdf.worker.min.mjs",
);
