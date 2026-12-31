/* Komprimiert Daten zu Text für den localStorage, ähnlich wie eine ZIP-Datei. Der Browser zählt Zeichen, deshalb
   trägt jedes Zeichen 15 Bit statt der 6 von Base64. */
import { deflateSync, inflateSync, strFromU8, strToU8 } from "fflate";
/*! Enthält fflate, Copyright (c) 2023 Arjun Barrett, MIT-Lizenz: https://github.com/101arrowz/fflate/blob/master/LICENSE */

/** Ab hier folgen 32768 Zeichen ohne Sonderbedeutung: JSON schreibt sie unverändert, keines ist ein halbes. */
const ANFANG = 0x5000,
  BITS = 15;

/** Vorn steht die Zahl der Bytes, dahinter ein Doppelpunkt. */
export function packe(daten) {
  const bytes = deflateSync(strToU8(JSON.stringify(daten)), { level: 9 });
  let text = bytes.length + ":",
    rest = 0,
    bits = 0;
  for (const b of bytes) {
    rest = (rest << 8) | b;
    bits += 8;
    if (bits < BITS) continue;
    bits -= BITS;
    text += String.fromCharCode(ANFANG + (rest >> bits));
    rest &= (1 << bits) - 1;
  }
  return bits ? text + String.fromCharCode(ANFANG + (rest << (BITS - bits))) : text;
}

export function entpacke(text) {
  const start = text.indexOf(":") + 1,
    bytes = new Uint8Array(parseInt(text, 10));
  let rest = 0,
    bits = 0,
    n = 0;
  for (let i = start; i < text.length; i++) {
    rest = (rest << BITS) | (text.charCodeAt(i) - ANFANG);
    bits += BITS;
    while (bits >= 8 && n < bytes.length) {
      bits -= 8;
      bytes[n++] = rest >> bits;
      rest &= (1 << bits) - 1;
    }
  }
  return JSON.parse(strFromU8(inflateSync(bytes)));
}
