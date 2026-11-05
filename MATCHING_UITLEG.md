# Matchberekening

Alle records gebruiken één schema en één engine, zonder legacy-bonus of aparte beperkte-metadata-schaal. `MATCH_WEIGHTS` bevat de basisgewichten: niveau/leesvaardigheid/leerjaar samen 0,25; interesses 0,25; verhaalvoorkeuren 0,25; leesstijl 0,10; lengte 0,05; sfeer/intensiteit 0,10. Motivatie voegt bij weinig motivatie 0,06 toe voor concrete toegankelijkheidskenmerken; een expliciete wens voor moeilijkheid 4–5 schakelt die voorkeur niet tegen de leerling in. Realisme is een extra actieve voorkeur van 0,05. Alleen gevraagde criteria staan in de noemer.

Per criterium is de fit onbekend (null), of berekend uit bruikbare brongegevens. Hoofdinteresse heeft gewicht 2, andere interesses 1. Een hoofdonderwerp geeft een sterke positieve aanwijzing, een bijvermelding een zwakkere; een bekende afwezigheid kan negatief meetellen. Een onbekend onderwerp geeft geen negatieve of positieve bijdrage.

De interne rangschikking is `50 + 100 × som(gewicht × (fit − 0,5)) / som(gevraagde gewichten)`, met begrensde lokale feedback. De 50 is een neutraal sorteernulpunt, geen verzonnen boekkenmerk of kans. Ontbrekende criteria blijven null en dragen precies nul bij. Extra onbekende velden of een extra bekende neutrale fit wijzigen de score niet. Meer metadata op zichzelf is geen voordeel of nadeel; alleen inhoudelijke aanwijzingen tellen. Vertrouwen wordt niet nogmaals als scorebonus gebruikt.

Een bijvermelding wordt vertaald naar een kleine positieve afwijking van het nulpunt, niet naar een negatieve match. Kwalitatieve aanwezigheid kan een zwakke aanwijzing voor een gewenste sfeer geven, maar bevestigt geen hoeveelheid: 4 en 5 worden daarbij niet als bewezen verschillende boekintensiteiten behandeld. Een bekend ongewenst element kan de voorkeur verlagen. Nul betekent alleen aantoonbare afwezigheid bij een beoordeelde schaalwaarde.

Positieve inhoud is verplicht: minstens één brononderbouwd hoofdonderwerp of twee verschillende bijvermeldingen die passen bij het profiel, plus voldoende bronbeschrijving of inhoudelijke handmatige beoordeling. Synoniemen worden niet als twee onafhankelijke bewijzen geteld. Zonder duidelijke voorkeuren wordt geen gepersonaliseerde top vijf verzonnen.

## Harde voorwaarden

Een bekend ongeschikt schoolniveau of een bekend te hoog leeftijdsadvies wordt uitgesloten. Onbekende niveaus maken een tip voorlopig; met de optionele eis van beoordeeld schoolniveau worden ze uitgesloten. Onderbouwde taaltoegankelijkheid kan ook verplicht worden gesteld. Een expliciet taalfilter vereist een bekende passende taal. Uitsluitingen vereisen een complete inhoudsclassificatie: onbekend is geen bewijs van veiligheid. Een recente bekende onbeschikbaarheid sluit uit; de optionele beschikbaarheidseis accepteert alleen bevestigde aanwezigheid van maximaal zeven dagen oud. Oudere waarnemingen blijven zichtbaar als geschiedenis.

## Betrouwbaarheid en uitleg

Inhoudelijke sorteerscore en gegevenszekerheid zijn apart. De indicator vermeldt de dekking van daadwerkelijk gevraagde criteria, geen wetenschappelijke kans. Een percentage verschijnt alleen bij ten minste 85% dekking, een onderbouwd schoolniveau, onderbouwde leesbaarheid en meerdere inhoudelijke aanwijzingen. In de huidige onvolledige database leidt dat doorgaans tot geen percentage. Bronpassages en voorlopige typeringen blijven zichtbaar. Een zin over eenvoudige taal, hoofdstukken of tempo mag alleen verschijnen als die eigenschap werkelijk is onderbouwd. Leeftijd, leesniveau en beleving zijn afzonderlijke velden.

## Variatie

De beste inhoudelijke match blijft eerste. Voor de overige posities kunnen auteur- en onderwerpvariatie een alternatief kiezen binnen vijf sorteerscorepunten van de beste overgebleven kandidaat. Er is geen willekeurige ruis, seedbonus of populariteitsbonus. Dezelfde invoer en data geven dezelfde uitkomst. Dezelfde werkidentiteit verschijnt niet dubbel, ook niet met een tweede catalogus-ID. Vijf andere gebruikt eerst ongeziene werken, daarna bekende en pas indien noodzakelijk afgewezen werken; de harde voorwaarden blijven gelden.
