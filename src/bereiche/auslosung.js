/* Pokalauslosung: Eine Losfee zieht die Spiele der Manager aus der Lostrommel, nach der ersten Woche der
   Vorbereitung und nach jeder Pokalrunde. Ausgelost ist da schon alles (`losaus` in europa.js), hier wird es nur gezeigt. */
import { AUSLOSUNG, POKALE } from "../datenbank/index.js";
import { eigenePaarungen, offeneAuslosungen, pokaltermine, rundenname, rundennummer } from "../kern/europa.js";
import { waehle, zufall } from "../kern/helfer.js";
import { pokaldatum } from "../kern/kalender.js";
import { ligaVon, ligadaten } from "../kern/liga.js";
import { vereinsstaerke } from "../kern/verein.js";
import { zeichne } from "../oberflaeche/anzeige.js";
import { $, ergebnisliste, fussleiste, sicher } from "../oberflaeche/bausteine.js";
import { markierer } from "../oberflaeche/markierung.js";
import { zustand } from "../oberflaeche/zustand.js";

/** So lange dreht sich die Trommel, und so oft mischen sich dabei die Kugeln, in Millisekunden. */
const DREHEN = 1500,
  MISCHEN = 110;
/** Ab diesem Unterschied in der Stärke gilt ein Gegner als Favorit oder Außenseiter. */
const KLAR = 1;

/* ---------- Trommel ---------- */

/** Links, Platz für Kugeln, rechts */
const TROMMEL = [
  ["    .-", 0, "-.    "],
  ["  .'", 15, "'.  "],
  [" /", 19, "\\ "],
  ["|", 21, "|"],
  ["|", 21, "|"],
  [" \\", 19, "/ "],
  ["  '.", 15, ".'  "],
  ["    '-", 0, "-'    "],
  ["     /|", 0, "|\\     "],
];
const KUGELN = [
  ["O", "y"],
  ["O", "c"],
  ["o", "p"],
  [".", "dim"],
];

/** Neu gemischte Trommel als HTML. Unten liegen mehr Kugeln als oben, beim Drehen überall gleich viele. */
const trommel = (dreht) =>
  TROMMEL.map(([links, platz, rechts], z) => {
    const fuell = z === 8 ? " ".repeat(9) : "-".repeat(11),
      innen = platz
        ? Array.from({ length: platz }, () => {
            if (zufall() >= (dreht ? 0.3 : z * 0.1 - 0.05)) return " ";
            const [k, farbe] = waehle(KUGELN);
            return `<span class="${farbe}">${k}</span>`;
          }).join("")
        : fuell;
    return sicher(links) + innen + sicher(rechts);
  }).join("\n");

/* ---------- Ablauf ---------- */

let letzteFee = null;

/** Die laufende Auslosung. `nr` ist die Paarung, `schritt` 0 verdeckt, 1 eigener Verein, 2 beide. Nach
    dem Neuladen beginnt sie bei diesem Pokal von vorn, Gegner und Heimrecht bleiben dieselben. */
function aktuell() {
  const S = zustand.spiel,
    k = offeneAuslosungen(S)[0],
    runde = S.eu[k].runden.at(-1);
  if (zustand.los?.runde !== runde) {
    letzteFee = waehle(AUSLOSUNG.feen.filter((f) => f !== letzteFee));
    zustand.los = { k, runde, nr: 0, schritt: 0, dreht: false, alles: false, spruch: "", fee: letzteFee, bild: trommel() };
  }
  return zustand.los;
}

/** Der Verein, dessen Los zuerst gezogen wird: bei zwei Managern der erste in der Reihenfolge. */
const eigener = (p) => zustand.spiel.hum.map((h) => h.club).find((c) => c === p.a || c === p.b);

const termine = (k) => pokaltermine(k, rundennummer(zustand.spiel, k), zustand.spiel.eu[k]);

function spruchZumEigenen(k, p) {
  const { einzeln, neutral } = termine(k),
    heim = p.a === eigener(p);
  return waehle(AUSLOSUNG.eigener[neutral ? "neutral" : (heim ? "heim" : "gast") + (einzeln ? "" : "hin")]);
}

function spruchZumGegner(k, p) {
  const S = zustand.spiel,
    v = eigener(p),
    g = p.a === v ? p.b : p.a,
    d = vereinsstaerke(S.clubs[g]) - vereinsstaerke(S.clubs[v]),
    lage = S.hum.some((h) => h.club === g)
      ? "manager"
      : k === "P" && !ligaVon(S, g)
        ? "amateur"
        : d > KLAR
          ? "stark"
          : d < -KLAR
            ? "schwach"
            : k === "P"
              ? "gleich"
              : "europa";
  return waehle(AUSLOSUNG.gegner[lage]).replace("{v}", S.clubs[v].s).replace("{g}", S.clubs[g].s);
}

let mischt = 0,
  wartet = 0;

function halteAn() {
  clearInterval(mischt);
  clearTimeout(wartet);
}

/** Dreht die Trommel und deckt danach den nächsten Verein auf. */
function ziehe(los) {
  halteAn();
  los.dreht = true;
  if (!matchMedia("(prefers-reduced-motion:reduce)").matches)
    mischt = setInterval(() => {
      const e = $("#trommel");
      if (e) e.innerHTML = trommel(true);
    }, MISCHEN);
  wartet = setTimeout(() => {
    halteAn();
    if (zustand.los !== los) return;
    deckeAuf(los);
    zeichne(true);
  }, DREHEN);
}

export function deckeAuf(los) {
  const p = eigenePaarungen(zustand.spiel, los.k)[los.nr];
  los.dreht = false;
  los.schritt++;
  los.spruch = los.schritt === 1 ? spruchZumEigenen(los.k, p) : spruchZumGegner(los.k, p);
  los.bild = trommel();
}

/* ---------- Ansicht ---------- */

/** Liga, Land oder Amateurverein, bei Vereinen der Manager auch deren Name. */
function herkunft(k, i) {
  const S = zustand.spiel,
    l = ligaVon(S, i),
    h = S.hum.find((q) => q.club === i);
  return (h ? h.n + ", " : "") + (l ? ligadaten(l.id)[k === "P" ? "name" : "land"] : S.clubs[i].land || "Amateure");
}

function paarung({ k, schritt }, p) {
  const v = eigener(p),
    platz = (i) =>
      schritt > (i === v ? 0 : 1)
        ? `<div ${markierer()(i)}>${sicher(zustand.spiel.clubs[i].n)}<small>${sicher(herkunft(k, i))}</small></div>`
        : '<div class="zu">???</div>';
  return `<div class="los">${platz(p.a)}<p class="dim">gegen</p>${platz(p.b)}</div>`;
}

function ziehung(los, eigene) {
  const { nr, schritt, dreht, fee } = los,
    letzte = nr === eigene.length - 1,
    knopf =
      schritt < 2
        ? `<button class="go" data-a="losziehen" ${dreht ? "disabled" : ""}>${schritt ? "Gegner ziehen" : "Los ziehen"}</button>`
        : `<button class="go" data-a="losweiter">${letzte ? "Alle Paarungen" : "Nächstes Los"}</button>`;
  return `${eigene.length > 1 ? `<p class="dim">Los ${nr + 1} von ${eigene.length}</p>` : ""}<pre id="trommel" aria-hidden="true">${los.bild}</pre>${paarung(los, eigene[nr])}<p class="ansage" role="status">${
    dreht
      ? "Die Trommel dreht sich …"
      : schritt
        ? sicher(los.spruch)
        : `<span class="c">${sicher(fee.name)}:</span> „${sicher(fee.gruss)}“`
  }</p>${fussleiste(`${knopf}${schritt === 2 && letzte ? "" : '<button data-a="losalles">Überspringen</button>'}`)}`;
}

function alle(los, eigene) {
  const S = zustand.spiel,
    danach = offeneAuslosungen(S)[1],
    weitere = los.runde.filter((p) => !eigene.includes(p)),
    liste = (l) => ergebnisliste(l.map(({ a, b }) => ({ h: a, a: b, erg: ["–", "–"], wb: los.k })));
  return `<div class="paarungen"><h2>${eigene.length > 1 ? "Eure Spiele" : S.hum.length > 1 ? "Euer Spiel" : "Dein Spiel"}</h2>${liste(eigene)}${
    termine(los.k).einzeln ? "" : '<p class="dim">Das Hinspiel findet beim linken Verein statt.</p>'
  }${weitere.length ? `<h2>Weitere Paarungen</h2>${liste(weitere)}` : ""}</div>${fussleiste(
    `<button class="go" data-a="losfertig">${danach ? `Nächste Auslosung: ${POKALE[danach].name}` : "Zum Büro"}</button>`,
  )}`;
}

export function ansicht() {
  const S = zustand.spiel,
    los = aktuell(),
    { k } = los,
    eigene = eigenePaarungen(S, k),
    runde = rundenname(k, rundennummer(S, k));
  return `<div class="head"><span class="y">Pokalauslosung</span><span>Saison ${S.season}</span></div><div class="box auslosung"><h1>${POKALE[k].name}</h1><p class="c">${POKALE[k].untertitel}</p><p>Auslosung: ${runde}, <span class="fest">${pokaldatum(termine(k).tage[0])}</span></p>${los.alles ? alle(los, eigene) : ziehung(los, eigene)}</div>`;
}

/** Meldet jedem Manager, der noch dabei ist, seinen Gegner in der Zeitung. */
function meldeGegner(k) {
  const S = zustand.spiel,
    { tage, einzeln, neutral } = termine(k),
    was = `${rundenname(k, rundennummer(S, k))} im ${POKALE[k].name}, ${einzeln ? "" : "Hinspiel "}${pokaldatum(tage[0])}`;
  for (const h of S.hum) {
    const p = S.eu[k].runden.at(-1).find((q) => q.a === h.club || q.b === h.club);
    if (!p) continue;
    const heim = p.a === h.club,
      g = heim ? p.b : p.a;
    h.news.push(`${was}: ${neutral ? "gegen" : heim ? "zu Hause gegen" : "auswärts bei"} ${S.clubs[g].n} (${herkunft(k, g)}).`);
  }
}

export const aktionen = {
  losziehen() {
    const los = aktuell();
    if (!los.dreht && los.schritt < 2) ziehe(los);
  },
  losweiter() {
    const los = aktuell();
    if (los.schritt < 2) return;
    if (los.nr + 1 < eigenePaarungen(zustand.spiel, los.k).length) Object.assign(los, { nr: los.nr + 1, schritt: 0 });
    else los.alles = true;
  },
  losalles() {
    halteAn();
    Object.assign(aktuell(), { alles: true, dreht: false });
  },
  losfertig() {
    const { k } = aktuell();
    meldeGegner(k);
    zustand.spiel.lose = zustand.spiel.lose.filter((q) => q !== k);
    zustand.los = null;
  },
};
