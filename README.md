# BoekenMatch V2

Nederlandstalige boekenquiz voor vmbo-leerlingen, met een lichte vormgeving,
acht stappen, maximaal twaalf interesses, lokale feedback, omslagen, een
uitlegbare top vijf en vijf andere tips. De app is statisch: geen account,
backend, sleutel, npm-installatie of buildstap nodig.

## Starten en testen

Gebruik de bestaande checkout; een extra worktree is niet nodig.

```sh
cd /workspace/boekenmatchV2
python3 -m venv /workspace/boekenmatch-tools
/workspace/boekenmatch-tools/bin/python -m pip install -r requirements-dev.txt
python3 -m http.server 8000 --bind 127.0.0.1
```

Node 18+ is nodig voor de logische tests. De browsertests gebruiken Chromium op
`/usr/bin/chromium`. Voer ze uit in een tweede terminal:

```sh
node --test tests/*.test.cjs
/workspace/boekenmatch-tools/bin/python -m unittest discover -s tests -p 'test_*.py'
/workspace/boekenmatch-tools/bin/python scripts/validate_profile_schema.py
/workspace/boekenmatch-tools/bin/python tests/browser.test.py
/workspace/boekenmatch-tools/bin/python tests/covers.browser.test.py
/workspace/boekenmatch-tools/bin/python tests/preferences.browser.test.py
node scripts/quality_report.cjs
```

Browsertests blokkeren externe HTTPS-verzoeken. Ze controleren dus ook dat de
quiz en lokaal opgeslagen omslagen zonder externe aanbieders werken. Live
beschikbaarheid is een afzonderlijke gedateerde onderhoudscontrole.

## Betrouwbare boekprofielen

Alle 1.529 oorspronkelijke Excelregels blijven behouden, naast de bestaande
catalogusrecords. `js/bookProfile.js` maakt voor ieder record hetzelfde schema.
Elke eigenschap bevat waarde, status, betrouwbaarheid, bron en controledatum.
Onbekend is `null`; nul of `false` betekent een echte vastgestelde waarde.
De originele bronbestanden en bestaande covers/teasers worden niet overschreven.

De vroegere redactionele testgetallen voor leesniveau, moeilijkheid en pagina's
worden bewaard als voorlopige historische claims en niet als bevestigde feiten
gebruikt. C/D uit Excel is geen bewezen indeling in basis/kader/GT. Leeftijd,
leesniveau en belevingsniveau blijven verschillende eigenschappen.

`data/book-assessments.json` bevat herleidbare hoofd- en bijonderwerpen en enkele
expliciete leeskenmerken uit bronbeschrijvingen. Dat zijn broninschattingen;
er worden geen numerieke intensiteiten of leesniveaus uit een flaptekst afgeleid.
`data/book-reviews.json` biedt gevalideerde aanvullingen na echte beoordeling.
ISBN, paginatal, uitgever en editiejaar vereisen een editiecontrole.

De engine gebruikt één berekening voor alle boeken. Interesses, verhaalkeuzes,
leesvaardigheid, leerjaar, motivatie en optionele voorkeuren tellen mee voor zover
er betrouwbare eigenschappen zijn. Ontbrekende eigenschappen leveren geen bonus
of straf op. Een inhoudelijke tip vereist positieve bronaanwijzingen. Gegevenszekerheid
staat apart; zonder voldoende onderbouwing verschijnt geen matchpercentage.
Een voorlopig inhoudelijk passend boek is nog geen bevestigde schoolniveaumatch.

De leerling kan extra taal-, leeftijds-, tempo-, lengte- en realismevoorkeuren kiezen.
Onderwerpuitsluitingen en eisen aan niveau, toegankelijkheid of beschikbaarheid
worden strikt toegepast; met ontbrekende gegevens kunnen daardoor geen tips overblijven.
Geen duidelijke interesses is een toegestane keuze en geeft geen verzonnen persoonlijke lijst.

De selectie is deterministisch. Nummer één blijft de sterkste inhoudelijke match;
auteur- en onderwerpvariatie voor de overige posities blijft binnen vijf scorepunten.
Dezelfde werkidentiteit komt niet dubbel in een top vijf. Feedback wordt uitsluitend
in sessionStorage bewaard, antwoorden alleen in geheugen. Er is geen tracking.

## Kwaliteitscontrole en onderhoud

Open `kwaliteit.html` voor een doorzoekbare controlelijst. De actuele tellingen en
alle twintig voor/na-testprofielen worden gegenereerd uit de werkelijk geladen data:

```sh
node scripts/profile_schema.cjs
node scripts/quality_report.cjs
```

- [Oorspronkelijke databaseanalyse](DATABASE_ANALYSE.md)
- [Actuele databasekwaliteit](DATABASE_KWALITEIT.md)
- [Matchberekening en beoordelingsregels](MATCHING_UITLEG.md)
- [Twintig leerlingprofielen, voor en na](TESTRESULTATEN.md)
- [Prioriteiten voor handmatige controle](HANDMATIGE_CONTROLE.md)
- [Implementatie, beperkingen en uitgevoerde controles](IMPLEMENTATIE_OVERZICHT.md)
- [Onderhoud en beoordelingsrubriek](ONDERHOUD.md)

Bronclassificaties opnieuw maken kan met `scripts/build_book_assessments.py` als de
broncache beschikbaar is. Een herclassificatie verandert de oorspronkelijke
broncontroledatum niet. Een ontbrekende of onvolledige cache mag de opgeslagen
classificaties niet stilzwijgend wissen. Zie ONDERHOUD.md voor bewust brononderhoud.

## Omslagen en schoolcatalogus

Lokale catalogusomslagen hebben voorrang. Ontbreekt een bevestigde omslag, dan
blijft een neutraal alternatief beschikbaar. Varianten en bronnen staan in de
boekdetails. Titel/auteur zijn gecontroleerd, de fysieke druk uit Excel niet;
daarom vermeldt de app dat de omslag van een andere druk kan afwijken.
Zie [COVERS.md](COVERS.md) voor de oorspronkelijke omslagverzameling.

Beschikbaarheid is een momentopname. De beperkte nieuwe prioriteitscontrole staat
in `data/availability-observations.json`; oudere Aura-records blijven historisch
bewaard. Alleen waarnemingen van maximaal zeven dagen oud tellen als recent.
Een Aura-recordlink wordt alleen gebruikt wanneer de identiteit is bevestigd;
anders opent de algemene schoolcatalogus. Controleer daar de huidige uitleenstatus.

## GitHub Pages

Deze branch kan als statische Pages-bron worden gepubliceerd, vanuit de hoofdmap.
Alle assets en JSON-bestanden gebruiken relatieve paden, ook onder `/boekenmatchV2/`.
Een lokale controle van die submap staat in de browsertests. Publicatie van deze
uitbreiding volgt pas na beoordeling en samenvoeging van de featurebranch; `main`
blijft tijdens deze opdracht ongewijzigd.

[ENVIRONMENT.md](ENVIRONMENT.md), [ENRICHMENT.md](ENRICHMENT.md) en COVERS.md beschrijven
ook eerdere onderhoudsrondes. Hun oude tellingen zijn historische momentopnamen;
DATABASE_KWALITEIT.md is het actuele rapport voor de nieuwe engine.
