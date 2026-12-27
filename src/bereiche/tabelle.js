/* Tabelle: Ligen, Pokale und Ausland, je Liga Tabelle, Vorsaison, Spieltag und Torjäger */
import { AUFSTEIGER, DEUTSCHE_LIGEN, berechneTabelle, ligaVon, ligadaten } from "../kern/liga.js";
import { rueckblick, vorjahreserfolge } from "../kern/vorsaison.js";
import { LIGEN, POKALE } from "../datenbank/index.js";
import { europafelder, rundenname } from "../kern/europa.js";
import { aktuellerManager, zustand } from "../oberflaeche/zustand.js";
import { ergebnisliste, sicher } from "../oberflaeche/bausteine.js";

const manager = () => new Map(zustand.spiel.hum.map((h) => [h.club, h.n]));

const istDeutsch = (id) => DEUTSCHE_LIGEN.includes(id);

/* ---------- Kopf: Reiter, Blättern, Hilfe ---------- */

const GRUPPEN = {
  liga: { name: "Liga", ids: DEUTSCHE_LIGEN },
  pokale: { name: "Pokale", ids: Object.keys(POKALE) },
  ausland: { name: "Ausland", ids: LIGEN.map((l) => l.id).filter((id) => !istDeutsch(id)) },
};

const gruppeVon = (k) => Object.keys(GRUPPEN).find((g) => GRUPPEN[g].ids.includes(k));

const reiter = (aktion, aktiv, liste) =>
  `<div class="reiter" role="tablist">${liste
    .map(
      ([v, name]) =>
        `<button role="tab" data-a="${aktion}" data-v="${v}" aria-selected="${v === aktiv}" class="${v === aktiv ? "on" : ""}">${name}</button>`,
    )
    .join("")}</div>`;

/** Name des Wettbewerbs und, falls nötig, eine zweite Zeile. */
function titel(k) {
  if (POKALE[k]) return [POKALE[k].name, POKALE[k].untertitel || ""];
  const l = ligadaten(k);
  return istDeutsch(k) ? [l.name, ""] : [l.land, l.name];
}

function kopf(k) {
  const g = gruppeVon(k),
    { ids } = GRUPPEN[g],
    i = ids.indexOf(k),
    [name, zusatz] = titel(k),
    pfeil = (d, zeichen) => {
      const ziel = ids.at((i + d) % ids.length);
      return `<button data-a="wb" data-v="${ziel}" aria-label="${titel(ziel)[0]}">${zeichen}</button>`;
    };
  return `${reiter(
    "gruppe",
    g,
    Object.entries(GRUPPEN).map(([id, { name }]) => [id, name]),
  )}<div class="blatt">${pfeil(-1, "&lt;")}<h2>${name}${zusatz ? `<small>${zusatz}</small>` : ""}</h2>${pfeil(1, "&gt;")}<button data-a="hilfe" aria-label="Erklärung" aria-expanded="${zustand.hilfe}" class="${zustand.hilfe ? "on" : ""}">?</button></div>`;
}

/* ---------- Zeichen und Farbstreifen ---------- */

const pokalzeichen = (k, farbe) => [POKALE[k].kurz[0], farbe, `${POKALE[k].kurz}-Sieger`];

/** Zeichen für die Erfolge der Vorsaison: [Zeichen, Farbe, Erklärung] */
const ERFOLGE = {
  meister: ["M", "y", "Meister"],
  pokal: ["P", "c", "Pokalsieger"],
  P: pokalzeichen("P", "c"),
  L: pokalzeichen("L", ""),
  C: pokalzeichen("C", "o"),
  U: pokalzeichen("U", "p"),
  auf: ["▲", "g", "Aufsteiger"],
  ab: ["▼", "r", "Absteiger"],
};

/** Mehr Zeichen passen auf dem Handy nicht neben den Vereinsnamen. */
const HOECHSTENS = 2;

const erfolge = (i) => vorjahreserfolge(zustand.spiel, i).slice(0, HOECHSTENS);

const zeichen = (k) => `<b class="erfolg ${ERFOLGE[k][1]}" title="${ERFOLGE[k][2]}">${ERFOLGE[k][0]}</b>`;

/** Farbstreifen am Tabellenplatz und was sie bedeuten */
const STREIFEN = {
  L: POKALE.L.kurz,
  C: POKALE.C.kurz,
  U: POKALE.U.kurz,
  auf: "Aufstieg",
  ab: "Abstieg",
};

/** Streifen je Tabellenplatz. Nach dem letzten Spieltag steht fest, wer in Europa spielt; vorher zählt
    nur der Platz. */
function streifen(id, tabelle, abschluss) {
  const stufe = DEUTSCHE_LIGEN.indexOf(id),
    { uffplaetze } = ligadaten(id),
    felder = abschluss?.pokal && europafelder(abschluss);
  return tabelle.map((r, k) => {
    if (stufe > 0 && k < AUFSTEIGER) return "auf";
    if (stufe >= 0 && stufe < DEUTSCHE_LIGEN.length - 1 && k >= tabelle.length - AUFSTEIGER) return "ab";
    if (felder) return Object.keys(felder).find((p) => felder[p].includes(r.i)) || "";
    return !uffplaetze || k > uffplaetze ? "" : k ? "U" : "L";
  });
}

function hilfeLiga(id, tabelle, farben) {
  const S = zustand.spiel,
    da = new Set(tabelle.flatMap((r) => erfolge(r.i))),
    { uffplaetze } = ligadaten(id),
    pokal = istDeutsch(id) ? `${POKALE.P.kurz}-Sieger` : "Pokalsieger",
    text = ["Drei Punkte pro Sieg."];
  if (uffplaetze)
    text.push(
      `Der Meister spielt im ${POKALE.L.kurz}, der ${pokal} im ${POKALE.C.kurz}. Ist er schon Meister, rückt der Finalist nach. Die nächsten ${uffplaetze} ohne Startplatz spielen im ${POKALE.U.kurz}. Titelverteidiger sind immer dabei.`,
    );
  return `<div class="hilfe"><p class="legende">${Object.keys(STREIFEN)
    .filter((f) => farben.includes(f))
    .map((f) => `<span><i class="strich s-${f}"></i>${STREIFEN[f]}</span>`)
    .join(" ")}</p>${
    da.size
      ? `<p class="legende"><span class="dim">Saison ${S.vor.season}:</span> ${Object.keys(ERFOLGE)
          .filter((k) => da.has(k))
          .map((k) => `<span>${zeichen(k)} ${ERFOLGE[k][2]}</span>`)
          .join(" ")}</p>`
      : ""
  }<p class="dim">${text.join(" ")}</p></div>`;
}

/* ---------- Ligen ---------- */

function vereinstabelle(tabelle, farben) {
  const S = zustand.spiel,
    hu = manager();
  return `<table><thead><tr><th></th><th>Verein</th><th>Sp</th><th>Diff</th><th>Pkt</th></tr></thead><tbody>${tabelle
    .map(
      (r, i) =>
        `<tr class="${hu.has(r.i) ? "me" : ""}"><td class="${farben[i] ? `s-${farben[i]}` : ""}">${i + 1}</td><td>${sicher(S.clubs[r.i].s)} ${erfolge(r.i).map(zeichen).join("")}</td><td>${r.sp}</td><td>${r.gf - r.ga > 0 ? "+" : ""}${r.gf - r.ga}</td><td>${r.p}</td></tr>`,
    )
    .join("")}</tbody></table>`;
}

function pokalsieger() {
  const S = zustand.spiel;
  return `<h2 style="margin-top:16px">Pokalsieger Saison ${S.vor.season}</h2>${Object.entries(POKALE)
    .map(
      ([k, p]) =>
        `<p>${zeichen(k)} ${p.name}: <span class="y">${S.vor.sieger[k] == null ? "nicht ausgespielt" : sicher(S.clubs[S.vor.sieger[k]].n)}</span>${k === "P" && S.vor.pokal?.d1 ? ` <span class="dim">(Finale gegen ${sicher(S.clubs[S.vor.pokal.d1[1]].s)})</span>` : ""}</p>`,
    )
    .join("")}`;
}

function torjaeger(liga) {
  const liste = liga.cl
    .map((i) => zustand.spiel.clubs[i])
    .flatMap((c) => c.pl.map((p) => [p, c]))
    .filter(([p]) => p.g)
    .sort((a, b) => b[0].g - a[0].g)
    .slice(0, 15);
  return liste.length
    ? liste
        .map(
          ([p, c]) =>
            `<div style="display:flex;justify-content:space-between"><span>${sicher(p.n)} <span class="dim">${sicher(c.s)}</span></span><span class="y">${p.g}</span></div>`,
        )
        .join("")
    : "<p>Noch hat niemand getroffen.</p>";
}

function letzterSpieltag(liga) {
  const n = liga.res.length;
  return n
    ? `<h2>${n}. Spieltag</h2>${ergebnisliste(liga.fx[n - 1].map(([h, a], i) => ({ h, a, erg: liga.res[n - 1][i] })))}`
    : "<p>Noch wurde nicht gespielt.</p>";
}

function ansichtLiga(id) {
  const S = zustand.spiel,
    liga = S.ligen.find((l) => l.id === id),
    teile = { tabelle: "Tabelle", vor: "Vorsaison", spieltag: "Spieltag" };
  /* Im Ausland laufen die Spiele ohne einzelne Schützen */
  if (istDeutsch(id)) teile.tore = "Torjäger";
  const teil = teile[zustand.tabellenteil] ? zustand.tabellenteil : "tabelle",
    alt = teil === "vor" && S.vor,
    abschluss = alt || (S.phase === "end" && rueckblick(S)),
    t = alt ? alt.tab[id] : berechneTabelle(S, liga),
    farben = streifen(id, t, abschluss);
  let inhalt;
  if (teil === "spieltag") inhalt = letzterSpieltag(liga);
  else if (teil === "tore") inhalt = torjaeger(liga);
  else if (teil === "vor")
    inhalt = alt
      ? `<h2>Abschlusstabelle Saison ${alt.season}</h2>${vereinstabelle(t, farben)}${pokalsieger()}`
      : "<p>Die Vorsaison ist in diesem Spielstand erst ab der nächsten Saison dabei.</p>";
  else inhalt = vereinstabelle(t, farben);
  return `${reiter("teil", teil, Object.entries(teile))}${zustand.hilfe ? hilfeLiga(id, t, farben) : ""}${inhalt}`;
}

/* ---------- Pokale ---------- */

function pokalpaarung(p, k, einzeln) {
  const S = zustand.spiel,
    hu = manager(),
    /* Im PUH-Pokal die heutige Liga, in Europa das Land */
    herkunft = (i) => S.clubs[i].land || ligadaten(ligaVon(S, i).id)[k === "P" ? "name" : "land"],
    zeile = (i, hin, rueck, zus) =>
      `<div class="${p.w === i ? "w" : p.w != null ? "dim" : ""}"><span>${hu.has(i) ? `<b>${sicher(S.clubs[i].s)}</b>` : sicher(S.clubs[i].s)} <small>${sicher(herkunft(i))}</small></span><i>${hin ?? "–"}</i>${einzeln ? "" : `<i>${rueck ?? "–"}</i>`}<i>${zus}</i></div>`;
  return `<div class="ko ${einzeln ? "einzel" : ""}">${zeile(p.a, p.hin?.[0], p.rueck?.[1], p.zus)}${zeile(p.b, p.hin?.[1], p.rueck?.[0], "")}</div>`;
}

/** Die Runde, die zuerst zu sehen ist: direkt nach dem Spiel die gespielte, sonst die laufende. */
function aktuelleRunde(k) {
  const S = zustand.spiel,
    { runden } = S.eu[k],
    letzte = runden.length - 1,
    neu = letzte > 0 && runden[letzte].every((p) => !p.hin);
  return neu && S.phase === "result" && S.ergebnis === k ? letzte - 1 : letzte;
}

const HILFE_POKAL = {
  P: "Ein Spiel pro Runde, bei Gleichstand Verlängerung und Elfmeterschießen. In der 1. Runde treffen die besten 32 der Vorsaison auf die übrigen 22 und zehn Amateurvereine. Amateure spielen immer zu Hause.",
  europa:
    "Hin- und Rückspiel, Auswärtstore zählen bei Gleichstand doppelt. Danach Verlängerung und Elfmeterschießen.",
  finale: " Das Finale ist ein einziges Spiel auf neutralem Platz.",
};

function ansichtPokal(k) {
  const S = zustand.spiel,
    p = POKALE[k],
    e = S.eu?.[k],
    hu = manager(),
    hilfe = zustand.hilfe
      ? `<div class="hilfe"><p class="dim">${HILFE_POKAL[k] || HILFE_POKAL.europa}${p.einzelfinale ? HILFE_POKAL.finale : ""}</p></div>`
      : "";
  if (!e) return `${hilfe}<p>Die Auslosung ist schon vorbei. Los geht es mit der nächsten Saison.</p>`;
  const aktuell = aktuelleRunde(k),
    einzeln = (i) => p.einzelspiel || (p.einzelfinale && rundenname(k, i) === "Finale"),
    eigene = (q) => hu.has(q.a) || hu.has(q.b),
    paarungen = (i, liste) => liste.map((q) => pokalpaarung(q, k, einzeln(i))).join(""),
    meine = e.runden[aktuell].filter(eigene),
    raus = e.runden.slice(0, aktuell).flatMap((r, i) =>
      r
        .filter((q) => q.w != null)
        .map((q) => (q.w === q.a ? q.b : q.a))
        .filter((c) => hu.has(c))
        .map(
          (c) => `<p class="dim">${sicher(S.clubs[c].s)} ist raus, letzte Station: ${rundenname(k, i)}.</p>`,
        ),
    );
  return `${hilfe}${
    e.sieger != null
      ? `<p>Sieger: <span class="y">${sicher(S.clubs[e.sieger].n)}</span></p>`
      : S.vor?.sieger[k] != null
        ? `<p>Titelverteidiger: <span class="c">${sicher(S.clubs[S.vor.sieger[k]].n)}</span></p>`
        : ""
  }${raus.join("")}${meine.length ? `<h2 class="eigen">${meine.length > 1 ? "Eure Spiele" : hu.size > 1 ? "Euer Spiel" : "Dein Spiel"}, ${rundenname(k, aktuell)}</h2>${paarungen(aktuell, meine)}` : ""}${e.runden
    .map((r, i) => {
      const offen = zustand.runden[i] ?? i === aktuell,
        /* Eigene Spiele der aktuellen Runde stehen schon oben */
        liste = i === aktuell ? r.filter((q) => !eigene(q)) : r;
      return liste.length
        ? `<button class="runde" data-a="runde" data-v="${i}" aria-expanded="${offen}"><span>${rundenname(k, i)}</span><span>${offen ? "−" : "+"}</span></button>${offen ? paarungen(i, liste) : ""}`
        : "";
    })
    .reverse()
    .join("")}`;
}

/* ---------- Seite ---------- */

const eigeneLiga = () => ligaVon(zustand.spiel, aktuellerManager().club).id;

/** Der Pokal, in dem der Manager gerade spielt, sonst der PUH-Pokal. */
function eigenerPokal() {
  const { eu } = zustand.spiel,
    { club } = aktuellerManager(),
    dabei = (k) => eu?.[k]?.runden.at(-1).some((p) => p.a === club || p.b === club);
  return Object.keys(POKALE).find(dabei) || "P";
}

let gezeigt = null;

/** `wb` gibt den Wettbewerb vor, sonst gilt die Auswahl oder die Liga des Managers. */
export function ansicht(wb) {
  const k = (gezeigt = zustand.wettbewerb || wb || eigeneLiga());
  return `<div class="box tafel">${kopf(k)}${POKALE[k] ? ansichtPokal(k) : ansichtLiga(k)}</div>`;
}

function waehle(k) {
  zustand.wettbewerb = k;
  zustand.runden = {};
}

export const aktionen = {
  wb: waehle,
  gruppe(v) {
    waehle({ liga: eigeneLiga, pokale: eigenerPokal, ausland: () => GRUPPEN.ausland.ids[0] }[v]());
  },
  teil(v) {
    zustand.tabellenteil = v;
  },
  hilfe() {
    zustand.hilfe = !zustand.hilfe;
  },
  runde(v) {
    zustand.runden[v] = !(zustand.runden[v] ?? +v === aktuelleRunde(gezeigt));
  },
};
