// Validering og e-posttekst for Volt-forespørsler.
// Holdes ren (ingen nettverk) slik at den kan testes med `npm test`.

export const VARSEL_TIL_STANDARD = "emikon@lorenskog.kommune.no";
export const VOLT_DAGER = 7;

const DATO = /^\d{4}-\d{2}-\d{2}$/;
const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;
const EPOST = /^[^@\s]+@[^@\s.]+\.[^@\s]+$/;

const OSLO_DATO = new Intl.DateTimeFormat("nb-NO", {
  timeZone: "Europe/Oslo", weekday: "long", day: "numeric", month: "long", year: "numeric",
});

const OSLO_YMD = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Oslo", year: "numeric", month: "2-digit", day: "2-digit",
});

export function iDagOslo(naa = new Date()) {
  return OSLO_YMD.format(naa);
}

function leggTilDager(ymd, dager) {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dager);
  return d.toISOString().slice(0, 10);
}

export function datoPaaNorsk(ymd) {
  return OSLO_DATO.format(new Date(`${ymd}T12:00:00Z`));
}

/**
 * Leser og validerer feltene fra skjemaet.
 * @returns {{ok: true, data: object} | {ok: false, feil: string}}
 */
export function lesForesporsel(felt, naa = new Date()) {
  const tekst = (n, maks) => String(felt[n] ?? "").trim().slice(0, maks);
  const navn = tekst("navn", 80);
  const epost = tekst("epost", 120).toLowerCase();
  const dato = tekst("dato", 10);
  const fra = tekst("fra", 5);
  const til = tekst("til", 5);
  const beskrivelse = tekst("beskrivelse", 2000);

  if (!navn || !epost || !dato || !fra || !til || !beskrivelse) {
    return { ok: false, feil: "Fyll ut alle feltene." };
  }
  if (!EPOST.test(epost)) return { ok: false, feil: "E-postadressen ser ikke riktig ut." };
  if (!DATO.test(dato)) return { ok: false, feil: "Datoen ser ikke riktig ut." };
  if (!HHMM.test(fra) || !HHMM.test(til)) return { ok: false, feil: "Klokkeslettene ser ikke riktige ut." };
  if (til <= fra) return { ok: false, feil: "Sluttid må være etter starttid." };
  if (fra < "08:00" || til > "20:00") return { ok: false, feil: "Volt scene kan bare bookes mellom 08:00 og 20:00." };

  const iDag = iDagOslo(naa);
  if (dato < iDag) return { ok: false, feil: "Datoen har passert." };
  if (dato > leggTilDager(iDag, VOLT_DAGER)) {
    return { ok: false, feil: `Forespørsler kan sendes tidligst ${VOLT_DAGER} dager før.` };
  }

  return { ok: true, data: { navn, epost, dato, fra, til, beskrivelse } };
}

/** E-posten til Emilie. Svar går til den som spør. */
export function varselEpost(d, side) {
  const naar = `${datoPaaNorsk(d.dato)}, kl. ${d.fra}–${d.til}`;
  return {
    subject: `Volt scene – forespørsel ${d.dato} kl. ${d.fra}–${d.til} (${d.navn})`,
    replyTo: `${d.navn} <${d.epost}>`,
    text: [
      "Ny forespørsel om Volt scene.",
      "",
      `Navn:    ${d.navn}`,
      `E-post:  ${d.epost}`,
      `Når:     ${naar}`,
      "",
      "Hva skal de gjøre:",
      d.beskrivelse,
      "",
      `Svar på denne e-posten for å bekrefte eller avslå – svaret går til ${d.epost}.`,
      `Tiden er ikke reservert før du har bekreftet. Romkalenderen: ${side}`,
    ].join("\n"),
  };
}

/** Kvitteringen til den som spør, så hun eller han vet at det faktisk gikk av gårde. */
export function kvitteringEpost(d, mottaker) {
  const naar = `${datoPaaNorsk(d.dato)}, kl. ${d.fra}–${d.til}`;
  return {
    subject: `Forespørselen om Volt scene er sendt (${d.dato} kl. ${d.fra}–${d.til})`,
    text: [
      `Hei ${d.navn.split(" ")[0]}!`,
      "",
      `Forespørselen din om Volt scene ${naar} er sendt til ${mottaker}.`,
      "Tiden er ikke reservert før du får bekreftelse derfra.",
      "",
      "Dette du skrev:",
      d.beskrivelse,
      "",
      "Dette er en automatisk kvittering fra romkalenderen ved Lørenskog kulturskole.",
    ].join("\n"),
  };
}
