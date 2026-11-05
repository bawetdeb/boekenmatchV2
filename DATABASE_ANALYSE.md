# Oorspronkelijke database

Referentiecommit: `a0ab0a7`. Opnieuw gemeten met `node scripts/baseline_audit.cjs`; dit leest de oorspronkelijke engine uit Git, niet uit eerdere rapporten.

| Eigenschap | Oorspronkelijke records |
| --- | --- |
| Catalogusrecords | 1550 |
| Excelregels | 1529 |
| Oorspronkelijk aanbevelbaar | 1128 |
| levels | 45 (2.9%) |
| schoolYear | 45 (2.9%) |
| readingDifficulty | 45 (2.9%) |
| readingSpeed | 45 (2.9%) |
| chapterLength | 45 (2.9%) |
| pages | 45 (2.9%) |
| ageMin | 45 (2.9%) |
| ageMax | 45 (2.9%) |
| summary | 1133 (73.1%) |
| language | 175 (11.3%) |
| isbn | 24 (1.5%) |

De 45 numeriek rijk gevulde records zijn gekoppeld aan illustratieve testmetadata, geen brongecontroleerde leesprofielen. Hun modus rekende percentages met niveaus, pagina’s en themawaarden; de andere modus gebruikte een anders opgebouwde, afgetopte sorteerscore. Die schalen waren niet vergelijkbaar. Ook onbekende genres konden via defaults nul worden, terwijl andere ontbrekende kenmerken geen invloed hadden.

De leerling beantwoordde acht stappen: niveau, jaar, motivatie, leesvaardigheid, moeilijkheid, interesses, verhaalvoorkeuren en intensiteit. Tempo, lengte, realisme en uitsluitingen waren neutraal en niet bereikbaar in de quiz. De meeste bronboeken hadden geen numerieke leesbaarheid of intensiteiten. Daarom konden veel antwoorden bij die boeken nauwelijks bijdragen. De rijk gevulde testrecords kregen wel allerlei voordelen en straffen.

De oude diversificatie gebruikte maximaal 1,5 punten seedruis en een top-20-venster. Bij gelijksoortige profielen en ontbrekende metadata kwamen vaste titels terug. De frequenties van twintig profielen staan in `data/quality/baseline.json`; ze zijn synthetische blootstelling, geen leerlingstatistiek. 48 oude resultaatposities kwamen uit de legacy-modus.

Onbekend was dus niet hetzelfde als niet passend, en redactionele invulling was niet hetzelfde als bewezen kennis. De nieuwe adapter bewaart de oude waarden, maar gebruikt ze niet als feiten voor de ranking.
