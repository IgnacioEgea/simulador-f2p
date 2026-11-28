// Genera pantalla-principal.html: la plantilla con el motor de engine/ incrustado (sin servidor).
import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
const r = await build({
  entryPoints: ["../engine/src/index.ts"], bundle: true, format: "iife", globalName: "F2P",
  minify: true, write: false, target: "es2020",
});
const motor = r.outputFiles[0].text;
const html = readFileSync("plantilla.html", "utf8").replace("/*MOTOR*/", () => motor);
writeFileSync("pantalla-principal.html", html);
console.log(`pantalla-principal.html (${(html.length / 1024).toFixed(0)} KB, motor ${(motor.length / 1024).toFixed(1)} KB)`);
