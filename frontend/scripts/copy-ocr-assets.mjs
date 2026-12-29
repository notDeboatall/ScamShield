import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  statSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendRoot = path.resolve(__dirname, "..");
const nodeModulesDir = path.join(frontendRoot, "node_modules");

const publicOcrDir = path.join(frontendRoot, "public", "ocr");
const publicCoreDir = path.join(publicOcrDir, "core");
const publicLangDir = path.join(publicOcrDir, "lang");

const LANGUAGES = ["eng", "hin", "ori"];
const REQUIRED_CORE_FILES = [
  "tesseract-core-lstm.wasm.js",
  "tesseract-core-lstm.wasm",
  "tesseract-core-simd-lstm.wasm.js",
  "tesseract-core-simd-lstm.wasm",
  "tesseract-core-relaxedsimd-lstm.wasm.js",
  "tesseract-core-relaxedsimd-lstm.wasm",
];
const CORE_FILE_PATTERN = /^tesseract-core.*\.(?:js|wasm)$/;

function formatBytes(bytes) {
  const mb = bytes / (1024 * 1024);
  return `${bytes.toLocaleString("en-US").padStart(12)} B  (${mb.toFixed(2).padStart(5)} MB)`;
}

function assertExists(filePath, description) {
  if (!existsSync(filePath)) {
    throw new Error(`Missing required OCR asset (${description}): ${filePath}`);
  }
}

function main() {
  // Validate required worker file
  const tesseractDistDir = path.join(nodeModulesDir, "tesseract.js", "dist");
  const workerSrc = path.join(tesseractDistDir, "worker.min.js");
  const workerLicenseSrc = path.join(tesseractDistDir, "worker.min.js.LICENSE.txt");
  assertExists(workerSrc, "tesseract.js worker script");

  // Validate core directory and matching files
  const coreSrcDir = path.join(nodeModulesDir, "tesseract.js-core");
  assertExists(coreSrcDir, "tesseract.js-core package directory");

  const coreEntries = readdirSync(coreSrcDir)
    .filter((name) => CORE_FILE_PATTERN.test(name))
    .sort();

  if (coreEntries.length === 0) {
    throw new Error(
      `No tesseract-core*.js / *.wasm / *.wasm.js files found in ${coreSrcDir}`,
    );
  }

  for (const requiredCore of REQUIRED_CORE_FILES) {
    if (!coreEntries.includes(requiredCore)) {
      throw new Error(
        `Missing expected tesseract.js-core file "${requiredCore}" in ${coreSrcDir}`,
      );
    }
  }

  // Validate language data files (4.0.0_best_int matches Tesseract v7 LSTM_ONLY)
  const langSources = LANGUAGES.map((lang) => {
    const src = path.join(
      nodeModulesDir,
      "@tesseract.js-data",
      lang,
      "4.0.0_best_int",
      `${lang}.traineddata.gz`,
    );
    assertExists(src, `traineddata for ${lang}`);
    return { lang, src };
  });

  // Clean and recreate output directories idempotently
  rmSync(publicOcrDir, { recursive: true, force: true });
  mkdirSync(publicCoreDir, { recursive: true });
  mkdirSync(publicLangDir, { recursive: true });

  const copied = [];

  function copyAndRecord(src, dest) {
    copyFileSync(src, dest);
    const size = statSync(dest).size;
    const rel = path.relative(frontendRoot, dest).split(path.sep).join("/");
    copied.push({ rel, size });
  }

  // 1. Worker script (and optional license notice)
  copyAndRecord(workerSrc, path.join(publicOcrDir, "worker.min.js"));
  if (existsSync(workerLicenseSrc)) {
    copyAndRecord(
      workerLicenseSrc,
      path.join(publicOcrDir, "worker.min.js.LICENSE.txt"),
    );
  }

  // 2. All tesseract-core variants (.js, .wasm, .wasm.js)
  for (const name of coreEntries) {
    copyAndRecord(path.join(coreSrcDir, name), path.join(publicCoreDir, name));
  }

  // 3. Language models (4.0.0_best_int)
  for (const { lang, src } of langSources) {
    copyAndRecord(src, path.join(publicLangDir, `${lang}.traineddata.gz`));
  }

  // Print concise summary table
  const maxNameLen = Math.max(...copied.map((item) => item.rel.length), 4);
  const totalBytes = copied.reduce((sum, item) => sum + item.size, 0);
  const divider = "-".repeat(maxNameLen + 28);

  console.log("Copied self-hosted OCR assets:");
  console.log(divider);
  console.log(`${"File".padEnd(maxNameLen)}  ${"Size".padStart(25)}`);
  console.log(divider);
  for (const item of copied) {
    console.log(`${item.rel.padEnd(maxNameLen)}  ${formatBytes(item.size)}`);
  }
  console.log(divider);
  console.log(
    `${`TOTAL (${copied.length} files)`.padEnd(maxNameLen)}  ${formatBytes(totalBytes)}`,
  );
}

try {
  main();
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[copy-ocr-assets] ERROR: ${message}`);
  process.exit(1);
}
