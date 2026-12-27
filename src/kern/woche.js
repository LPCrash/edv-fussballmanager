/* Was zwischen zwei Spieltagen passiert: Geld, Training, Stimmung, Ereignisse */
import { EREIGNISSE } from "../datenbank/ereignisse.js";
import { SCHLAGZEILEN, SPONSOREN } from "../datenbank/index.js";
import { aendereStimmung, gehaelter } from "./verein.js";
import { begrenze, waehle, zufall, zufallszahl } from "./helfer.js";
import { berechneTabelle, saisonziel } from "./liga.js";

export function zieheEreignis(S, h) {
  h.ev =
    zufall() < 0.75
      ? {
          i: zufallszahl(0, EREIGNISSE.length - 1),
          p: waehle(S.clubs[h.club].pl).id,
          done: null,
        }
      : null;
}

/** Bucht nach dem Abpfiff Ergebnisse, Geld, Training und Stimmung. */
export function schliesseSpieltagAb(S, day) {
  S.res.push(day.map((m) => [...m.g]));
  S.sco = day.map((m) => m.sc);
  for (const c of S.clubs)
    for (const p of c.pl) {
      if (p.nu) delete p.nu;
      else if (p.inj) p.inj--;
      if (p.sus) p.sus--;
      if (p.red) {
        p.sus = 2;
        delete p.red;
      }
      if (p.yel >= 5) {
        p.yel = 0;
        p.sus = 1;
      }
    }
  const tb = berechneTabelle(S);
  day.forEach((m) =>
    m.s.forEach((x, i) => {
      const c = x.c,
        d = m.g[i] - m.g[1 - i],
        o = m.s[1 - i].c,
        t = x.hu ? c.tr : "ball";
      c.pen = 0;
      for (const p of c.pl) {
        const pl = x.played.has(p.id);
        let f =
          p.form * 0.75 + (zufall() - 0.5) * (p.t === "diva" ? 2.6 : 1.3) + (pl ? Math.sign(d) * 0.35 : -0.1);
        p.fit = begrenze(p.fit + 13, 30, 100);
        if (t === "ball") {
          f += 0.3;
          if (p.age < 24 && zufall() < 0.14) p.s = Math.min(9.9, +(p.s + 0.1).toFixed(1));
        }
        if (t === "lauf") {
          p.fit = begrenze(p.fit + 9, 30, 100);
          f -= 0.2;
        }
        if (t === "elf") {
          c.pen = 1;
          f += 0.12;
        }
        if (t === "grill") {
          f += 0.75;
          p.fit -= 5;
        }
        p.form = begrenze(f, -3, 3);
      }
      if (!x.hu) return;
      const h = S.hum.find((q) => q.club === x.ci),
        rk = tb.findIndex((q) => q.i === x.ci) + 1,
        b = [];
      if (!i) {
        const dem = begrenze(0.35 + c.fan / 140 + (19 - rk) / 60 - (c.price - 14) * 0.036, 0.06, 1),
          z = Math.round((c.cap * dem) / 100) * 100;
        b.push([z.toLocaleString("de") + " Zuschauer", Math.round((z * c.price) / 1000)]);
      }
      const sp = SPONSOREN[c.sp ?? 0];
      b.push(["Sponsor " + sp.name, sp.proWoche + (d > 0 ? sp.proSieg : 0)]);
      b.push(["Gehälter", -gehaelter(c)]);
      c.cash += b.reduce((q, e) => q + e[1], 0);
      h.bill = b;
      aendereStimmung(c, "fan", d > 0 ? 4 : d < 0 ? -4 : 0);
      if (c.price > 18) aendereStimmung(c, "fan", 18 - c.price);
      aendereStimmung(
        c,
        "board",
        (d > 0 ? 4 : d < 0 ? -4 : 0) + (rk <= saisonziel(S, x.ci) ? 1 : -1) - (c.cash < 0 ? 6 : 0),
      );
      h.last = [S.rd, day.indexOf(m)];
      h.news = [
        waehle(
          SCHLAGZEILEN[
            d > 2 ? "hoherSieg" : d > 0 ? "sieg" : !d ? "remis" : d < -2 ? "debakel" : "niederlage"
          ],
        )
          .replace("{c}", c.s)
          .replace("{o}", o.s)
          .replace("{m}", h.n),
      ];
      if (c.cash < 0)
        h.news.push(
          "Die Bank ruft an. Dauernd. Minus auf dem Konto kostet dich das Vertrauen des Vorstands.",
        );
      if (c.board <= 0 && S.rd < 33) {
        const alt = [...tb].reverse().find((q) => !S.hum.some((z) => z.club === q.i));
        const nc = S.clubs[alt.i];
        h.club = alt.i;
        Object.assign(nc, {
          board: 55,
          fan: 55,
          cash: 900,
          sp: null,
        });
        h.bill = h.last = null;
        h.news = [
          "ENTLASSEN! " +
            c.s +
            " hat dein Büro geräumt. Zum Glück sucht " +
            nc.n +
            " jemanden, der nicht viele Fragen stellt.",
        ];
      }
    }),
  );
  S.rd++;
  S.turn = 0;
  S.phase = S.rd >= 34 ? "end" : "result";
  S.hum.forEach((h) => zieheEreignis(S, h));
}
