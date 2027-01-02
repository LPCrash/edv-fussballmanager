/* Ligen: Spielplan, Tabelle, neues Spiel, neue Saison mit Auf- und Abstieg */
import { beginneTorzaehler } from "./torzaehler.js";
import { LIGEN, UMBENANNT, VEREINE } from "../datenbank/index.js";
import { begrenze, mische, neueId, setzeIds, sichereIds, zufall, zufallszahl } from "./helfer.js";
import { archivVon, komprimiereArchiv, packeSaison } from "./archiv.js";
import { ergaenzeTitel } from "./schrank.js";
import { besteElf } from "./aufstellung.js";
import { vergissImSommer } from "./einstudiert.js";
import { altereEuroschiris, altereSchiris, neueEuroschiris, neueSchiris } from "./schiri.js";
import { ergaenzeSysteme, neueEingespieltheit, sommerpause } from "./eingespieltheit.js";
import { kartenImSommer } from "./karten.js";
import { neueJugend } from "./jugend.js";
import { URGESTEIN_AB, neuerSpieler, sommerwachstum } from "./spieler.js";
import { ausDreiStufen, gibTalent, lernanteil, talentSpaeter } from "./talent.js";
import { stammspielweise } from "./spielweise.js";
import { auslandVon, neuerVerein, sorgeFuerKader, vereinsstaerke } from "./verein.js";
import { zieheEreignis } from "./ereignisse.js";
import { neueVertraege, neuesKassenbuch, uebernimmVertraege } from "./finanzen.js";
import { verabschiedeLiebling, vergissAlteLieblinge } from "./fans.js";
import { neuePokalsaison } from "./europa.js";
import { ergaenzeLandespokale, spieleLandespokale } from "./landespokale.js";
import { uebernimmVerein, umzug } from "./amt.js";
import { wirkeRede } from "./saisonfeier.js";
import { schnellePartie } from "./spielberechnung.js";
import { neuerMarkt, neueMarktwoche } from "./transfers.js";
import { beginneVorbereitung, beginneWinter } from "./vorbereitung.js";
import { erfindeVorsaison, rueckblick } from "./vorsaison.js";
import { altere, ergaenzeWerte } from "./werte.js";

export const SPIELTAGE = 34;
/** So viele Vereine steigen je Liga auf und ab. */
export const AUFSTEIGER = 3;
export const PUNKTE_SIEG = 3;

export const ligadaten = (id) => LIGEN.find((l) => l.id === id);

/** Die deutschen Ligen von oben nach unten. */
export const DEUTSCHE_LIGEN = LIGEN.filter((l) => l.land === "Deutschland").map((l) => l.id);

/** Vereinsnummern der drei deutschen Ligen. */
export const deutscheVereine = (S) => S.ligen.filter((l) => DEUTSCHE_LIGEN.includes(l.id)).flatMap((l) => l.cl);

/** Unter der 3. Liga: kein Spielbetrieb, nur ein Topf, aus dem Aufsteiger und Pokalgegner kommen. */
export const AMATEURE = "amateur";

/** Alle deutschen Vereine, die gerade in keiner Liga spielen. */
export const amateure = (S) =>
  VEREINE.flatMap((v, i) =>
    (v.liga === AMATEURE || DEUTSCHE_LIGEN.includes(v.liga)) && !ligaVon(S, i) ? [i] : [],
  );

/** Hin- und Rückrunde; die Einträge sind Vereinsnummern. */
export function erstelleSpielplan(vereine) {
  const n = vereine.length,
    t = mische(vereine),
    fx = [];
  for (let r = 0; r < n - 1; r++) {
    const g = [];
    for (let i = 0; i < n / 2; i++) {
      let a = t[i],
        b = t[n - 1 - i];
      if (i ? i % 2 : r % 2) [a, b] = [b, a];
      g.push([a, b]);
    }
    fx.push(g);
    t.splice(1, 0, t.pop());
  }
  return fx.concat(fx.map((g) => g.map(([a, b]) => [b, a])));
}

export const neueLiga = (id, cl) => ({ id, cl, fx: erstelleSpielplan(cl), res: [] });

/** Vereinsnummern einer Liga laut Datenbank. */
export const vereineAusDatenbank = (id) => VEREINE.flatMap((v, i) => (v.liga === id ? [i] : []));

/** Liga eines Vereins; Pokalgäste ohne eigene Liga liefern undefined. */
export const ligaVon = (S, i) => S.ligen.find((l) => l.cl.includes(i));

export function neuesSpiel(hum) {
  setzeIds(1);
  const S = {
    v: 12,
    clubs: VEREINE.map(neuerVerein),
    hum,
    ligen: LIGEN.map((l) => neueLiga(l.id, vereineAusDatenbank(l.id))),
    rd: 0,
    turn: 0,
    season: 1,
    phase: "office",
    ev: null,
    log: [],
    schiris: neueSchiris(),
    euschiris: neueEuroschiris(),
  };
  S.clubs.forEach((c) => c.pl.length && (c.xi = besteElf(c)));
  const { vor, damals } = erfindeVorsaison(S);
  S.vor = vor;
  S.archiv = [packeSaison(damals, vor)];
  beginneTorzaehler(S);
  neuePokalsaison(S, S.vor);
  beginneVorbereitung(S);
  hum.forEach((h) => {
    h.titel = [];
    neueVertraege(S, h);
    h.buch = neuesKassenbuch(S);
    h.news = [
      "Willkommen im Amt! Der Schreibtisch wackelt, der Kaffee ist kalt, der Vorstand hofft auf Platz " +
        saisonziel(S, h.club) +
        " oder besser.",
    ];
    neueJugend(S, h);
  });
  neueMarktwoche(S);
  return S;
}

/** Vereinsnummern einer Liga, die stärksten zuerst. */
export const nachStaerke = (S, l) => [...l.cl].sort((a, b) => S.clubs[b].base - S.clubs[a].base);

/** Platz, den der Vorstand erwartet: höchstens der letzte Nichtabstiegsplatz. */
export const saisonziel = (S, i) => Math.min(15, nachStaerke(S, ligaVon(S, i)).indexOf(i) + 2);

/** Tabelle einer Liga nach dem Spieltag `bis`. Vor dem ersten Spieltag zählt die Stärke, bei einer
    Liga aus dem Archiv (`fest`) die Reihenfolge der Vereine. */
export function berechneTabelle(S, liga, bis = liga.res.length) {
  const t = new Map(liga.cl.map((i) => [i, { i, sp: 0, p: 0, gf: 0, ga: 0 }]));
  liga.res.slice(0, bis).forEach((r, k) =>
    r.forEach(([x, y], j) => {
      const [h, a] = liga.fx[k][j],
        H = t.get(h),
        A = t.get(a);
      H.sp++;
      A.sp++;
      H.gf += x;
      H.ga += y;
      A.gf += y;
      A.ga += x;
      if (x > y) H.p += PUNKTE_SIEG;
      else if (y > x) A.p += PUNKTE_SIEG;
      else {
        H.p++;
        A.p++;
      }
    }),
  );
  return [...t.values()].sort(
    (a, b) =>
      b.p - a.p || b.gf - b.ga - (a.gf - a.ga) || b.gf - a.gf || (liga.fest ? 0 : S.clubs[b.i].base - S.clubs[a.i].base),
  );
}

/** Plätze, die jeder Verein am Spieltag `tag` gutgemacht (positiv) oder verloren hat. Nach dem ersten
    Spieltag gibt es nichts zu vergleichen, dann null. */
export function platzwechsel(S, liga, tag) {
  if (tag < 2) return null;
  const vorher = new Map(berechneTabelle(S, liga, tag - 1).map((z, k) => [z.i, k]));
  return new Map(berechneTabelle(S, liga, tag).map((z, k) => [z.i, vorher.get(z.i) - k]));
}

export const tabellenplatz = (S, i) => berechneTabelle(S, ligaVon(S, i)).findIndex((t) => t.i === i) + 1;

/** Spielt den nächsten Spieltag einer Liga im Hintergrund. */
export function spieleHintergrund(S, liga) {
  liga.res.push(
    liga.fx[liga.res.length].map(([h, a]) => {
      const { tore } = schnellePartie(S, liga.id, h, a);
      return [0, 1].map((i) => tore.filter((t) => t[1] === i).length);
    }),
  );
}

/** Welche Amateurvereine aufsteigen, entscheidet am Saisonende das Los. Es gilt bis zur neuen Saison. */
export const loseAufsteiger = (S) => (S.rauf ??= mische(amateure(S)).slice(0, AUFSTEIGER));

/** Auf- und Absteiger: je Grenze zwischen zwei deutschen Ligen und unter der 3. Liga, wer rauf und wer
    runter geht. */
export function aufUndAbstieg(S) {
  const t = DEUTSCHE_LIGEN.map((id) =>
    berechneTabelle(
      S,
      S.ligen.find((l) => l.id === id),
    ).map((z) => z.i),
  );
  return t.map((oben, k) => ({
    oben: DEUTSCHE_LIGEN[k],
    unten: DEUTSCHE_LIGEN[k + 1] || AMATEURE,
    ab: oben.slice(-AUFSTEIGER),
    auf: t[k + 1]?.slice(0, AUFSTEIGER) || loseAufsteiger(S),
  }));
}

/** Wer ab 30 noch keine Fähigkeit hat, wird mit dieser Chance im Sommer zum Vereinsurgestein. */
const URGESTEIN = 0.06;

/** Der Reihe nach, damit zwei Abschiede im selben Sommer nicht gleich klingen. */
const ABSCHIEDE = [
  "Die Schuhe hängen am Nagel, der Nagel hält, das Knie nicht mehr.",
  "Zum Abschied gab es eine Uhr und einen Gutschein für den Orthopäden.",
  "Der Platzwart hat ein Stück Rasen eingepackt, zum Mitnehmen.",
  "Künftig wird nur noch vom Sofa aus gemeckert.",
];
let naechsterAbschied = 0;
const abschied = () => ABSCHIEDE[naechsterAbschied++ % ABSCHIEDE.length];

/** Was ein Sommer fertige Spieler im Schnitt kostet: Das holt man im Training wieder herein. Ab 30 geht es an die Substanz,
    zuerst in den Beinen. */
const STILLSTAND = 0.08,
  ABBAU = [
    [32, 0.45],
    [30, 0.14],
  ];

/** Was sich bis 29 über den Sommer tut. Zwischen 24 und 27 geht das Wachsen Jahr für Jahr ins Halten über. */
function sommer(p, lehrmeister) {
  const jung = lernanteil(p);
  return (
    (jung && jung * sommerwachstum(p, lehrmeister && jung === 1)) +
    (jung < 1 && (1 - jung) * ((zufall() - 0.5) * 0.5 - STILLSTAND + talentSpaeter(p)))
  );
}

/** Talente wachsen, Rentner gehen. Computervereine pendeln sich auf ihre Grundstärke ein,
    damit die Ligen über viele Jahre ihr Niveau behalten. Bei Managern rückt niemand von selbst nach.
    Liefert dafür Meldungen für die Zeitung. */
function altereKader(c, manager) {
  const news = [];
  const neue = [],
    lehrmeister = c.pl.some((p) => p.t === "stein");
  c.pl = c.pl.flatMap((p) => {
    p.age++;
    if (p.age > 35) {
      if (manager) {
        const a = abschied();
        news.push(verabschiedeLiebling(c, p, a) || `${p.n} hört mit ${p.age} auf. ${a}`);
        return [];
      }
      const q = neuerSpieler(p.pos, c.base - 1.3, zufallszahl(18, 20), undefined, [...c.pl, ...neue], c.base);
      neue.push(q);
      return q;
    }
    const abbau = ABBAU.find(([ab]) => p.age >= ab)?.[1];
    if (abbau) altere(p, abbau * (0.5 + zufall()) - talentSpaeter(p));
    else
      p.s = +begrenze(
        p.s + sommer(p, lehrmeister),
        1.5,
        9.9,
      ).toFixed(1);
    /* Sonst stürben die Urgesteine mit den Jahren aus */
    if (!p.t && p.age >= URGESTEIN_AB && zufall() < URGESTEIN) {
      p.t = "stein";
      news.push(`${p.n} ist jetzt ein Vereinsurgestein. Die Kurve übt schon den Sprechchor.`);
    }
    Object.assign(p, {
      form: zufallszahl(-1, 1),
      fit: zufallszahl(88, 100),
      inj: 0,
      g: 0,
    });
    kartenImSommer(p);
    delete p.gp;
    delete p.ot;
    delete p.ausfall;
    delete p.praxis;
    return p;
  });
  if (manager) return news;
  const abstand = (c.base + 0.4 - vereinsstaerke(c)) * 0.5;
  for (const p of c.pl) p.s = +begrenze(p.s + abstand, 1.5, 9.9).toFixed(1);
}

/** Wer im Amt bleiben darf, bekommt vom Vorstand im Sommer so viele Punkte dazu. */
const VERTRAUEN = 10;
/** Plätze, die ein Aufsteiger der Amateure mindestens hat, notfalls auf einer Stahlrohrtribüne. */
const STAHLROHR = 8000;
/** `land` der Vereine ohne Liga. */
const LAND_AMATEURE = "Amateure";

export function neueSaison(S) {
  const gefeuert = (h) => h.gefeuert?.season === S.season - 1;
  setzeIds(Math.max(...S.clubs.flatMap((c) => c.pl.map((p) => p.id))) + 1);
  const wechsel = aufUndAbstieg(S),
    neu = new Map(),
    archiv = archivVon(S);
  spieleLandespokale(S, Infinity);
  S.vor = rueckblick(S);
  archiv.push(packeSaison(S, S.vor));
  delete S.besuch;
  delete S.noten;
  delete S.auslandspokal;
  delete S.landespokale;
  delete S.rauf;
  delete S.feiern;
  delete S.seite;
  for (const w of wechsel) {
    const oben = S.ligen.find((l) => l.id === w.oben),
      unten = S.ligen.find((l) => l.id === w.unten);
    oben.cl = oben.cl.filter((i) => !w.ab.includes(i)).concat(w.auf);
    if (unten) unten.cl = unten.cl.filter((i) => !w.auf.includes(i)).concat(w.ab);
    for (const i of w.auf) {
      S.clubs[i].base = +(S.clubs[i].base + 0.3).toFixed(1);
      neu.set(i, "Aufgestiegen! Der Zeugwart hat vor Freude die Trikots gebügelt. ");
    }
    for (const i of w.ab) {
      S.clubs[i].base = +(S.clubs[i].base - 0.3).toFixed(1);
      neu.set(i, "Abgestiegen. Die Auswärtsfahrten werden kürzer, die Gesichter länger. ");
    }
    if (w.unten === AMATEURE) tauscheMitAmateuren(S, w, neu);
  }
  const sommer = new Map(),
    deutsche = deutscheVereine(S);
  S.clubs.forEach((c, i) => {
    c.sp = null;
    delete c.bande;
    const h = S.hum.find((q) => q.club === i);
    if (deutsche.includes(i)) {
      sommer.set(i, altereKader(c, h));
      sommerpause(c);
      vergissImSommer(c);
      c.xi = besteElf(c);
    } else {
      /* Amateure und ausländische Vereine: neue Kader bei Bedarf, Stärke pendelt um den Wert der
         Datenbank */
      c.pl = [];
      c.xi = [];
      c.base = +(c.base + (VEREINE[i].staerke - c.base) * 0.3 + (zufall() - 0.5) * 0.7).toFixed(1);
    }
  });
  S.season++;
  S.rd = 0;
  S.ligen = S.ligen.map((l) => neueLiga(l.id, l.cl));
  S.phase = "office";
  S.turn = 0;
  beginneTorzaehler(S);
  neuePokalsaison(S, S.vor);
  beginneVorbereitung(S);
  const pfeifen = altereSchiris(S);
  altereEuroschiris(S);
  S.hum.forEach((h) => {
    h.bill = null;
    h.bericht = null;
    h.folgen = [];
    delete S.clubs[h.club].gruende;
    delete h.chef;
    delete h.kabine;
    /* Wer gerade erst übernommen hat, startet mit frischem Vertrauen */
    if (gefeuert(h)) delete h.vorbuch;
    else {
      h.vorbuch = h.buch;
      S.clubs[h.club].board = Math.min(100, S.clubs[h.club].board + VERTRAUEN);
    }
    h.buch = neuesKassenbuch(S);
    neueVertraege(S, h);
    zieheEreignis(S, h);
    h.news = [
      (neu.get(h.club) ||
        (h.gefeuert ? "Neuer Verein, neues Glück, alter Kaffee. " : "Neue Saison, neues Glück, alter Kaffee. ")) +
        "Ziel des Vorstands: Platz " +
        saisonziel(S, h.club) +
        ".",
      ...wirkeRede(S, h),
      ...pfeifen,
      ...(sommer.get(h.club) || []),
    ];
    delete h.gefeuert;
    neueJugend(S, h);
  });
  neueMarktwoche(S);
}

/** Vereine wechseln zwischen 3. Liga und Amateuren. Ein Manager, der dabei absteigt, wird entlassen und
    übernimmt einen Aufsteiger. */
function tauscheMitAmateuren(S, { auf, ab }, neu) {
  for (const i of auf) {
    const c = S.clubs[i];
    sorgeFuerKader(c);
    delete c.land;
    c.cap = Math.max(c.cap, STAHLROHR);
    Object.assign(c, { board: 60, fan: 60 });
  }
  for (const i of ab) {
    S.clubs[i].land = LAND_AMATEURE;
    const h = S.hum.find((q) => q.club === i);
    if (!h) continue;
    const ziel = auf.find((k) => !S.hum.some((q) => q.club === k)),
      [von, nach] = [S.clubs[i].n, S.clubs[ziel].n];
    uebernimmVerein(S, h, ziel);
    h.gefeuert = { season: S.season, von };
    neu.set(
      ziel,
      `ENTLASSEN! ${von} spielt jetzt bei den Amateuren, da macht der Platzwart alles allein. Aufsteiger ${nach} sucht dich.${umzug(h)} `,
    );
  }
}

/** Bringt ältere Spielstände auf den heutigen Aufbau.
    v1: nur die 1. Liga. v2: ohne Niederlande, Portugal, Belgien, Türkei und Schottland.
    v3: ohne Eingespieltheit, mit Grillabend als Training.
    v4: ohne Mitarbeiter und Vorbereitung; beides fehlt in S einfach, Vorbereitung gibt es ab der
    nächsten Saison.
    v5: ohne Amateurvereine und deutschen Pokal, der mit der nächsten Saison beginnt.
    v6: ohne Spielweisen; jeder Verein bekommt eine.
    v7: Sponsor als Nummer, ohne Bandenwerbung und Saisonübersicht.
    v8: ohne Transfermarkt; er öffnet sofort, wenn gerade ein Fenster ist.
    v9: ohne Talent, außer bei Jugendspielern; deren Urteil stand als fertiger Text da.
    v10: nur in einer Testfassung, Talent für alle in drei Stufen.
    v11: ohne Winterpause, 1. Runde im deutschen Pokal nach dem 1. Spieltag.
    Älteren Ständen fehlt auch die Vorsaison `vor`; sie wird ab dem nächsten Saisonende festgehalten. */
export function aktualisiereSpielstand(S) {
  if (!S) return S;
  benenneUm(S);
  /* Bis 0.2.16.10 stand in `h.geuebt`, was beim Training gelernt wurde, und die Elf-Stärke war Text */
  for (const h of S.hum) {
    if (h.trainiert && h.geuebt) h.trainiert.geuebt = h.geuebt;
    if (h.trainiert) h.trainiert.elf = h.trainiert.elf.map((x) => +String(x).replace(",", "."));
    delete h.geuebt;
  }
  /* Bis 0.2.17.2 gab es „Elfmeterschießen“ als Training. Was ein Manager dort geübt hat, steckt nun in den Standards. */
  for (const c of S.clubs) if (c.tr === "elf") c.tr = "spiel";
  for (const h of S.hum) if (h.trainiert?.t === "elf") h.trainiert.t = "spiel";
  sichereIds(1 + Math.max(0, ...S.clubs.flatMap((c) => c.pl.map((p) => p.id))));
  if (S.v < 9) aufVersion9(S);
  if (S.v < 11) verteileTalent(S);
  if (S.v < 12) aufVersion12(S);
  S.v = Math.max(S.v, 12);
  /* Neue Vereine stehen in der Datenbank immer am Ende */
  S.clubs.push(...VEREINE.slice(S.clubs.length).map(neuerVerein));
  S.clubs.forEach(ergaenzeSysteme);
  S.schiris ??= neueSchiris();
  S.euschiris ??= neueEuroschiris();
  /* Bis Version 0.2.15.2 fehlte das Land bei Vereinen der großen Auslandsligen */
  for (const { id, cl } of S.ligen) {
    const land = auslandVon(id);
    if (land) for (const i of cl) S.clubs[i].land ??= land;
  }
  if (!S.live) trenneDoppelte(S);
  for (const c of S.clubs) c.pl.forEach(ergaenzeWerte);
  for (const h of S.hum) for (const a of h.jugend || []) if (a.p) ergaenzeWerte(a.p);
  komprimiereArchiv(S);
  ergaenzeLandespokale(S);
  ergaenzeTitel(S);
  vergissAlteLieblinge(S);
  return S;
}

/** Bis 0.2.17.2 bekamen Pokalgegner nach dem Laden eines Spielstands Nummern, die schon vergeben waren. Die Spieler der
    Manager behalten ihre, alle anderen Doppelten bekommen neue. */
function trenneDoppelte(S) {
  const vergeben = new Set(),
    eigene = S.hum.map((h) => S.clubs[h.club]);
  for (const c of [...eigene, ...S.clubs.filter((q) => !eigene.includes(q))])
    for (const p of c.pl) {
      if (vergeben.has(p.id)) {
        const alt = p.id;
        p.id = neueId();
        c.xi = c.xi.map((id) => (id === alt ? p.id : id));
      }
      vergeben.add(p.id);
    }
}

/** Umbenannte Vereine heißen auch in laufenden Spielständen neu. `umbenannt.json` führt vom alten Namen zur
    `id`. Das muss zuerst geschehen, weil die übrigen Schritte Vereine am Namen erkennen. */
function benenneUm(S) {
  for (const c of S.clubs) {
    const v = UMBENANNT[c.n] && VEREINE.find((d) => d.id === UMBENANNT[c.n]);
    if (v) Object.assign(c, { n: v.name, s: v.kurz });
  }
}

function aufVersion12(S) {
  /* Noch in der Sommervorbereitung: Der neue Termin im Pokal passt noch, sonst bleibt es beim alten */
  if (S.vorb && !S.rd && S.eu?.P) S.eu.P.frueh = 1;
  const pause = S.rd === SPIELTAGE / 2 && S.phase === "office" && !S.europawoche;
  if (pause && !S.live) {
    /* Im Büro vor dem 18. Spieltag: Die Winterpause wird nachgeholt, alle fangen gemeinsam an */
    beginneWinter(S);
    S.turn = 0;
  } else if (pause || S.rd === SPIELTAGE / 2 + 1) (S.markt ??= neuerMarkt()).letzterTag = SPIELTAGE / 2 + 1;
}

function verteileTalent(S) {
  const gib = (p, club) => {
    /* In der Testfassung war das Talent überall gleich verteilt, deshalb neu auslosen */
    if (S.v === 10) delete p.tal;
    else if (p.tal) p.tal = ausDreiStufen(p.tal);
    gibTalent(p, S.clubs[club].base);
  };
  S.clubs.forEach((c, i) => c.pl.forEach((p) => gib(p, i)));
  for (const { p, club } of S.markt.liste) if (p) gib(p, club);
  for (const h of S.hum)
    h.jugend?.forEach((a, i) => {
      if (!a.p) return;
      gib(a.p, h.club);
      a.urteil = i;
    });
}

function aufVersion9(S) {
  if (S.v < 3) ergaenzeLigen(S);
  else S.clubs.push(...VEREINE.slice(S.clubs.length).map(neuerVerein));
  /* Das zuletzt gespielte System gilt als Stammsystem und wächst mit den bisherigen Spieltagen. */
  for (const c of S.clubs) {
    c.tac.sw ??= stammspielweise();
    c.eing ??= neueEingespieltheit(c.tac.f, c.pl.length ? Math.round(100 - 45 * 0.96 ** S.rd) : 75);
    if (c.tr === "grill") c.tr = "erholung";
  }
  /* Der nächste Gegner wird neu geplant, damit auch er eine Spielweise bekommt. */
  if (S.v < 7) for (const h of S.hum) delete h.geg;
  if (S.v < 8) uebernimmVertraege(S);
  neueMarktwoche(S, true);
}

function ergaenzeLigen(S) {
  setzeIds(Math.max(...S.clubs.flatMap((c) => c.pl.map((p) => p.id))) + 1);
  /* Vereine können seither die Liga gewechselt haben. Wer im Spielstand schon mitspielt, kommt nicht
     doppelt hinzu: An seine Stelle tritt ein Erstligist, der im Spielstand fehlt, in passender Stärke. */
  const dabei = new Set(S.clubs.map((c) => c.s)),
    fehlen = VEREINE.slice(0, S.clubs.length).filter((v) => !dabei.has(v.kurz));
  for (const v of VEREINE.slice(S.clubs.length)) {
    const d = dabei.has(v.kurz) ? { ...fehlen.pop(), id: v.id, staerke: v.staerke, stadion: v.stadion } : v;
    const c = neuerVerein(d);
    if (c.pl.length) c.xi = besteElf(c);
    S.clubs.push(c);
  }
  if (S.v === 1) {
    S.ligen = [{ ...neueLiga("d1", vereineAusDatenbank("d1")), fx: S.fx, res: S.res }];
    delete S.fx;
    delete S.res;
    delete S.sco;
  }
  for (const { id } of LIGEN.slice(S.ligen.length)) {
    const l = neueLiga(id, vereineAusDatenbank(id));
    while (l.res.length < S.rd) spieleHintergrund(S, l);
    S.ligen.push(l);
  }
  /* Mitten in der Saison ist es für die Pokale zu spät, sie beginnen mit der nächsten. */
  if (S.v === 1) {
    if (S.rd < 1) neuePokalsaison(S);
    else S.eu = null;
  }
}
