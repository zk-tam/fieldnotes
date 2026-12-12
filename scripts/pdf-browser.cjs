// Webpack expands import.meta.url to the builder's absolute path, even in
// PDF.js's Node-only canvas factory. Keep that path out of browser chunks.
module.exports = function pdfBrowser(source) {
  return source.replace(
    "createRequire(import.meta.url)",
    'createRequire("file:///pdf.mjs")',
  );
};
