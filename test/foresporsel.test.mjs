import assert from "node:assert/strict";
import { lesForesporsel, varselEpost, kvitteringEpost, datoPaaNorsk } from "../lib/foresporsel.mjs";

const NAA = new Date("2026-12-14T12:00:00Z");
const gyldig = {
  navn: "Adrian Danielsen",
  epost: "larer@example.no",
  dato: "2026-12-17",
  fra: "17:00",
  til: "19:00",
  beskrivelse: "Juleavslutning med bandet, 30 publikummere, trenger lys og lyd.",
};

// Godtar en vanlig forespørsel
const ok = lesForesporsel(gyldig, NAA);
assert.equal(ok.ok, true);
assert.equal(ok.data.epost, "larer@example.no");

// Avviser det som skal avvises
const avvis = [
  [{ ...gyldig, navn: "" }, "tomt navn"],
  [{ ...gyldig, epost: "ikke-en-epost" }, "ugyldig e-post"],
  [{ ...gyldig, dato: "17.12.2026" }, "feil datoformat"],
  [{ ...gyldig, til: "17:00" }, "slutt lik start"],
  [{ ...gyldig, fra: "19:00", til: "18:00" }, "slutt før start"],
  [{ ...gyldig, fra: "07:00" }, "før 08:00"],
  [{ ...gyldig, til: "21:00" }, "etter 20:00"],
  [{ ...gyldig, dato: "2026-12-13" }, "dato passert"],
  [{ ...gyldig, dato: "2026-12-22" }, "mer enn 7 dager fram"],
  [{ ...gyldig, beskrivelse: "   " }, "tom beskrivelse"],
];
for (const [felt, hvorfor] of avvis) {
  const r = lesForesporsel(felt, NAA);
  assert.equal(r.ok, false, `skulle avvises: ${hvorfor}`);
  assert.ok(r.feil.length > 5, `mangler begrunnelse: ${hvorfor}`);
}

// Grensene: i dag og siste dag i vinduet går gjennom
assert.equal(lesForesporsel({ ...gyldig, dato: "2026-12-14" }, NAA).ok, true);
assert.equal(lesForesporsel({ ...gyldig, dato: "2026-12-21" }, NAA).ok, true);

// Honeypot-feltet skal ikke lenger stoppe noen
assert.equal(lesForesporsel({ ...gyldig, "bot-field": "" }, NAA).ok, true);

// E-postene
const v = varselEpost(ok.data, "https://example.netlify.app/");
assert.match(v.subject, /Volt scene/);
assert.match(v.subject, /2026-12-17/);
assert.ok(v.replyTo.includes("larer@example.no"), "svar skal gå til den som spør");
assert.match(v.text, /Juleavslutning/);
assert.match(v.text, /17:00–19:00/);

const k = kvitteringEpost(ok.data, "rom@example.no");
assert.match(k.text, /Hei Adrian/);
assert.match(k.text, /ikke reservert/);

// Norsk dato
assert.match(datoPaaNorsk("2026-12-17"), /torsdag 17\. desember 2026/);

console.log("foresporsel: alle tester ok");
