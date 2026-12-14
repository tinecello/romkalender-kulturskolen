// POST /api/volt-foresporsel
// Sender forespørselen om Volt scene som e-post til Emilie med én gang.
// Tidligere lå varslingen i Netlify Forms' egen e-postvarsling; der ble
// innsendingen 9.12.2026 stoppet av spamfilteret og aldri sendt videre.
// Nå sendes e-posten her, og læreren får bare «sendt» når den faktisk gikk av gårde.
import type { Config } from "@netlify/functions";
import nodemailer from "nodemailer";
import { lesForesporsel, varselEpost, kvitteringEpost, VARSEL_TIL_STANDARD } from "../../lib/foresporsel.mjs";

const SIDE = "https://romkalender-kulturskolen.netlify.app/";

function env(navn: string, standard = "") {
  return Netlify.env.get(navn) ?? standard;
}

function transport() {
  const user = env("SMTP_USER");
  const pass = env("SMTP_PASS");
  if (!user || !pass) throw new Error("SMTP_USER/SMTP_PASS mangler i Netlify-miljøvariablene");
  const port = Number(env("SMTP_PORT", "465"));
  return nodemailer.createTransport({
    host: env("SMTP_HOST", "smtp.gmail.com"),
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

// Beholder loggen i Netlify Forms, men uten at den avgjør om e-posten går ut.
async function arkiver(data: Record<string, string>, origin: string) {
  const body = new URLSearchParams({ "form-name": "volt-foresporsel", ...data });
  const res = await fetch(origin, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  if (!res.ok) throw new Error(`Netlify Forms svarte ${res.status}`);
}

export default async (req: Request) => {
  let felt: Record<string, string> = {};
  try {
    const type = req.headers.get("content-type") || "";
    if (type.includes("application/json")) {
      felt = await req.json();
    } else {
      for (const [k, v] of await req.formData()) felt[k] = String(v);
    }
  } catch {
    return Response.json({ ok: false, feil: "Kunne ikke lese skjemaet." }, { status: 400 });
  }

  const lest = lesForesporsel(felt);
  if (!lest.ok) return Response.json({ ok: false, feil: lest.feil }, { status: 400 });
  const data = lest.data;

  const til = env("VOLT_VARSEL_TIL", VARSEL_TIL_STANDARD);
  const kopi = env("VOLT_VARSEL_KOPI");
  const avsender = env("SMTP_FROM", `Romkalender Lørenskog kulturskole <${env("SMTP_USER")}>`);

  const varsel = varselEpost(data, SIDE);
  try {
    await transport().sendMail({
      from: avsender,
      to: til,
      ...(kopi ? { cc: kopi } : {}),
      replyTo: varsel.replyTo,
      subject: varsel.subject,
      text: varsel.text,
    });
  } catch (err) {
    console.error("volt-foresporsel: varsel til", til, "feilet", err);
    return Response.json(
      { ok: false, feil: `Forespørselen ble ikke sendt. Send e-post direkte til ${til}.` },
      { status: 502 },
    );
  }

  // Kvittering og arkiv skal aldri velte en forespørsel som alt er varslet.
  const kvittering = kvitteringEpost(data, til);
  await Promise.allSettled([
    transport().sendMail({
      from: avsender,
      to: data.epost,
      subject: kvittering.subject,
      text: kvittering.text,
    }),
    arkiver(data, new URL(req.url).origin + "/"),
  ]).then((r) => r.forEach((x) => x.status === "rejected" && console.warn("volt-foresporsel:", x.reason)));

  return Response.json({ ok: true, varslet: til });
};

export const config: Config = { path: "/api/volt-foresporsel", method: "POST" };
