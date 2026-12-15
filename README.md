# Vitamin Well Rewards – prototype til brugertest

Klikbar prototype til bachelorprojektet. Under hver dåse eller inde i hver indpakning står en unik kode. Brugeren scanner koden (QR) eller skriver den ind, får point og kan hente et gratis produkt, når der er point nok.

**Ikke en officiel Vitamin Well-løsning.** Kuponerne kan ikke bruges i butikker.

## Sådan virker den

1. Brugeren opretter sig med fornavn og bekræfter at være fyldt 18 år. Samtykke til markedsføring er frivilligt og slået fra som standard. Brugeren får 100 point i velkomstbonus.
2. Under **Scan** åbner kameraet, og brugeren scanner QR-koden under dåsen. Koden kan også skrives ind (8 tegn, fx NCHW-GQ49). Store/små bogstaver og bindestreg er ligegyldige.
3. Point: NOCCO og Barebells giver 50 point, Vitamin Well og NOBE 40 point.
4. Hver kode giver kun point én gang. Koden afslører, hvilket produkt den hører til.
5. Under **Belønninger** ses fremskridtet mod hvert gratis produkt. Når der er nok point, henter brugeren produktet og får en kupon, der vises ved kassen.
6. Under **Profil** kan brugeren slå markedsføring til og fra og slette sine data.

## Brugertest

Åbn `testkoder.html` på en computer, eller print den og klip kortene ud. Siden har 40 fiktive koder, 10 pr. mærke, som QR-kode og som tekst. Testpersonerne scanner koderne med appen på deres telefon. Med 100 point i velkomstbonus skal man bruge 6–8 koder for at nå et gratis produkt.

Kameraet virker kun over https (Vercel) eller på `localhost`.

## Læg den online med Vercel

**Hurtigst (uden GitHub):** På vercel.com/new klikker I på **folder** nederst på siden, vælger mappen `vitamin-well-rewards` og klikker **Deploy**.

**Med GitHub (opdaterer automatisk):**

1. Opret et nyt repository på GitHub, fx `vitamin-well-rewards`.
2. Læg filerne i repositoriet:
   ```
   git init
   git add .
   git commit -m "Loyalitetsapp-prototype"
   git branch -M main
   git remote add origin <jeres repo-url>
   git push -u origin main
   ```
3. Log ind på vercel.com, vælg **Add New → Project**, og importer repositoriet.
4. Lad alle indstillinger være som standard (Framework Preset: *Other*), og klik **Deploy**.
5. Del linket med testpersonerne. Hver gang I pusher til GitHub, opdaterer Vercel siden automatisk.

Kør lokalt: åbn en terminal i mappen og skriv `python3 -m http.server 8000`. Åbn derefter http://localhost:8000.

## Opbygning

Ren HTML, CSS og JavaScript uden byggetrin, så den kan ligge direkte på Vercel.

| Fil | Indhold |
| --- | --- |
| `index.html` | Skærmene: start, hjem, scan, belønninger, profil |
| `styles.css` | Design |
| `app.js` | Datamodel, forretningsregler og kamerascanning |
| `testkoder.html` | QR-koder til brugertest |
| `html5-qrcode.min.js` | Bibliotek til QR-scanning (Apache-2.0, se licensfil). Indlæses først, når man åbner Scan, så appen starter hurtigt |
| `qrcode-generator.js` | Laver QR-koderne på testkoder-siden (MIT, se licensfil) |

### Datamodel

Data gemmes i browserens `localStorage` på den enkelte telefon. Strukturen følger tabellerne i projektets ER-diagram:

- `member`: id, navn, oprettet, mål-belønning, testtilstand
- `brand` og `product`: stamdata. Ét produkt pr. mærke med pointtal
- `product_code`: de unikke koder. Hver kode hører til ét produkt
- `registration`: hver brugt kode (medlem, kode, produkt, tidspunkt). En kode kan kun registreres én gang
- `point_entry`: alle point ind og ud. Saldoen er summen. Hver post peger på enten en registrering eller en indløsning
- `reward` og `redemption`: gratis produkter og udstedte kuponer
- `consent_event`: historik over samtykke til markedsføring

## Begrænsninger (skal med i rapporten)

- **Koder tjekkes kun på telefonen.** Prototypen husker brugte koder lokalt, så samme kode kan bruges én gang på hver telefon. En rigtig løsning kræver en fælles server/database, der markerer koden som brugt for alle, og et sikkert system til at lave og trykke koderne.
- Koderne er fiktive og ligger i `app.js`. I en rigtig løsning ligger de kun på serveren.
- Data ligger kun på telefonen. Der er ingen server, ingen login på tværs af enheder og ingen kobling til CRM.
- Kuponer valideres ikke i butikken.
- Ingen sikkerhedsgennemgang, og prototypen må ikke bruges med rigtige persondata ud over et fornavn.
- Skrifttypen hentes fra Google Fonts. Uden internet bruges systemets skrifttype.

Den første lokale version med Python og SQLite (fra gruppens tidligere arbejde) havde samme tabeller og en server, der sikrer, at en kode kun bruges én gang på tværs af brugere. Den kan bruges til at vise databasedesignet.
