# Vitamin Well Rewards – prototype til brugertest

Klikbar prototype til bachelorprojektet. Brugeren scanner stregkoden på et produkt, får point og kan hente et gratis produkt, når der er point nok.

**Ikke en officiel Vitamin Well-løsning.** Kuponerne kan ikke bruges i butikker.

## Sådan virker den

1. Brugeren opretter sig med fornavn og bekræfter at være fyldt 18 år. Samtykke til markedsføring er frivilligt og slået fra som standard. Brugeren får 100 point i velkomstbonus.
2. Under **Scan** åbner kameraet, og brugeren scanner stregkoden (EAN-13) på produktet. Man kan også indtaste koden.
3. Point: NOCCO og Barebells giver 50 point, Vitamin Well og NOBE 40 point.
4. Regler: højst 5 scanninger om dagen, og samme produkt kan ikke scannes to gange inden for et minut.
5. Under **Belønninger** ses fremskridtet mod hvert gratis produkt. Når der er nok point, henter brugeren produktet og får en kupon, der vises ved kassen.
6. Under **Profil** kan brugeren slå markedsføring til og fra, slå **testtilstand** til (ingen daglig grænse) og slette sine data.

## Brugertest

Åbn `testkoder.html` på en computer, eller print den. Siden har fire fiktive testkoder (én pr. mærke) og to rigtige NOCCO-stregkoder. Testpersonerne scanner koderne med appen på deres telefon. Slå testtilstand til i profilen, hvis I vil nå hurtigt frem til et gratis produkt.

Kameraet virker kun over https (Vercel) eller på `localhost`.

## Læg den online med GitHub og Vercel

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
| `testkoder.html` | Stregkoder til brugertest |
| `vendor/html5-qrcode.min.js` | Bibliotek til stregkodescanning (Apache-2.0, se licensfil). Indlæses først, når man åbner Scan, så appen starter hurtigt |

### Datamodel

Data gemmes i browserens `localStorage` på den enkelte telefon. Strukturen følger tabellerne i projektets ER-diagram:

- `member`: id, navn, oprettet, mål-belønning, testtilstand
- `brand` og `product`: stamdata. Produktet identificeres ved stregkode (EAN) og har et pointtal
- `registration`: hvert scannet produkt (medlem, EAN, tidspunkt)
- `point_entry`: alle point ind og ud. Saldoen er summen. Hver post peger på enten en registrering eller en indløsning
- `reward` og `redemption`: gratis produkter og udstedte kuponer
- `consent_event`: historik over samtykke til markedsføring

## Begrænsninger (skal med i rapporten)

- **Stregkoder er ikke unikke pr. produkt.** Alle dåser af samme slags har samme EAN, så man kan scanne samme dåse flere gange. Prototypen begrænser det med en daglig grænse og et minuts spærretid. En rigtig løsning kræver en unik kode pr. produkt (fx under låget) eller kvitteringsscanning.
- Data ligger kun på telefonen. Der er ingen server, ingen login på tværs af enheder og ingen kobling til CRM.
- Kuponer valideres ikke i butikken.
- Ingen sikkerhedsgennemgang, og prototypen må ikke bruges med rigtige persondata ud over et fornavn.
- Skrifttypen hentes fra Google Fonts. Uden internet bruges systemets skrifttype.

Den første lokale version med Python og SQLite (fra gruppens tidligere arbejde) havde samme tabeller og kan bruges til at vise databasedesignet.
