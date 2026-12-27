/* Spieltag: Ablauf, Torszenen, Trainerbank */
import {
  $,
  app,
  aufstellungsliste,
  ergebnisliste,
  fussleiste,
  scoutbericht,
  sicher,
  taktikwahl,
} from "../oberflaeche/bausteine.js";
import { POKALE, SPIELTEXTE } from "../datenbank/index.js";
import {
  VERLAENGERUNG,
  elfmeterschiessen,
  rundenname,
  rundennummer,
  siegerVon,
  starteEuropa,
  starteVerlaengerung,
} from "../kern/europa.js";
import { bankspieler, spieleMinute, starteSpieltag } from "../kern/spielberechnung.js";
import { bericht, planeGegner, trifft } from "../kern/beobachtung.js";
import { mitarbeiterAuf } from "../kern/mitarbeiter.js";
import { ligadaten } from "../kern/liga.js";
import { schliesseEuropawocheAb, schliesseSpieltagAb } from "../kern/woche.js";
import { ordneTabellenseite, speicher, zustand } from "../oberflaeche/zustand.js";
import { waehle, zufall, zufallszahl } from "../kern/helfer.js";
import { zeichne } from "../oberflaeche/anzeige.js";

/** Mehr gleichzeitige Partien gibt es nur in der 1. Runde des PUH-Pokals. */
const VIELE_PARTIEN = 30;

export function anpfiff() {
  speicher.set();
  planeGegner(zustand.spiel);
  const d = zustand.spiel.europawoche ? starteEuropa(zustand.spiel) : starteSpieltag(zustand.spiel);
  zustand.partie = {
    d,
    min: 0,
    q: [],
    sc: d.map(() => [0, 0]),
    hg: d.map((m, i) => i).filter((i) => d[i].s.some((x) => x.hu)),
    show: 0,
    pause: false,
    fast: false,
    bench: null,
    lines: [],
    half: false,
    end: false,
    /** 0 reguläre Spielzeit, 1 Verlängerung, 2 Elfmeterschießen */
    abschnitt: 0,
    elf: d.map(() => null),
    nw: -1,
    tm: 0,
    note: "",
    wait: 1200,
    max: 90 + zufallszahl(1, 4),
    sz: null,
    ball: d.map(() => 50),
    idle: "Der Ball rollt.",
  };
  zustand.partie.show = zustand.partie.hg[0];
  zustand.partie.lines.push({
    min: 0,
    k: "y",
    t: "Anpfiff auf allen Plätzen. Der Schiri hat seine Pfeife gefunden.",
  });
  for (const x of d.flatMap((m) => m.s)) if (x.hu) meldePlan(x);
  zeichne();
  taktgeber();
}

/** Sagt nach dem Anpfiff, ob der Rat des Scouts aufgeht. */
function meldePlan(x) {
  const h = zustand.spiel.hum.find((q) => q.club === x.ci),
    b = bericht(zustand.spiel, h),
    scout = b && mitarbeiterAuf(h, "scout").name;
  if (!b || !trifft(x.tac, b.kennung)) return;
  zustand.partie.lines.push(
    b.kennung === x.ziel
      ? {
          min: 0,
          k: "g",
          t: `${x.c.s}: Der Plan geht auf, der Gegner ist genau dort offen, wo ${scout} es gesagt hat.`,
        }
      : {
          min: 0,
          k: "r",
          t: `${x.c.s}: Von der Schwachstelle keine Spur. ${scout} studiert plötzlich das Stadionheft.`,
        },
  );
}

/** Plant den nächsten Schritt, solange nicht pausiert ist. */
export function taktgeber() {
  clearTimeout(zustand.partie.tm);
  if (zustand.partie.pause || zustand.partie.end || zustand.partie.bench) return;
  zustand.partie.tm = setTimeout(
    naechsterSchritt,
    (zustand.partie.wait * (zustand.partie.hg.length > 1 ? 0.85 : 1)) / (zustand.partie.fast ? 2.2 : 1),
  );
}

export function zeigeZeile(l) {
  if (l.sc) {
    zustand.partie.sc[l.g] = l.sc;
    zustand.partie.nw = l.g;
  }
  if (l.es) zustand.partie.elf[l.g] = l.es;
  if (!l.nolog) zustand.partie.lines.push(l);
  if (l.hu) zustand.partie.show = l.g;
  if (l.hu && l.ball) zustand.partie.ball[l.g] = l.ball;
  zustand.partie.wait = l.w || (l.hu ? 1600 : 500);
  zustand.partie.sz = l.hu ? l : null;
  zustand.partie.fresh = !!l.hu;
  if (l.stop && !zustand.partie.skip) {
    zustand.partie.pause = true;
    zustand.partie.note =
      zustand.spiel.hum.find((h) => h.club === l.stop.ci).n + ": Verletzung! Willst du wechseln?";
  }
}

export const spielminute = (n) =>
  n >= VERLAENGERUNG[0] ? n - VERLAENGERUNG[0] + 90 : n > 90 ? "90+" + (n - 90) : n;

const menschlich = (g) => zustand.partie.hg.includes(g);

/** Verlängerung und Elfmeterschießen auf Plätzen ohne Manager: Darauf muss niemand warten. */
function entscheideNebenan() {
  const P = zustand.partie;
  P.abschnitt = 2;
  P.d.forEach((m, g) => {
    if (m.aus) return;
    for (let min = VERLAENGERUNG[0] + 1; min <= VERLAENGERUNG[1]; min++) spieleMinute(zustand.spiel, m, min);
    P.sc[g] = [...m.g];
    if (siegerVon(m) === -1) elfmeterschiessen(m, 120);
  });
}

/** Geht es nach dem Ende eines Abschnitts weiter? Erst Verlängerung, dann Elfmeterschießen. */
function naechsterAbschnitt() {
  const P = zustand.partie;
  if (P.abschnitt === 0 && starteVerlaengerung(zustand.spiel, P.d)) {
    if (!P.d.some((m, g) => !m.aus && menschlich(g))) {
      entscheideNebenan();
      return false;
    }
    P.abschnitt = 1;
    [P.min, P.max] = VERLAENGERUNG;
    P.idle = "Verlängerung. Die Beine werden schwer.";
    const g = P.hg.filter((i) => !P.d[i].aus);
    if (g.length) {
      P.show = g[0];
      P.pause = !P.skip;
      P.note = "Gleichstand nach Hin- und Rückspiel? Dann eben Verlängerung: noch einmal 30 Minuten.";
      if (P.d[g[0]].pokal.einzeln)
        P.note = "Unentschieden. Es geht in die Verlängerung: noch einmal 30 Minuten.";
      P.lines.push({ min: 90, k: "y", t: "Verlängerung!" });
    }
    return true;
  }
  if (P.abschnitt < 2) {
    const offen = P.d.map((m, g) => g).filter((g) => siegerVon(P.d[g]) === -1);
    P.abschnitt = 2;
    for (const g of offen)
      P.q.push(...elfmeterschiessen(P.d[g], P.max).map((l) => ({ ...l, g, hu: menschlich(g) })));
    if (P.q.length) {
      P.pause = !P.skip;
      P.note = "Elfmeterschießen! Wer jetzt noch hinschaut, hat Nerven wie Abschleppseile.";
      P.idle = "Alle Augen auf den Punkt.";
      P.show = P.q[0].g;
      P.lines.push({ min: P.max, k: "y", t: "Elfmeterschießen!" });
      return true;
    }
  }
  return false;
}

export function berechneMinute() {
  zustand.partie.min++;
  zustand.partie.wait = 280;
  zustand.partie.sz = null;
  if (zustand.partie.min % 6 === 0) zustand.partie.idle = waehle(SPIELTEXTE.leerlauf);
  if (zustand.partie.min === 91) {
    const n = zustand.partie.max - 90;
    zustand.partie.lines.push({
      min: 90,
      k: "y",
      t: `Nachspielzeit: ${n} Minute${n > 1 ? "n" : ""}.`,
    });
    zustand.partie.idle = "Nachspielzeit! Alle schauen auf die Uhr.";
  }
  zustand.partie.d.forEach((m, g) => {
    if (m.aus) return;
    const ls = spieleMinute(zustand.spiel, m, zustand.partie.min);
    zustand.partie.ball[g] = m.ball;
    const hu = menschlich(g);
    for (const l of ls) {
      l.g = g;
      l.hu = hu;
      if (!hu && !l.sc) continue;
      if (hu) zustand.partie.q.push(l);
      else if (zustand.partie.d.length > VIELE_PARTIEN) {
        /* Bei so vielen Plätzen läuft nur die Konferenz mit, sonst käme der Ticker nicht hinterher */
        zustand.partie.sc[g] = l.sc;
        zustand.partie.nw = g;
      } else if (zustand.partie.hg.some((i) => zustand.partie.d[i].wb === m.wb)) {
        zustand.partie.q.push({
          ...l,
          k: "dim",
          t: `Tor in ${m.s[0].c.s}: ${m.s[0].c.s} – ${m.s[1].c.s} ${l.sc.join(":")}`,
        });
      }
    }
  });
}

export function naechsterSchritt() {
  if (zustand.partie.q.length) zeigeZeile(zustand.partie.q.shift());
  else if (zustand.partie.min === 45 && !zustand.partie.half) {
    zustand.partie.half = true;
    zustand.partie.pause = true;
    zustand.partie.note = "Halbzeit. Zeit für Tee und eine Ansprache.";
    zustand.partie.lines.push({
      min: 45,
      k: "y",
      t: "Halbzeit!",
    });
  } else if (zustand.partie.min >= zustand.partie.max && !naechsterAbschnitt()) {
    zustand.partie.end = true;
    zustand.partie.sz = null;
    zustand.partie.idle = "Abpfiff!";
    zustand.partie.lines.push({
      min: zustand.partie.max,
      k: "y",
      t: "Abpfiff! Aus, aus, das Spiel ist aus!",
    });
  } else if (!zustand.partie.pause) {
    zustand.partie.nw = -1;
    berechneMinute();
    if (zustand.partie.q.length) zeigeZeile(zustand.partie.q.shift());
  }
  zeichneSpieltag();
  taktgeber();
}

export function springeZumAbpfiff() {
  zustand.partie.skip = true;
  clearTimeout(zustand.partie.tm);
  do {
    while (zustand.partie.q.length) zeigeZeile(zustand.partie.q.shift());
    while (zustand.partie.min < zustand.partie.max) {
      berechneMinute();
      while (zustand.partie.q.length) zeigeZeile(zustand.partie.q.shift());
    }
  } while (naechsterAbschnitt());
  zustand.partie.note = "";
  zustand.partie.end = true;
  zustand.partie.sz = null;
  zustand.partie.idle = "Abpfiff!";
  zustand.partie.pause = false;
  zustand.partie.lines.push({
    min: zustand.partie.max,
    k: "y",
    t: "Abpfiff!",
  });
  zeichneSpieltag();
}

/** Unterzeile im Pokal: Runde, Hinspiel, Elfmeterschießen, Entscheidung. */
function pokalzeile(m, elf) {
  if (!m.pokal) return "";
  const { hin, einzeln } = m.pokal,
    w = zustand.partie.end ? siegerVon(m) : null,
    runde = rundenname(m.wb, rundennummer(zustand.spiel, m.wb)),
    teile = [runde + (einzeln ? "" : hin ? ", Rückspiel" : ", Hinspiel")];
  if (hin) teile.push(`Hinspiel ${hin[1]}:${hin[0]}`);
  if (elf) teile.push(`<span class="y">Elfmeterschießen ${elf.join(":")}</span>`);
  if (w === 0 || w === 1) teile.push(`<span class="g">${sicher(m.s[w].c.s)} ist weiter</span>`);
  return `<p class="box" style="margin-top:0;padding:6px 14px;text-align:center">${teile.join(" · ").replace("ist weiter", runde === "Finale" ? "holt den Pokal" : "ist weiter")}</p>`;
}

export function zeichneSpieltag() {
  const m = zustand.partie.d[zustand.partie.show],
    [a, b] = m.s,
    sh = (x) => `<i class="shirt" style="background:linear-gradient(90deg,${x.c.c1} 50%,${x.c.c2} 50%)"></i>`,
    hs = zustand.partie.hg.flatMap((g) => zustand.partie.d[g].s.filter((x) => x.hu)),
    nm = (x) => sicher(zustand.spiel.hum.find((h) => h.club === x.ci).n);
  const l = zustand.partie.sz,
    own = l && hs.some((x) => x.ci === l.ci),
    geg = l && l.sc && !own;
  const scn =
    !l || (!l.st && !l.es)
      ? `<div id="sz"><p class="t ${l ? l.k : "dim"}">${sicher(l ? l.t : zustand.partie.idle)}</p></div>`
      : l.es
        ? `<div id="sz" class="${l.drin ? (own ? "tor" : "geg") : ""}"><p class="t">${sicher(l.t)}</p><p class="t">Elfmeterschießen ${l.es.join(":")}</p></div>`
        : l.sc
          ? `<div id="sz" class="${geg ? "geg" : "tor"}"><p class="big">${geg ? "Gegentor" : "TOOOR!"}</p><p class="t">${sicher(l.who)}, ${spielminute(l.min)}. Minute</p><p>${sicher(l.lab)}</p></div>`
          : `<div id="sz" class="${l.end || l.calm ? "" : "s" + l.st}"><div class="bar ${l.st > 2 ? "hot" : ""}" aria-hidden="true">${[1, 2, 3, 4].map((n) => `<i class="${!l.end && !l.calm && n <= l.st ? "f" : ""}"></i>`).join("")}</div><p class="${own ? "y" : "p"}">${l.end || l.calm ? "&nbsp;" : "Angriff " + sicher(zustand.spiel.clubs[l.ci].s)}</p><p class="t" id="ty">${sicher(l.t)}</p></div>`;
  const board = `<div class="score ${l && l.sc ? "new" : ""}"><span>${sh(a)}${sicher(a.c.s)}</span><b>${zustand.partie.sc[zustand.partie.show].join(":")}</b><span>${sh(b)}${sicher(b.c.s)}</span></div><div class="field"><b style="left:${zustand.partie.ball[zustand.partie.show]}%"></b></div>${pokalzeile(m, zustand.partie.elf[zustand.partie.show])}${zustand.partie.bench ? "" : scn}`;
  const y = scrollY,
    top = `<div class="head"><span class="y">${m.pokal ? POKALE[m.wb].name : `${ligadaten(m.wb).name}, ${zustand.spiel.rd + 1}. Spieltag`}</span><span>${zustand.partie.end ? "Endstand" : zustand.partie.abschnitt === 2 ? "Elfmeterschießen" : spielminute(zustand.partie.min) + ". Minute"} · Schüsse ${a.shots}:${b.shots}</span></div>${board}`;
  let h;
  if (zustand.partie.bench) {
    const x = zustand.partie.bench;
    h =
      top +
      `<div class="box"><h2>${nm(x)}, Trainerbank</h2>${scoutbericht(zustand.spiel.hum.find((h) => h.club === x.ci))}${taktikwahl(x.tac)}<button data-a="cheer" ${x.cheer ? "" : "disabled"} style="width:100%">Reinbrüllen (noch ${x.cheer}×)</button><p class="g" style="margin-top:8px">${sicher(zustand.partie.note)}</p><p class="y">Noch ${x.subs} Wechsel. ${zustand.markiert ? "Jetzt den zweiten Spieler antippen." : "Zwei Spieler antippen zum Tauschen oder Einwechseln."}</p></div>${aufstellungsliste(x.xi, x.sl, x.c, bankspieler(x), !x.subs)}${fussleiste('<button class="go" data-a="back">Zurück zum Spiel</button>')}`;
  } else
    h =
      top +
      (zustand.partie.note ? `<p class="box y">${sicher(zustand.partie.note)}</p>` : "") +
      `<div class="row" style="margin-top:14px">${zustand.partie.end ? "" : hs.map((x) => `<button data-a="bench" data-v="${x.ci}">${hs.length > 1 ? nm(x) + ": " : ""}Trainerbank</button>`).join("")}${zustand.partie.end ? "" : `<button data-a="fast" class="${zustand.partie.fast ? "on" : ""}">Schneller</button><button data-a="skip">Zum Abpfiff</button>`}</div>
 <div class="cols"><div id="tick" role="log">${zustand.partie.lines
   .slice(-60)
   .reverse()
   .map(
     (l) =>
       `<p class="${l.k}"><span class="${l.k === "tor" ? "" : "dim"}">${spielminute(l.min)}.</span> ${zustand.partie.hg.length > 1 && l.hu ? `[${sicher(zustand.partie.d[l.g].s[0].c.s)}] ` : ""}${sicher(l.t)}${l.sc && l.hu ? " " + l.sc.join(":") : ""}</p>`,
   )
   .join("")}</div><div class="box"><h2>Konferenz</h2>${ergebnisliste(
   zustand.partie.d
     .map((q, g) => ({
       wb: q.wb,
       h: q.s[0].ci,
       a: q.s[1].ci,
       erg: zustand.partie.sc[g],
       neu: zustand.partie.nw === g,
     }))
     .filter((z) => z.wb === m.wb),
 )}</div></div>${fussleiste(zustand.partie.end ? '<button class="go" data-a="fin">Spieltag abschließen</button>' : `<button class="go" data-a="pause">${zustand.partie.pause ? (zustand.partie.min === 45 ? "Zweite Halbzeit" : "Weiter") : "Pause"}</button>`)}`;
  const fa = document.activeElement?.dataset?.a;
  app.innerHTML = h;
  scrollTo(0, y);
  if (zustand.partie.fresh) tippeText();
  zustand.partie.fresh = false;
  if (fa)
    app.querySelector(`[data-a="${fa}"]`)?.focus({
      preventScroll: true,
    });
}

let schreibtakt = 0;

/** Schreibt den Text der Torszene Buchstabe für Buchstabe. */
export function tippeText() {
  clearInterval(schreibtakt);
  const e = $("#ty");
  if (!e || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  const t = e.textContent;
  let n = 0;
  const a = document.createElement("span"),
    b = document.createElement("span");
  b.style.opacity = 0;
  e.replaceChildren(a, b);
  const f = () => {
    n += zustand.partie && zustand.partie.fast ? 4 : 2;
    a.textContent = t.slice(0, n);
    b.textContent = t.slice(n);
    if (n >= t.length) clearInterval(schreibtakt);
  };
  f();
  schreibtakt = setInterval(f, 42);
}

export const aktionen = {
  bench(v) {
    zustand.partie.bench = zustand.partie.d.flatMap((m) => m.s).find((x) => x.ci == v);
    zustand.partie.show = zustand.partie.d.findIndex((m) => m.s.includes(zustand.partie.bench));
    zustand.partie.note = "";
    zustand.markiert = null;
    clearTimeout(zustand.partie.tm);
  },
  back() {
    zustand.partie.bench = null;
    zustand.partie.note = "";
    zustand.markiert = null;
    if (zustand.partie.min !== 45 || zustand.partie.q.length) zustand.partie.pause = false;
    taktgeber();
  },
  cheer() {
    const x = zustand.partie.bench;
    if (!x.cheer) return;
    x.cheer--;
    if (zufall() < 0.2) {
      if (x.warn) {
        x.cheer = 0;
        zustand.partie.note = "Der Schiri schickt dich auf die Tribüne. Dort gibt es wenigstens Wurst.";
      } else {
        x.warn = 1;
        zustand.partie.note = "Der Schiri ermahnt dich. Beim nächsten Mal wird es die Tribüne.";
      }
    } else {
      x.boost = 12;
      zustand.partie.note = "Das hat gesessen! Die Mannschaft rennt wie auf der Flucht.";
    }
  },
  pause() {
    zustand.partie.pause = !zustand.partie.pause;
    zustand.partie.note = "";
    taktgeber();
  },
  fast() {
    zustand.partie.fast = !zustand.partie.fast;
    taktgeber();
  },
  skip() {
    springeZumAbpfiff();
  },
  fin() {
    clearTimeout(zustand.partie.tm);
    const d = zustand.partie.d;
    zustand.partie = null;
    ordneTabellenseite();
    if (zustand.spiel.europawoche) schliesseEuropawocheAb(zustand.spiel, d);
    else schliesseSpieltagAb(zustand.spiel, d);
    speicher.set();
  },
};
