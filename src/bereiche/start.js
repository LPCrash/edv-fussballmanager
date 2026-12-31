/* Startseite: neues Spiel oder weiterspielen */
import { LIGEN, VEREINE } from "../datenbank/index.js";
import { begrenze } from "../kern/helfer.js";
import { DEUTSCHE_LIGEN, SPIELTAGE, neuesSpiel } from "../kern/liga.js";
import { praesident } from "../kern/vorstand.js";
import { istWinter } from "../kern/vorbereitung.js";
import { ladeHerunter } from "../oberflaeche/ausgabe.js";
import { $, sicher } from "../oberflaeche/bausteine.js";
import { MANAGERFARBEN, farbwahl } from "../oberflaeche/markierung.js";
import {
  NAME_MAX,
  UNLESBAR,
  neueMarktseite,
  ordneTabellenseite,
  setzeSpiel,
  speicher,
  standname,
  zustand,
} from "../oberflaeche/zustand.js";
import { VERSION } from "../version.js";

/** Springt in der README zum Abschnitt dieser Version. */
const PATCHNOTES = `https://github.com/LPCrash/edv-fussballmanager/blob/main/README.md#v${VERSION}`;

const freierPlatz = () => zustand.gespeichert.findIndex((S) => !S);

/** Farben der anderen Manager, die beim neuen Spiel mitmachen: je Farbe, wer sie hat. */
const vergebeneFarben = (i) => {
  const { n, names, farben } = zustand.einrichtung;
  return Object.fromEntries(
    farben.slice(0, n).flatMap((f, k) => (k === i ? [] : [[f, sicher(names[k].trim() || `Manager ${k + 1}`)]])),
  );
};

/** Unter der Vereinswahl: wer dort Präsident ist und wie er tickt. */
export function chefzeile(verein) {
  const p = praesident(verein);
  return `Präsident ${sicher(p.name)}: <span class="c">${p.titel}</span>. <span class="dim">${p.regel}</span>`;
}

/** Knopf zum Herunterladen, darunter das Ergebnis. */
const herunterladen = (i) =>
  `<button data-a="sdatei" data-v="${i}" class="breit">Herunterladen</button><p id="datei${i}" role="status" class="c">${
    zustand.ausgabe?.platz === i ? sicher(zustand.ausgabe.text) : ""
  }</p>`;

/** Ein Platz, dessen Spielstand sich nicht lesen lässt. Frei wird er nur, wenn der Spieler es bestätigt. */
function unlesbarerPlatz(i) {
  const offen = zustand.umbau?.platz === i;
  return `<div class="akte"><p class="r">Platz ${i + 1}: nicht lesbar</p><p class="dim">Hier liegt ein Spielstand, den das Spiel nicht öffnen kann. Er bleibt unberührt, vielleicht klappt es mit der nächsten Version wieder.</p>${
    offen
      ? `<p class="r">Wirklich freigeben? Der Spielstand ist dann für immer weg.</p><div class="row"><button data-a="sweg" data-v="${i}">Ja, freigeben</button><button data-a="szu" data-v="${i}" class="go">Behalten</button></div>`
      : `${herunterladen(i)}<button data-a="sfrag" data-v="${i}" class="breit">Platz freigeben</button>`
  }</div>`;
}

/** Ein Speicherplatz: Name, Stand der Dinge und Knöpfe, auf Wunsch zum Umbenennen oder Löschen. */
function speicherplatz(S, i) {
  if (!S) return `<div class="akte"><p class="dim">Platz ${i + 1}: frei</p></div>`;
  if (S === UNLESBAR) return unlesbarerPlatz(i);
  const { art, platz, name } = zustand.umbau || {},
    offen = platz === i ? art : "",
    knopf = (a, text, klasse = "") => `<button data-a="${a}" data-v="${i}" class="${klasse}">${text}</button>`,
    vereine = S.hum.map((h) => `${sicher(h.n)} (${sicher(S.clubs[h.club].s)})`).join(", ");
  return `<div class="akte"><p class="y">${sicher(standname(S))}</p><p>Saison ${S.season}, ${istWinter(S) ? "Winterpause" : S.vorb ? "Vorbereitung" : S.rd < SPIELTAGE ? `Spieltag ${S.rd + 1}` : S.phase === "end" ? "Saisonabschluss" : "Endspiele"}${S.live ? ', <span class="c">Spiel unterbrochen</span>' : ""}</p><p class="dim">${vereine}</p>${
    offen === "name"
      ? `<label for="umbau">Neuer Name</label><input id="umbau" maxlength="${NAME_MAX}" value="${sicher(name)}"><div class="row">${knopf("sname", "Übernehmen", "go")}${knopf("szu", "Abbrechen")}</div>`
      : offen === "weg"
        ? `<p class="r">Wirklich löschen? Das lässt sich nicht rückgängig machen.</p><div class="row">${knopf("sweg", "Ja, löschen")}${knopf("szu", "Behalten", "go")}</div>`
        : `${knopf("load", "Weiterspielen", "go breit")}<div class="row">${knopf("sumb", "Umbenennen")}${knopf("sfrag", "Löschen")}</div>${herunterladen(i)}`
  }</div>`;
}

export function ansicht() {
  const belegt = zustand.gespeichert.some(Boolean),
    frei = freierPlatz();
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
 <div class="box" style="margin-top:0"><h1><span style="display:block;font-size:clamp(96px,30vw,150px);line-height:.8;letter-spacing:.06em">EDV</span><span style="display:block;font-size:clamp(25px,7vw,40px);color:#fff;margin-top:8px">Elfmeter, Dusel, Verlängerung</span></h1><p style="margin-top:8px">Der Fußballmanager für Leute, die Videotext vermissen.</p><p class="c"><a class="version" href="${PATCHNOTES}" target="_blank" rel="noopener">Version ${VERSION}</a>. Bitte Diskette 2 einlegen.</p></div>
 ${belegt ? `<div class="box"><h2>Spielstände</h2>${zustand.gespeichert.map(speicherplatz).join("")}</div>` : ""}
 <div class="box"><h2>Neues Spiel</h2>${frei < 0 ? `<p>Alle drei Speicherplätze sind belegt. Mach oben einen frei, wenn du neu anfangen willst.</p></div>` : `<label for="stand">Name des Spielstands</label><input id="stand" maxlength="${NAME_MAX}" placeholder="${belegt ? "z. B. Mit Freunden" : "z. B. Meine Karriere"}" value="${sicher(zustand.einrichtung.stand || "")}" style="margin-bottom:14px"><p>Wie viele Manager spielen abwechselnd?</p><div class="row" style="margin:8px 0 14px">${[1, 2, 3, 4].map((n) => `<button data-a="num" data-v="${n}" class="${n === zustand.einrichtung.n ? "on" : ""}">${n}</button>`).join("")}</div>
 <div class="club">${Array.from(
   {
     length: zustand.einrichtung.n,
   },
   (_, i) =>
     `<div><label for="nm${i}">Manager ${i + 1}</label><input id="nm${i}" maxlength="14" placeholder="Name" value="${sicher(zustand.einrichtung.names[i])}"><label for="cl${i}" style="margin-top:6px">Verein</label><select id="cl${i}">${o(zustand.einrichtung.cl[i])}</select><p id="chef${i}" class="chefzeile">${chefzeile(zustand.einrichtung.cl[i])}</p><p style="margin-top:6px">Farbe</p>${farbwahl("startfarbe", zustand.einrichtung.farben[i], vergebeneFarben(i), (n) => `${i}/${n}`)}</div>`,
 ).join("")}</div>
 <p class="r" id="hinweis" role="alert" style="margin:8px 0">${zustand.hinweis}</p><button class="${belegt ? "" : "go"}" data-a="start" style="width:100%">Anpfiff</button>
 <p class="dim" style="margin-top:10px">Wenige Sterne: kleines Stadion, aber auch bescheidenere Ziele. Wer aus der 3. Liga absteigt, ist seinen Job los. Alle Vereine und Personen sind erfunden.</p></div>`}`;
}

/** Ein anderes Spiel beginnt: Nichts von der Anzeige des vorigen bleibt übrig. */
function beginne() {
  Object.assign(zustand, { reiter: "buero", posten: null, laune: null, schrank: false, bereit: false, markiert: null, umbau: null, ausgabe: null });
  neueMarktseite();
  ordneTabellenseite();
}

export const aktionen = {
  load(v) {
    zustand.platz = +v;
    setzeSpiel(zustand.gespeichert[+v]);
    beginne();
    if (zustand.spiel.phase === "match") zustand.spiel.phase = "office";
    if (zustand.spiel.hum[zustand.spiel.turn]?.trainiert) zustand.reiter = "team";
  },
  sumb(v) {
    zustand.umbau = { art: "name", platz: +v, name: standname(zustand.gespeichert[+v]) };
  },
  sfrag(v) {
    zustand.umbau = { art: "weg", platz: +v };
  },
  szu() {
    zustand.umbau = null;
  },
  sname(v) {
    const S = zustand.gespeichert[+v];
    S.name = zustand.umbau.name.trim();
    speicher.set(S, +v);
    zustand.umbau = null;
  },
  sweg(v) {
    speicher.loesche(+v);
    zustand.umbau = zustand.ausgabe = null;
    speicher.liesAlle();
  },
  /** Die Antwort kommt später. Bis dahin tippt vielleicht schon jemand einen Namen, deshalb ändert sich nur die Zeile. */
  async sdatei(v) {
    const ausgabe = (zustand.ausgabe = { platz: +v, text: "" });
    ausgabe.text = await ladeHerunter(+v);
    const zeile = zustand.ausgabe === ausgabe && $("#datei" + v);
    if (zeile) zeile.textContent = ausgabe.text;
  },
  /** Zurück zur Startseite, um einen anderen Spielstand zu wählen. */
  menue() {
    speicher.set();
    /* Ohne Sicherung wäre das Spiel weg */
    if (zustand.ungesichert) return;
    zustand.spiel = null;
    zustand.einrichtung.stand = "";
    speicher.liesAlle();
  },
  num(v) {
    const e = zustand.einrichtung;
    e.n = +v;
    zustand.hinweis = "";
    /* Wer neu dazukommt, weicht auf eine freie Farbe aus, falls seine schon weg ist */
    for (let i = 1; i < e.n; i++) {
      const weg = e.farben.slice(0, i);
      if (weg.includes(e.farben[i])) e.farben[i] = MANAGERFARBEN.findIndex((_, f) => !weg.includes(f));
    }
  },
  startfarbe(v) {
    const [i, f] = v.split("/").map(Number);
    if (!vergebeneFarben(i)[f]) zustand.einrichtung.farben[i] = f;
  },
  start() {
    const platz = freierPlatz();
    if (platz < 0) return;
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
        farbe: zustand.einrichtung.farben[i],
      })),
    );
    zustand.spiel.name = (zustand.einrichtung.stand || "").trim();
    zustand.platz = platz;
    beginne();
    speicher.set();
  },
};
