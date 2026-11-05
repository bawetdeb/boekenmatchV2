# Onderhoud en beoordelingsrubriek

## Bronbestanden en nieuwe boeken

Het oorspronkelijke Excelbestand en de afgeleide bronimport blijven in Git.
`python scripts/import_excel.py` reproduceert de huidige import. Toevoegen onderaan
behoudt bestaande rij-ID's. Verplaatsen, wijzigen of verwijderen van bestaande
rijen wordt geweigerd: daarvoor is een expliciete ID-migratie nodig, inclusief
behoud van oude bronbestanden, beoordelingen en omslagkoppelingen. Maak daarvoor
eerst een nieuwe branch. De import schrijft atomair en verwijdert geen bestaande
records automatisch.

Een nieuw Excelbestand heeft een nieuwe SHA-256. Verrijkings-, omslag- en
beschikbaarheidsbestanden worden op die hash gecontroleerd. Maak ze bewust opnieuw
voor de nieuwe bron; verander niet alleen de hash om validatie te omzeilen.
Bij onvolledige imports moet de app zichtbaar falen in plaats van stilletjes
boeken te verliezen.

## Verrijken in batches

De bestaande `scripts/enrich_catalog.py` haalt openbare catalogusgegevens op in
batches van 50. De commandoregelopties staan bij `--help`. De broncache staat in
deze omgeving in `/workspace/boekenmatch-enrichment-cache`; de cache met volledige
bronbeschrijvingen wordt niet publiek meegeleverd. De app werkt met korte
bronfragmenten, citaten en gedateerde URL's in de opgeslagen JSON-bestanden.

Een ontbrekende cache moet eerst bewust via de bestaande verrijker worden
opgebouwd. Bijvoorbeeld `python scripts/enrich_catalog.py --start 0 --limit 50`
voor de eerste batch (lees eerst `--help` en de bestaande checkpoints). Broninhoud
kan veranderd zijn: een netwerkherhaling is geen exacte historische reproductie.
Overschrijf de oorspronkelijke metadata niet om deze nieuwe laag bij te werken.

```sh
/workspace/boekenmatch-tools/bin/python scripts/build_book_assessments.py \
  --cache-dir /workspace/boekenmatch-enrichment-cache
node scripts/quality_report.cjs
```

De classificatie is regelgebaseerd en reproduceerbaar met dezelfde broncache en
regelversie. Identiteit van bron en Excel wordt opnieuw gecontroleerd. Ontbrekende
cache, minder beoordelingen of een verkeerde boekidentiteit laten het bestaande
classificatiebestand intact. De broncontroledatum blijft die van het ophalen;
`generatedAt` is uitsluitend de datum van verwerking. Een herclassificatie is
geen nieuwe live controle. Er worden geen volledige boeken opgehaald.

Beschikbaarheid bewust vernieuwen kan met
`python scripts/refresh_priority_availability.py`. Dat controleert alleen de ID's
uit `data/quality/availability-targets.json`, niet de hele collectie. Het doet
uitsluitend openbare leesverzoeken. Alleen expliciete exemplaarstatussen gelden
als aanwezig/afwezig; fouten en onbekende statussen worden niet als afwezig gezien.
Oude waarnemingen worden niet met een nieuwe controledatum gepresenteerd.

## Handmatige beoordeling

Vul `data/book-reviews.json.records[exactBoekId]` aan. Een beoordeling is een
sectie-overlay met dezelfde cellen als `data/book-profile.schema.json`. Bijvoorbeeld
een `reading.difficulty`-cel bevat `value`, `status: "reviewed"`, `confidence`,
`sourceUrl` of `sourcePath`, `checkedAt` en een concrete `evidence`-onderbouwing.
Dit is een werkwijze; er zijn nog geen fictieve docentbeoordelingen ingevuld.
Editiegebonden gegevens vereisen bovendien `editionVerified: true` op de review.
Voeg geen persoonsgegevens van leerlingen toe.

Gebruik deze rubric consequent, na inhoudelijke beoordeling; vul bij onvoldoende
bewijs `null` in. Getallen zijn ordinale indicaties, geen exacte metingen.

| Veld | Schaal en bewijs |
| --- | --- |
| difficulty | 1 zeer toegankelijk; 2 toegankelijk met enige zelfstandigheid; 3 gemiddeld complex; 4 complex; 5 zeer complex. Onderbouw met taal, structuur, perspectief en passages; geen automatische schoolniveauvertaling. |
| sentenceComplexity / vocabularyComplexity | 1 overwegend kort/direct of alledaags; 3 duidelijke afwisseling met toelichting; 5 veel complexe constructies of abstract/specialistisch vocabulaire. 2 en 4 zijn aantoonbare tussenvormen. Noteer beoordeelde passages. |
| chapterLength | Gemiddeld aantal pagina's in de gecontroleerde editie, met steekproefomvang en hoofdstukselectie. Geen schaalwaarde uit een cover. |
| perspectiveCount | Aantal onderscheidbare vertellers/perspectieven; bij onduidelijke structuur onbekend. |
| speed / eventComplexity | 1 rustig/lineair; 3 afwisselend of meerdere samenhangende lijnen; 5 zeer snel/veel onderling afhankelijke gebeurtenissen. Onderbouw de afzonderlijke assen. |
| clearStoryline / fastStart / shortChapters / shortSentences / accessibleVocabulary / briskPace | Alleen true/false bij expliciete betrouwbare review of inhoudelijke controle; ontbrekende vermelding is null. |
| lowMotivationSuitability | Expliciete gemotiveerde begeleidersbeoordeling, geen gevolgtrekking uit alleen weinig pagina's. |
| themes (0–5) | 0 aantoonbaar afwezig of zeer gering; 1 incidenteel; 2 beperkt; 3 regelmatig en betekenisvol; 4 sterk bepalend; 5 vrijwel voortdurend/zeer dominant. Een genrelabel bevestigt geen hoeveelheid. |
| realismFantasy | 1 volledig realistisch; 2 realistisch met kleine onzekerheden; 3 gemengd; 4 duidelijk fantastische wereld; 5 volledig fantastische uitgangspunten. Onbekend blijft null. |
| schoolLevels / schoolYears | Alleen gemotiveerde beoordeling voor de specifieke groepen; niet afleiden uit C/D, leeftijd of difficulty alleen. |
| ageMin / ageMax | Expliciet bronadvies. Dit is geen bewijs voor belevingsniveau. |
| experienceAgeMin / experienceAgeMax | Afzonderlijke beoordeling van thema's, emotionele belasting en herkenbaarheid; vermijd aannames op basis van alleen hoofdpersoonsleeftijd. |
| interests / storyTags | main = centraal volgens betrouwbare beschrijving/beoordeling; supporting = bijonderwerp; absent alleen na echte inhoudscontrole. Negaties, auteurspromotie en andere titels zijn geen positief bewijs. |
| sensitiveTopicsComplete | Pas true na voldoende volledige inhoudscontrole. Een lege lijst met onbekende volledigheid bewijst geen veiligheid. |

## Controle en steekproef

Laat de prioriteitenlijst leidend zijn. Bekijk regelmatig zowel veel getoonde
boeken als willekeurig gekozen laag scorende/ontbrekende boeken. Vergelijk bron,
identiteit, hoofd/bijclassificatie, leesclaims en de uiteindelijke uitleg. Een
technische regressietest bevestigt geen onderwijskundige geschiktheid.
Na elke echte wijziging: schema valideren, relevante tests uitvoeren en
`node scripts/quality_report.cjs` draaien. De baseline is vastgezet op a0ab0a7;
vervang die niet door de nieuwe uitkomsten.
