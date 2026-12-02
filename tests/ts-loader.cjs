// Testler için küçük yükleyici: .ts dosyalarını TypeScript ile anında derler ve
// "@/..." yollarını src/ altına çevirir. Ek paket gerektirmez.
const fs = require("fs");
const path = require("path");
const Module = require("module");
const ts = require("typescript");

const SRC = path.resolve(__dirname, "..", "src");

const resolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  if (request.startsWith("@/")) request = path.join(SRC, request.slice(2));
  return resolve.call(this, request, ...rest);
};

function compile(module, filename) {
  const source = fs.readFileSync(filename, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
      jsx: ts.JsxEmit.ReactJSX,
    },
    fileName: filename,
  });
  module._compile(outputText, filename);
}
require.extensions[".ts"] = compile;
require.extensions[".tsx"] = compile;
