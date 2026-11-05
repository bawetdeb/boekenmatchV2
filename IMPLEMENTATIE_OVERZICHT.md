# Implementatieoverzicht

Werkbranch: improve/reliable-book-profiles. Main wordt niet gewijzigd. Bestaande app, covers en teasers blijven behouden; nieuwe metadata is een aparte laag. De oorspronkelijke Excel- en bronbestanden worden niet overschreven.

## Doorvoeringen

- Uniform provenance-schema en validatie: js/bookProfile.js, data/book-profile.schema.json.
- Reproduceerbare hoofd-/bijclassificatie en expliciete lees- en leeftijdscitaten: scripts/build_book_assessments.py en data/book-assessments.json. Geen schoolniveau, intensiteit of numerieke moeilijkheid uit een korte beschrijving verzonnen.
- Gevalideerde handmatige aanvullingen via data/book-reviews.json.
- Gedateerde, beperkte beschikbaarheidswaarnemingen via scripts/refresh_priority_availability.py; onbekende status is niet onbeschikbaar.
- Eén vergelijkbare engine en deterministische diversificatie, aparte gegevenszekerheid, geen onbewezen percentages of leesclaims.
- Optionele leeftijdsgroep, tempo, lengte, realisme, taal, harde uitsluitingen en beoordelingseisen in de bestaande acht stappen. Geen voorkeur is null; ik weet het nog niet is bereikbaar.
- Bronvermelding, behouden teasers met juiste status, lees-/belevingswaarschuwingen en data-indicator in de bestaande lichte interface.
- Reproduceerbare kwaliteitsrapporten, twintig voor/na-profielen en prioriteitenlijst; statische docentweergave kwaliteit.html.

## Reproduceren

Gebruik de bestaande checkout, geen extra worktree. Vanuit /workspace/boekenmatchV2:

```sh
/workspace/boekenmatch-tools/bin/python scripts/build_book_assessments.py
node scripts/baseline_audit.cjs
node scripts/quality_report.cjs
node --test tests/*.test.cjs
/workspace/boekenmatch-tools/bin/python -m unittest discover -s tests -p 'test_*.py'
python3 -m http.server 8000 --bind 127.0.0.1
# In een tweede terminal:
/workspace/boekenmatch-tools/bin/python tests/browser.test.py
/workspace/boekenmatch-tools/bin/python tests/covers.browser.test.py
```

Zie ONDERHOUD.md voor beoordelingsschalen, veilige toevoegingen en cachebeheer. De eerste opdracht gebruikt gedateerde bronbeschrijvingen uit /workspace/boekenmatch-enrichment-cache; ontbreken die, haal ze bewust opnieuw op met de bestaande verrijker voordat je conclusies actualiseert. Een lokale herclassificatie is geen nieuwe live broncontrole. Beschikbaarheidswaarnemingen vernieuwen is een afzonderlijke optionele onderhoudsactie.

## Grenzen

- Geen gecontroleerde Basis/Kader/GT-beoordelingen in de oorspronkelijke bron.
- Een bronleeftijd is geen bewezen belevingsniveau.
- Numerieke intensiteiten en leesmoeilijkheid blijven onbekend zonder beoordeling.
- Een lokale omslag bevestigt titel/auteur, niet de druk uit Excel.
- Beschikbaarheidscontrole is beperkt tot een prioriteitsselectie; geen live volledige catalogus.

Deze wijzigingen maken ontbrekende onderwijskundige kennis zichtbaar en corrigeren oneerlijke berekening, maar maken onbeoordeelde boeken niet vanzelf verantwoord voor een opleiding of leerling. Een docent/mediatheekmedewerker moet de prioriteitslijst aanvullen. Automatische checks en feitelijk uitgevoerde testuitslagen worden bij oplevering hieronder bijgewerkt. De app blijft een statische site met relatieve paden, zonder server, sleutel of bouwstap en geschikt voor GitHub Pages.

## Daadwerkelijk uitgevoerde controles

Gecontroleerd op 2026-11-05; Node v24.19.0; Python 3.12; Playwright 1.62.0; systeem-Chromium.

| Commando | Uitkomst | Omvang |
| --- | --- | --- |
| node --test tests/*.test.cjs | passed | 41 |
| /workspace/boekenmatch-tools/bin/python -m unittest discover -s tests -p 'test_*.py' | passed | 30 |
| /workspace/boekenmatch-tools/bin/python scripts/validate_profile_schema.py | passed | 1550 |
| /workspace/boekenmatch-tools/bin/python tests/browser.test.py | passed | Quiz, limieten, modal, lokale feedback, andere tips, broninformatie, responsiviteit en kwaliteitsweergave; externe HTTPS geblokkeerd |
| /workspace/boekenmatch-tools/bin/python tests/covers.browser.test.py | passed | Echte lokale omslagen, varianten, bronvermelding en editievoorbehoud |
| /workspace/boekenmatch-tools/bin/python tests/preferences.browser.test.py | passed | Optionele filters, onbekend versus nul, geen interesses, Pages-subpad en kwaliteitsweergave |
| node scripts/catalog_report.cjs; node scripts/cover_report.cjs | passed | Aanvullende samenvattingen onder data/quality; oorspronkelijke rapporten behouden |


De twintig synthetische leerlingprofielen met echte catalogusgegevens worden automatisch op filters, determinisme, score-eindigheid en dubbele werken gecontroleerd. 12 opgeslagen bronpassages zijn daarnaast gericht beoordeeld. De oorspronkelijke Excelimport, verrijkingssnapshot, Aura-snapshot, omslagmanifesten, afbeeldingsbestanden en het oorspronkelijke Excelbestand zijn met Git vergeleken en ongewijzigd.

- Geen onafhankelijke docentvalidatie van schoolniveau of belevingsniveau
- Geen verse controle van alle online beschrijvingen
- Geen publicatie of wijziging op main
- Pages-subpad lokaal getest; nieuwe branch nog niet als live Pages gepubliceerd
