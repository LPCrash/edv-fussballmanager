/* Baut aus src/ das fertige Spiel als eine HTML-Datei.
   index.html          eigenständig, Schrift eingebettet, für GitHub Pages und zum Weitergeben
   dist/artefakt.html  dieselbe Fassung für das Claude-Artefakt, Schrift von Google Fonts */
import { build } from "esbuild";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const wurzel = fileURLToPath(new URL("..", import.meta.url));
const lies = (datei, art = "utf8") => readFile(wurzel + "src/" + datei, art);

export async function baue() {
  const js = await build({
    entryPoints: [wurzel + "src/main.js"],
    absWorkingDir: wurzel,
    bundle: true,
    format: "iife",
    target: "es2022",
    charset: "utf8",
    write: false,
  });
  const [vorlage, stil, schrift] = await Promise.all([
    lies("index.html"),
    lies("oberflaeche/stil.css"),
    lies("oberflaeche/VT323.woff2", "base64"),
  ]);
  const seite = (kopf) =>
    vorlage
      .replace("<!--SCHRIFT-->", () => kopf)
      .replace("/*STIL*/", () => stil.trim())
      .replace("/*SPIEL*/", () => js.outputFiles[0].text.trim());
  return {
    webseite: seite(
      `<style>@font-face{font-family:VT323;src:url(data:font/woff2;base64,${schrift}) format("woff2")}</style>`,
    ),
    artefakt: seite(
      `<meta name="claude:search" content="Ein spielbarer Arcade-Fußballmanager im Browser, im Look von Videotext und frühen 90er-Computerspielen. Ein bis vier Manager spielen abwechselnd an einem Gerät, stellen auf, trainieren, wirtschaften und erleben den Spieltag als Text-Konferenz. Erfundene Vereine, drei Ligen mit Auf- und Abstieg, Auslandsligen, deutscher Pokal, drei Europapokale, Transfermarkt, Jugendspieler, Tabelle und Zufallsereignisse. Football manager, Hotseat, Retro, Textmodus.">\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=VT323&display=swap">`,
    ),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { webseite, artefakt } = await baue();
  await mkdir(wurzel + "dist", { recursive: true });
  await writeFile(wurzel + "index.html", webseite);
  await writeFile(wurzel + "dist/artefakt.html", artefakt);
  console.log(`index.html gebaut (${Math.round(Buffer.byteLength(webseite) / 1024)} KB)`);
}
