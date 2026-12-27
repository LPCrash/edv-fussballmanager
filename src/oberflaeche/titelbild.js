/* Pixelbild auf der Startseite */
import { $ } from "./bausteine.js";
import { waehle } from "../kern/helfer.js";

export function maleTitelbild() {
  const cv = $("#pix");
  if (!cv) return;
  const x = cv.getContext("2d"),
    r = (c, a, b, w, h) => {
      x.fillStyle = c;
      x.fillRect(a, b, w, h);
    };
  let q = 7;
  const rn = () => (q = (q * 16807) % 2147483647) / 2147483647;
  ["#0b0f3c", "#141a5e", "#232a86", "#3d3aa0", "#6a4bb0"].forEach((c, i) => r(c, 0, i * 9, 240, 9));
  for (let i = 0; i < 30; i++) r("#fff", (rn() * 240) | 0, (rn() * 26) | 0, 1, 1);
  r("#15162e", 0, 38, 240, 34);
  for (let y = 40; y < 70; y += 3)
    for (let i = 1; i < 240; i += 3)
      if (rn() < 0.88) {
        r(waehle(["#d8232a", "#ffe92e", "#fff", "#3fe3ea", "#1b24b8"]), i, y + 1, 2, 2);
        r(waehle(["#f0c090", "#b9804f", "#7a4a2a"]), i, y, 2, 1);
      }
  r("#0a0a18", 0, 35, 240, 3);
  r("#fff", 0, 70, 240, 7);
  let t = 0;
  for (const [c, w] of [
    ["#d8232a", 40],
    ["#ffe92e", 40],
    ["#1b24b8", 40],
    ["#0d8a2c", 40],
    ["#d8232a", 40],
    ["#ffe92e", 40],
  ]) {
    r(c, t, 71, w - 1, 5);
    t += 40;
  }
  for (const px of [14, 220]) {
    r("#555c80", px, 8, 3, 30);
    r("#22264a", px - 8, 2, 19, 9);
    for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) r("#fffbd0", px - 6 + a * 6, 4 + b * 4, 4, 2);
  }
  x.globalAlpha = 0.13;
  x.fillStyle = "#fffbd0";
  for (const [a, b, c] of [
    [15, 30, 130],
    [221, 110, 210],
  ]) {
    x.beginPath();
    x.moveTo(a, 8);
    x.lineTo(b, 110);
    x.lineTo(c, 110);
    x.fill();
  }
  x.globalAlpha = 1;
  for (let i = 0; i < 8; i++) r(i % 2 ? "#12983a" : "#0d8a2c", i * 30, 77, 30, 43);
  r("#fff", 0, 86, 240, 1);
  r("#fff", 176, 86, 1, 34);
  r("#fff", 196, 62, 2, 30);
  r("#fff", 232, 62, 2, 30);
  r("#fff", 196, 62, 38, 2);
  x.globalAlpha = 0.4;
  for (let a = 200; a < 232; a += 4) r("#fff", a, 64, 1, 27);
  for (let a = 67; a < 90; a += 4) r("#fff", 198, a, 34, 1);
  x.globalAlpha = 1;
  const spr = (sx, sy, k, a, pal) =>
    a.forEach((l, j) => [...l].forEach((c, i) => pal[c] && r(pal[c], sx + i * k, sy + j * k, k, k)));
  const pl = [
    "..hhh...",
    "..sss...",
    "..sss...",
    ".ttttt..",
    "sttttts.",
    "s.ttt..s",
    "..www...",
    "..w.ww..",
    ".ss..ss.",
    ".tt...t.",
    "bb....bb",
  ];
  x.globalAlpha = 0.35;
  r("#000", 120, 107, 26, 3);
  r("#000", 206, 90, 16, 2);
  r("#000", 20, 117, 38, 3);
  x.globalAlpha = 1;
  spr(120, 86, 2, pl, {
    h: "#3a1d0a",
    s: "#e8b080",
    t: "#d8232a",
    w: "#fff",
    b: "#111",
  });
  spr(208, 79, 1, pl, {
    h: "#c88a20",
    s: "#f0c090",
    t: "#ffe92e",
    w: "#111",
    b: "#fff",
  });
  r("#fff", 152, 101, 5, 5);
  r("#111", 154, 103, 2, 2);
  spr(
    18,
    63,
    3,
    [
      "...cccc...",
      "..cccccc..",
      "...ssss...",
      "...sgsg...",
      "...smms...",
      "..kkwkkk..",
      ".kkkrkkkk.",
      ".kkkrkkkks",
      "skkkkkkkss",
      ".kkkkkkk..",
      ".kkkkkkk..",
      "..kkkkk...",
      "..kkkkk...",
      "..pp.pp...",
      "..pp.pp...",
      "..pp.pp...",
      ".bbb.bbb..",
    ],
    {
      c: "#6b4a2a",
      s: "#f0c090",
      g: "#111",
      m: "#5a3010",
      k: "#c9a26a",
      w: "#fff",
      r: "#d8232a",
      p: "#33385c",
      b: "#111",
    },
  );
}
