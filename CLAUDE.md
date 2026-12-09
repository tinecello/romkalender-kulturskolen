# Romkalender – Lørenskog Kulturskole

Felles side der lærerne ser og booker rom. Live: https://romkalender-kulturskolen.netlify.app/
Netlify deployer automatisk fra `main` – alt som pushes til `main` går rett ut til lærerne.

Full spesifikasjon og beslutningslogg: claude.ai-prosjektet «Felles kalender for kulturskolen» (`romkalender-spesifikasjon.md`). Oppdater den når noe vesentlig endres.

## Rom
| Rom | Kilde | Booking | Farge |
|---|---|---|---|
| Elefantrommet | Supabase, `elefantrommet_bookings` | Direkte | #C70054 |
| Glassrommet | Supabase, `glassrommet_bookings` | Direkte | #2F5DA8 |
| Madsen-salen | SpeedAdmin API (venter på toveis) | Via SpeedAdmin + e-post til undervisningsinspektør | #B4570B |
| Volt scene | Outlook ICS (`VOLT_ICS_URL`), filtrert på «volt scene» | Forespørsel til Emilie (Netlify Forms `volt-foresporsel`) | #4A4A55 |

Hverdager 08–20, Europe/Oslo.

## Struktur
- `public/` – siden (index.html, app.js, style.css). Ingen byggesteg.
- `netlify/functions/kalender.mts` – `GET /api/kalender?from=&to=` (maks 35 dager). Feiler én kilde, vises de andre.
- `lib/rooms.mjs` – romdefinisjoner. `lib/volt.mjs` – ICS-parsing og Volt-filter.
- `test/` – `npm test` (bruker `test/sample.ics`).

## Regler
- **Ikke endre Supabase-databasen** (tabeller, funksjoner, RLS) uten at Tine sier ja. Eksisterende bookinger skal aldri røres.
- Kjør `npm test` før push. Sjekk siden i nettleser etter deploy (PC og mobil < 760 px).
- All tekst i grensesnittet på norsk bokmål. Ikke grønt i designet.
- Innlogging: e-postlenke med `token_hash`; `verifyOtp` kalles først når brukeren trykker «Fullfør innlogging» (beskytter mot e-postskannere). Ikke fjern dette steget.
- Før lenken sendes kalles `rombooking_har_tilgang(p_email)` (Supabase, boolsk, åpen for `anon`). Står ikke adressen i `elefantrommet_members` eller `glassrommet_members`, sendes ingen lenke – brukeren får «Denne adressen har ikke tilgang». Dette hindrer at skrivefeil gir en fungerende lenke uten rom, og at det opprettes tomme auth-brukere.
- Admin (Administrer brukere): kun tjohnsgaard@gmail.com, sjekkes også i databasen.
- Hemmeligheter kun i Netlify-miljøvariabler, aldri i koden: `VOLT_ICS_URL`, senere `SPEEDADMIN_API_URL`, `SPEEDADMIN_API_KEY`.

## Neste steg – Madsen-salen
Når SpeedAdmin gir toveis API:
1. Hent bookinger inn i `/api/kalender` (status ok/pending/error som de andre).
2. Ny Netlify-funksjon som skriver booking til SpeedAdmin.
3. E-post til undervisningsinspektøren ved hver ny booking (han legger den inn manuelt på en annen plattform).

## Publisering til Netlify koster kreditter
Hver publisering fra produksjonsgrenen (`main`) koster 15 Netlify-kreditter, og månedskvoten er begrenset. Derfor:
- **Samle endringene.** Ikke push mellomsteg eller småjusteringer én og én til `main`. Gjør hele oppgaven ferdig og send den ut i én push.
- **Større arbeid på egen gren.** Jobb på en arbeidsgren og test på forhåndsvisningen (gratis). Slå sammen til `main` én gang når alt er godkjent.
- **`[skip netlify]` når nettsiden ikke endres.** Endringer kun i README, CLAUDE.md, dokumentasjon, tester o.l. skal ha `[skip netlify]` i commit-meldingen.
- Ikke start ny publisering manuelt i Netlify uten at Tine ber om det.
