/* Saisonabschluss Seite für Seite: für jeden Manager ein Rückblick, dann alle Titel samt Auf- und
   Absteigern, dann die Abschlusstabelle. `S.seite` ist die offene Seite. */
import { POKALE } from "../datenbank/index.js";
import { torjaeger } from "../kern/archiv.js";
import { europafelder, rundenname } from "../kern/europa.js";
import {
  AMATEURE,
  DEUTSCHE_LIGEN,
  aufUndAbstieg,
  berechneTabelle,
  ligaVon,
  ligadaten,
  neueSaison,
  saisonziel,
} from "../kern/liga.js";
import { fazit, feieranlass } from "../kern/saisonfeier.js";
import { rueckblick } from "../kern/vorsaison.js";
import { praesident } from "../kern/vorstand.js";
import { fussleiste, sicher } from "../oberflaeche/bausteine.js";
import { trophaee, trophaeenname } from "../oberflaeche/trophaeen.js";
import { ordneTabellenseite, zustand } from "../oberflaeche/zustand.js";
import { ansicht as tabelle } from "./tabelle.js";

const seitenzahl = (S) => S.hum.length + 2;

/** Siege, Remis, Niederlagen und Tore eines Vereins aus den Ergebnissen seiner Liga. */
export function bilanz(l, club) {
  const b = { s: 0, u: 0, n: 0, tore: [0, 0] };
  l.res.forEach((tag, k) =>
    tag.forEach(([x, y], j) => {
      const seite = l.fx[k][j].indexOf(club);
      if (seite < 0) return;
      const [e, g] = seite ? [y, x] : [x, y];
      b[e > g ? "s" : e === g ? "u" : "n"]++;
      b.tore[0] += e;
      b.tore[1] += g;
    }),
  );
  return b;
}

/** Wie weit der Verein in jedem Pokal kam, als [Pokal, Text, gewonnen]. */
export const pokalweg = (S, club) =>
  Object.entries(S.eu || {}).flatMap(([k, e]) => {
    const nr = (e?.runden || []).findLastIndex((r) => r.some((p) => p.a === club || p.b === club));
    if (nr < 0) return [];
    const runde = rundenname(k, nr);
    return [[k, e.sieger === club ? "gewonnen!" : runde === "Finale" ? "Finale verloren" : `raus, ${runde}`, e.sieger === club]];
  });

const AUSBLICK = {
  aufstieg: "Nächste Saison geht es eine Liga höher weiter.",
  abstieg: "Nächste Saison geht es eine Liga tiefer weiter.",
};

/** Der Rückblick eines Managers. */
function eigeneSaison(h, felder, wechsel) {
  const S = zustand.spiel,
    c = S.clubs[h.club],
    kopf = `<h1>${sicher(h.n)}</h1>`;
  if (h.gefeuert)
    return `<div class="box abschluss">${kopf}<p><span class="r">ENTLASSEN!</span> Der Vorstand von ${sicher(h.gefeuert.von)} hatte kein Vertrauen mehr.</p><p>Nächste Saison sitzt du auf der Bank von <span class="c">${sicher(c.n)}</span>. Der Stuhl ist noch warm.</p></div>`;
  const l = ligaVon(S, h.club),
    liga = ligadaten(l.id),
    tab = berechneTabelle(S, l),
    platz = tab.findIndex((z) => z.i === h.club) + 1,
    ziel = saisonziel(S, h.club),
    art = feieranlass(S, h.club),
    b = bilanz(l, h.club),
    [bester] = [...c.pl].sort((x, y) => y.g - x.g),
    [koenig] = torjaeger(S, l),
    runter = wechsel.find((w) => w.ab.includes(h.club)),
    europa = Object.keys(felder).find((p) => felder[p].includes(h.club)),
    ausblick = [
      runter?.unten === AMATEURE
        ? "Der Verein muss zu den Amateuren, du suchst dir nächste Saison einen neuen."
        : art === "abstieg"
          ? AUSBLICK.abstieg
          : wechsel.some((w) => w.auf.includes(h.club))
            ? AUSBLICK.aufstieg
            : "",
      europa ? `Nächste Saison im ${POKALE[europa].name}!` : "",
    ].filter(Boolean),
    titel = [...(platz === 1 ? [l.id] : []), ...pokalweg(S, h.club).filter(([, , ja]) => ja).map(([k]) => k)],
    zeile = (name, wert) => `<div><dt>${name}</dt><dd>${wert}</dd></div>`;
  return `<div class="box abschluss">${kopf}<p class="c">${sicher(c.n)}</p><p class="platz">Platz ${platz}</p><p>${liga.name}, Ziel war Platz ${ziel}</p>${
    titel.length
      ? `<div class="vitrine">${titel.map((k) => `<figure>${trophaee(k)}<figcaption>${trophaeenname(k)}</figcaption></figure>`).join("")}</div>`
      : ""
  }<blockquote>„${fazit(S, h, { platz, ziel, art })}“<cite>${sicher(praesident(h.club).name)}, Präsident</cite></blockquote>${ausblick.map((t) => `<p class="${art === "abstieg" ? "r" : "g"}">${t}</p>`).join("")}</div>
 <div class="box abschluss"><h2>Deine Saison</h2><dl>${[
   zeile("Bilanz", `${b.s} ${b.s === 1 ? "Sieg" : "Siege"}, ${b.u} Remis, ${b.n} ${b.n === 1 ? "Niederlage" : "Niederlagen"}`),
   zeile("Tore", b.tore.join(":")),
   bester?.g ? zeile("Bester Torschütze", `${sicher(bester.n)} (${bester.g})`) : "",
   koenig ? zeile(`Torschützenkönig der ${liga.name}`, `${sicher(koenig[0])}, ${sicher(S.clubs[koenig[1]].s)} (${koenig[2]})`) : "",
   ...pokalweg(S, h.club).map(([k, t, ja]) => zeile(POKALE[k].name, ja ? `<span class="y">${t}</span>` : t)),
 ].join("")}</dl></div>`;
}

/** Alle Titel mit ihren Trophäen, Auf- und Absteiger, dazu das Ausland. */
function titelseite(ende, wechsel) {
  const S = zustand.spiel,
    eigen = (i) => S.hum.some((h) => h.club === i && !h.gefeuert),
    verein = (i) => `<span class="${eigen(i) ? "y" : ""}">${sicher(S.clubs[i].s)}</span>`,
    namen = (l) => l.map(verein).join(", "),
    zeile = (k, name, i) =>
      `<li>${trophaee(k)}<div><small>${name}: ${trophaeenname(k)}</small>${i == null ? "noch nicht vergeben" : verein(i)}</div></li>`,
    ausland = S.ligen.filter((l) => !DEUTSCHE_LIGEN.includes(l.id));
  return `<div class="cols"><div class="box"><h2>Alle Titel</h2><ul class="titel">${DEUTSCHE_LIGEN.map((id) => zeile(id, ligadaten(id).name, ende.tab[id][0].i)).join("")}${Object.entries(
    POKALE,
  )
    .map(([k, p]) => zeile(k, p.name, S.eu?.[k]?.sieger))
    .join("")}</ul></div>
 <div><div class="box"><h2>Auf und Ab</h2>${wechsel.map((w) => `<p class="c">${ligadaten(w.oben).name} / ${ligadaten(w.unten)?.name || "Amateure"}</p><p><span class="g">▲</span> ${namen(w.auf)}</p><p style="margin-bottom:8px"><span class="r">▼</span> ${namen(w.ab)}</p>`).join("")}</div>
 <div class="box"><h2>Ausland</h2><ul class="titel">${ausland
   .map(
     (l) =>
       `<li>${trophaee(l.id)}<div><small>${ligadaten(l.id).land}: ${trophaeenname(l.id)}</small>Meister ${verein(ende.tab[l.id][0].i)}, Pokalsieger ${verein(ende.pokal[l.id][0])}</div></li>`,
   )
   .join("")}</ul></div></div></div>`;
}

export function ansichtSaisonende() {
  const S = zustand.spiel,
    nr = S.seite || 0,
    letzte = seitenzahl(S) - 1,
    ende = rueckblick(S),
    wechsel = aufUndAbstieg(S),
    inhalt = S.hum[nr] ? eigeneSaison(S.hum[nr], europafelder(ende), wechsel) : nr < letzte ? titelseite(ende, wechsel) : tabelle();
  return `<div class="head"><span class="y">Saisonabschluss</span><span>Saison ${S.season} · ${nr + 1}/${letzte + 1}</span></div>${inhalt}${fussleiste(`${nr ? '<button data-a="abschluss" data-v="-1">Zurück</button>' : ""}<button class="go" ${nr < letzte ? 'data-a="abschluss" data-v="1">Weiter' : 'data-a="season">Neue Saison'}</button>`)}`;
}

export const aktionen = {
  /** Eine Seite vor (1) oder zurück (-1) */
  abschluss(d) {
    const S = zustand.spiel;
    S.seite = Math.max(0, Math.min(seitenzahl(S) - 1, (S.seite || 0) + +d));
    ordneTabellenseite();
  },
  season() {
    neueSaison(zustand.spiel);
    zustand.bereit = false;
    zustand.reiter = "buero";
    ordneTabellenseite();
  },
};
