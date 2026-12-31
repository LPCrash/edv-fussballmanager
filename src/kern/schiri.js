/* Schiedsrichter und ihre Fehlentscheidungen. Namen und Texte stehen in `schiris.json`.
   `S.schiris` sind die aktiven deutschen, `S.euschiris` die aus dem Ausland für den Europapokal:
   { i Nummer in der Datenbank, a Alter, k Können von 1 bis 10 }. Das Können
   steht nirgends, es wird vor dem Anpfiff nur angedeutet. Im Ausland hat jeder dazu eine `linie` (Faktor auf Karten,
   Freistöße und Elfmeter, meist unter 1) sowie eine Art Fehler, die `stark` selten und eine, die `schwach` oft passiert. */
import { SCHIRIS, SPIELTEXTE, SZENEN } from "../datenbank/index.js";
import { begrenze, waehle, waehleNachGewicht, zufall, zufallszahl } from "./helfer.js";
import { gibGelb, merkeKarte } from "./karten.js";
import { spielerVon } from "./spieler.js";
import { fuelle, waehleFrisch } from "./spieltexte.js";
import { elfmeterquote, schuetzeFuer } from "./standards.js";
import { torbedeutung, zaehleTor } from "./torzaehler.js";

const PERSONEN = SCHIRIS.personen,
  EUROPA = SCHIRIS.europa;

/** Wer mit einem Können in der Datenbank steht, pfeift von Anfang an. Die Übrigen rücken nach. */
export const neueSchiris = (personen = PERSONEN) =>
  personen.flatMap(({ alter, koennen }, i) => (koennen ? [{ i, a: alter, k: koennen }] : []));
export const neueEuroschiris = () => neueSchiris(EUROPA);

/** Fehler pro Spiel je nach Können: beim schlechtesten in drei von vier Spielen, beim besten fast nie. */
const FEHLER = 0.9,
  /** Nur in Minuten, in denen sonst nichts passiert, deshalb etwas öfter als 1 / 90. */
  JE_MINUTE = 1 / 78;
export const fehlerquote = (k) => FEHLER * (1 - k / 10.5) ** 1.5;

/** So viele Einsätze muss ein Schiri warten. Mehr als vier Partien mit Managern gibt es nie zugleich. */
const PAUSE = 5;

const schiriMit = (S, i) => S.schiris?.find((q) => q.i === i);
export const schiriname = (i) => PERSONEN[i].name;

/** Irgendein aktiver Schiri fürs nächste Ligaspiel, damit das Büro über ihn reden kann. */
export const irgendeinSchiri = (S) => S.schiris?.length && waehle(S.schiris).i;

const EUROPAPOKALE = ["L", "C", "U"];

/** So weit weicht jemand an einem Abend höchstens von der eigenen Linie ab. */
const TAGESFORM = 0.25;

/** Im Europapokal pfeift jemand aus einem Drittland, also aus keinem der beiden Länder. */
function ausDrittland(S, s) {
  const laender = s.map((x) => x.c.land),
    zuletzt = (S.eugepfiffen ??= []),
    q = waehle(S.euschiris.filter(({ i }) => !zuletzt.includes(i) && !laender.includes(EUROPA[i].land)));
  zuletzt.push(q.i);
  if (zuletzt.length > PAUSE) zuletzt.shift();
  const { name, land, linie, stark, schwach } = EUROPA[q.i];
  return { n: name, land, k: q.k, a: q.a, linie: +(linie * (1 - TAGESFORM + 2 * TAGESFORM * zufall())).toFixed(2), stark, schwach };
}

/** Teilt einer Partie einen Schiri zu, sofern der Spielstand welche hat (Testspiele haben keinen). Hat ein
    Ereignis im Büro für dieses Ligaspiel schon einen angekündigt (`h.schiri`), kommt der. Seine `laune` je Seite
    reicht von -1 bis 1: Sie macht Karten seltener und Fehler zum eigenen Nachteil auch. */
export function teileEin(S, wb, s = []) {
  if (!S.schiris?.length) return undefined;
  if (S.euschiris && EUROPAPOKALE.includes(wb)) return ausDrittland(S, s);
  const angekuendigt = s.map((x) => {
      const w = S.ligen?.some((l) => l.id === wb) && S.hum.find((h) => h.club === x.ci)?.schiri;
      return w && w.rd === S.rd && w.saison === S.season && schiriMit(S, w.i) ? w : null;
    }),
    w = angekuendigt.find(Boolean);
  if (w) {
    const q = schiriMit(S, w.i);
    return { n: PERSONEN[q.i].name, k: q.k, a: q.a, laune: angekuendigt.map((o) => (o?.i === w.i ? o.laune || 0 : 0)) };
  }
  const zuletzt = (S.gepfiffen ??= []),
    q = waehle(S.schiris.filter(({ i }) => !zuletzt.includes(i)));
  zuletzt.push(q.i);
  if (zuletzt.length > PAUSE) zuletzt.shift();
  return { n: PERSONEN[q.i].name, k: q.k, a: q.a };
}

/** Faktor auf Karten und Pfiffe. In Deutschland immer 1. */
export const schirilinie = (m) => m.schiri?.linie ?? 1;

/** Faktor auf die Karten der Seite `i`. */
export const schirilaune = (m, i) => schirilinie(m) * (1 - 0.3 * (m.schiri?.laune?.[i] || 0));

const mitName = (vorlage, { n, a }) => vorlage.replaceAll("{r}", n).replaceAll("{a}", a);

/** Name, im Europapokal mit Land: „Joop Fluitketel aus den Niederlanden“. */
export const mitHerkunft = ({ n, land }) => (land ? `${n} aus ${SCHIRIS.aus[land]}` : n);

/** Wie oft es vor dem Anpfiff darum geht, dass er von weit her kommt, und wie oft um eine auffällige Linie. */
const FREMD = 0.4,
  LINIE = 0.4;

/** Zeile vor dem Anpfiff. Sie deutet das Können an, aber nicht immer. */
export function schiriansage({ schiri }) {
  const { k, a } = schiri,
    w = zufall(),
    art = a >= RENTE - 1 && w < 0.4 ? "abschied" : w > 0.75 ? "egal" : k < 4 ? "schwach" : k < 7 ? "mittel" : "stark";
  if (!schiri.land) return mitName(waehleFrisch(SCHIRIS.ansage[art]), schiri);
  const { linie = 1 } = schiri,
    auffaellig = linie < 0.7 ? "locker" : linie > 1.05 ? "streng" : "",
    thema = auffaellig && zufall() < LINIE ? auffaellig : zufall() < FREMD ? "europa" : art;
  return mitName(waehleFrisch(SCHIRIS.ansage[thema]), { ...schiri, n: mitHerkunft(schiri) });
}

/* ---------- Sommer ---------- */

/** Mit 47 ist Schluss, ab 45 hören manche früher auf. */
const RENTE = 47,
  FRUEHER = 45,
  LUST = 0.3;

/** Der Schiri ein Jahr später oder null, wenn er aufhört. */
function altere(q) {
  const a = q.a + 1,
    k = q.k + (a < 35 ? 0.2 + zufall() * 0.7 : a < 42 ? zufall() * 0.5 - 0.2 : -0.1 - zufall() * 0.7);
  return a < RENTE && (a < FRUEHER || zufall() >= LUST) ? { ...q, a, k: +begrenze(k, 1, 10).toFixed(1) } : null;
}
const neuling = (i) => ({ i, a: zufallszahl(26, 30), k: +(2 + zufall() * 3.5).toFixed(1) });

/** Dasselbe im Ausland, ohne Zeitung: Auf jeden folgt jemand aus demselben Land, reihum. */
export function altereEuroschiris(S) {
  const aktiv = S.euschiris.map((q) => q.i);
  S.euschiris = S.euschiris.map((q) => {
    const alt = altere(q);
    if (alt) return alt;
    const landsleute = EUROPA.flatMap((p, i) => (p.land === EUROPA[q.i].land ? [i] : [])),
      ab = landsleute.indexOf(q.i),
      naechster = [...landsleute.slice(ab + 1), ...landsleute.slice(0, ab)].find((i) => !aktiv.includes(i));
    aktiv.push(naechster);
    return neuling(naechster);
  });
}

/** Alle werden ein Jahr älter: Junge lernen dazu, Ältere lassen nach. Wer aufhört, wird ersetzt.
    Liefert Zeilen für die Zeitung. */
export function altereSchiris(S) {
  const news = [],
    aktiv = S.schiris.map((s) => s.i);
  S.schiris = S.schiris.map((q) => {
    const alt = altere(q);
    if (alt) return alt;
    const a = q.a + 1,
      /* Der Reihe nach; sind alle durch, kommt ein Namensvetter von vorn */
      naechster = (S.schirinr = Math.max(S.schirinr ?? 0, ...aktiv) + 1),
      frei = PERSONEN[naechster] ? naechster : waehle(PERSONEN.map((_, i) => i).filter((i) => !aktiv.includes(i))),
      neu = neuling(frei);
    aktiv.push(frei);
    news.push(
      `${mitName(waehleFrisch(SCHIRIS.sommer.abschied), { n: PERSONEN[q.i].name, a })} ${mitName(waehleFrisch(SCHIRIS.sommer.neu), { n: PERSONEN[frei].name, a: neu.a })}`,
    );
    return neu;
  });
  return news;
}

/* ---------- Fehlentscheidungen ---------- */

const GEWICHTE = Object.fromEntries(Object.entries(SCHIRIS.fehler).map(([art, f]) => [art, f.gewicht]));

/** Was jemandem liegt, geht selten schief, die eigene Schwäche umso öfter. */
export const fehlergewichte = ({ stark, schwach }) =>
  stark ? { ...GEWICHTE, [stark]: GEWICHTE[stark] * 0.25, [schwach]: GEWICHTE[schwach] * 3 } : GEWICHTE;

/** Bei diesen Fehlern ist die Mannschaft, die gerade angreift, der Gewinner. */
const NUTZT = ["geschenkt", "wembley"];

/** Vielleicht irrt sich der Schiri in dieser ruhigen Minute, für beide Seiten gleich oft. Liefert Zeilen wie
    `spieleMinute`, sonst []. Die Zeile mit `fehler` (Verein, dem Unrecht geschieht) deckt ihn auf. */
export function fehlentscheidung(S, m, min) {
  if (!m.schiri || zufall() >= fehlerquote(m.schiri.k) * JE_MINUTE) return [];
  const [a, b] = m.schiri.laune || [0, 0],
    art = waehleNachGewicht(fehlergewichte(m.schiri)),
    opfer = zufall() < 0.5 - 0.25 * (a - b) ? 0 : 1;
  return irrt(S, m, min, art, NUTZT.includes(art) ? 1 - opfer : opfer);
}

/** Wie oft danach jemand nach dem Videobeweis ruft, den es noch nicht gibt. */
const VIDEOBEWEIS = 0.45;

/** Spielt den Fehler `art` und manchmal den Ruf nach dem Videobeweis. */
export function irrt(S, m, min, art, i) {
  const zeilen = spieleFehler(S, m, min, art, i);
  if (!zeilen.length || zufall() >= VIDEOBEWEIS) return zeilen;
  const { immer, [art]: eigene } = SCHIRIS.videobeweis,
    letzte = zeilen.at(-1),
    t = mitName(waehleFrisch(zufall() < 0.3 ? eigene : immer, m.s.some((q) => q.hu)), m.schiri);
  return [...zeilen, { min, ci: letzte.ci, k: "", sc: 0, t, teile: [t], st: letzte.st, w: 2600, ball: letzte.ball, calm: 1 }];
}

/** Spielt den Fehler `art`, Seite `i` ist am Ball (bei „gelb“ die bestrafte). */
function spieleFehler(S, m, min, art, i) {
  const x = m.s[i],
    y = m.s[1 - i],
    feld = (q, wo) =>
      q.xi.map((id, j) => j && wo.includes(q.sl[j]) && spielerVon(q.c, id)).filter(Boolean),
    k = spielerVon(y.c, y.xi[0]),
    /* Gelb bekommt nur, wer noch keine hat: Ein Platzverweis wäre zu viel des Schlechten */
    pool = art === "gelb" ? feld(x, "AMS").filter((p) => !x.yel.includes(p.id)) : feld(x, "MS"),
    a = (art === "geschenkt" && schuetzeFuer(x, "elf")) || waehle(pool),
    b = waehle(feld(x, "AMS").filter((p) => p !== a)),
    d = waehle(feld(y, "AMS"));
  if (!a || !b || !d) return [];
  const f = SCHIRIS.fehler[art],
    sichtbar = m.s.some((q) => q.hu),
    opfer = NUTZT.includes(art) ? y.ci : x.ci,
    namen = { v: x.c.s, g: y.c.s, a: a.n, b: b.n, d: d.n, k: k?.n || "Der Aushilfstorwart" },
    kurz = fuelle(f.kurz, namen, i),
    zeile = (texte, st, w, ex) => ({
      min,
      ci: x.ci,
      k: "",
      sc: 0,
      ...fuelle(waehleFrisch(texte, sichtbar).replaceAll("{r}", m.schiri.n), namen, i),
      st,
      w,
      ball: (i ? [42, 26, 14, 7] : [58, 74, 86, 93])[st - 1],
      ...ex,
    }),
    schuss = () => {
      x.shots++;
      return m.s.map((q) => q.shots);
    },
    tor = (texte, ex) => {
      m.g[i]++;
      m.sc.push([min, i, a.n]);
      const zaehler = zaehleTor(S, m, x, a, m.sc.filter((t) => t[1] === i && t[2] === a.n).length, sichtbar);
      return zeile(texte, 4, 3600 + 20 * zaehler.length, {
        k: "tor",
        sc: [...m.g],
        who: a.n,
        wen: a.id,
        zaehler,
        lab: torbedeutung(min, m.g[i] - m.g[1 - i]),
        ...ex,
      });
    };
  (m.fehler ??= []).push([min, art, m.s.findIndex((q) => q.ci === opfer)]);
  const auf = zeile(f.auf, 1, 1900);
  if (art === "verweigert") return [auf, zeile(f.ende, 2, 3000, { end: 1, fehler: opfer, kurz })];
  if (art === "gelb") {
    x.yel.push(a.id);
    gibGelb(a, x.konto);
    merkeKarte(x, a, 0, min);
    return [auf, zeile(f.ende, 1, 3000, { end: 1, k: "y", wen: a.id, fehler: opfer, kurz })];
  }
  if (art === "abseits")
    return [auf, zeile(f.chance, 3, 2300), zeile(f.ende, 3, 3200, { end: 1, fehler: opfer, kurz })];
  if (art === "wembley")
    return [auf, zeile(f.chance, 2, 2100, { schuesse: schuss() }), zeile(f.mom, 3, 2300), tor(f.tor, { fehler: opfer, kurz })];
  const pfiff = zeile(f.chance, 2, 2600, { schuesse: schuss(), fehler: opfer, elfer: true, kurz }),
    mom = zeile(SPIELTEXTE.momelf, 3, 2400),
    elfer = SZENEN.szenen.elfer;
  return [
    auf,
    pfiff,
    mom,
    zufall() < elfmeterquote(x, a)
      ? tor(elfer.tor, { kurz: fuelle("TOR {a}, Elfmeter", namen, i) })
      : zeile(SPIELTEXTE.elfnix, 4, 2300, { end: 1, kurz: fuelle("Elfmeter {a}, vergeben", namen, i) }),
  ];
}

/** Was die Zeitung für Seite `i` über den letzten Fehler des Schiris schreibt, höchstens eine Zeile. */
export function fehlerbericht(m, i) {
  const f = m.fehler?.at(-1);
  if (!f) return [];
  const [, art, opfer] = f;
  return [mitName(waehle(SCHIRIS.zeitung[opfer === i ? "opfer" : "nutzen"][art]), m.schiri)];
}
