/* Startseite: neues Spiel oder weiterspielen */
import { LIGEN, VEREINE } from "../datenbank/index.js";
import { begrenze } from "../kern/helfer.js";
import { DEUTSCHE_LIGEN, SPIELTAGE, neuesSpiel } from "../kern/liga.js";
import { sicher } from "../oberflaeche/bausteine.js";
import { speicher, zustand } from "../oberflaeche/zustand.js";
import { VERSION } from "../version.js";

export function ansicht() {
  const o = (sel, i) =>
    LIGEN.filter((l) => DEUTSCHE_LIGEN.includes(l.id))
      .map(
        (l) =>
          `<optgroup label="${l.name}">${VEREINE.map((c, k) =>
            c.liga === l.id
              ? `<option value="${k}" ${k === sel ? "selected" : ""}>${sicher(c.name)} (${"★".repeat(begrenze(Math.round(c.staerke - 2.3), 1, 5))})</option>`
              : "",
          ).join("")}</optgroup>`,
      )
      .join("");
  return `<div style="margin:0 -16px"><canvas id="pix" width="240" height="120" role="img" aria-label="Pixelbild: Trainer im Trenchcoat vor einem Flutlichtstadion"></canvas></div>
 <div class="box" style="margin-top:0"><h1><span style="display:block;font-size:clamp(96px,30vw,150px);line-height:.8;letter-spacing:.06em">EDV</span><span style="display:block;font-size:clamp(25px,7vw,40px);color:#fff;margin-top:8px">Elfmeter, Dusel, Verlängerung</span></h1><p style="margin-top:8px">Der Fußballmanager für Leute, die Videotext vermissen.</p><p class="c">Version ${VERSION}. Bitte Diskette 2 einlegen.</p></div>
 ${zustand.gespeichert ? `<div class="box"><h2>Angefangenes Spiel</h2><p style="margin-bottom:8px">Saison ${zustand.gespeichert.season}, ${zustand.gespeichert.vorb ? "Vorbereitung" : `Spieltag ${Math.min(SPIELTAGE, zustand.gespeichert.rd + 1)}`}: ${zustand.gespeichert.hum.map((h) => sicher(h.n)).join(", ")}</p><button class="go" data-a="load" style="width:100%">Weiterspielen</button></div>` : ""}
 <div class="box"><h2>Neues Spiel</h2><p>Wie viele Manager spielen abwechselnd?</p><div class="row" style="margin:8px 0 14px">${[1, 2, 3, 4].map((n) => `<button data-a="num" data-v="${n}" class="${n === zustand.einrichtung.n ? "on" : ""}">${n}</button>`).join("")}</div>
 <div class="club">${Array.from(
   {
     length: zustand.einrichtung.n,
   },
   (_, i) =>
     `<div><label for="nm${i}">Manager ${i + 1}</label><input id="nm${i}" maxlength="14" placeholder="Name" value="${sicher(zustand.einrichtung.names[i])}"><label for="cl${i}" style="margin-top:6px">Verein</label><select id="cl${i}">${o(zustand.einrichtung.cl[i])}</select></div>`,
 ).join("")}</div>
 <p class="r" role="alert" style="margin:8px 0">${zustand.hinweis}</p><button class="${zustand.gespeichert ? "" : "go"}" data-a="start" style="width:100%">Anpfiff</button>
 <p class="dim" style="margin-top:10px">Wenige Sterne: kleines Stadion, aber auch bescheidenere Ziele. Aus der 3. Liga geht es immerhin nicht weiter runter. Alle Vereine und Personen sind erfunden.</p></div>`;
}

export const aktionen = {
  load() {
    zustand.spiel = zustand.gespeichert;
    zustand.posten = null;
    zustand.bereit = false;
    if (zustand.spiel.phase === "match") zustand.spiel.phase = "office";
  },
  num(v) {
    zustand.einrichtung.n = +v;
  },
  start() {
    const c = zustand.einrichtung.cl.slice(0, zustand.einrichtung.n);
    if (new Set(c).size < c.length) {
      zustand.hinweis = "Bitte verschiedene Vereine wählen. Zwei Trainer auf einer Bank gibt Streit.";
      return;
    }
    zustand.hinweis = "";
    zustand.spiel = neuesSpiel(
      c.map((k, i) => ({
        n: zustand.einrichtung.names[i].trim() || "Manager " + (i + 1),
        club: k,
      })),
    );
    zustand.reiter = "buero";
    zustand.bereit = false;
    speicher.set();
  },
};
