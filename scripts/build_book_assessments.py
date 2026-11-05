"""Conservative, reproducible classifications from previously retrieved reviews.

No numeric readability/intensity is inferred from a blurb. Original data is never
overwritten. --cache-dir allows the collection to be rebuilt after a source refresh.
"""
import argparse
import datetime
import json
import re
import subprocess
from pathlib import Path
from enrich_catalog import assess, terms, INTEREST_RULES, STORY_RULES, plot_text, normal
from sync_aura import author

ROOT = Path(__file__).resolve().parents[1]
VERSION = 'supported-profile-v2'
# Explicit space/alien cues found in the reviews; a broad library shelf alone
# remains insufficient. This does not turn fantasy creatures into science fiction.
INTEREST_RULES['sciencefiction'] += r'|aliens?|ruimteschepen|buitenaardse wezens'
STORY_RULES['sciencefiction'] = INTEREST_RULES['sciencefiction']
# An online friend request is not evidence of a friendship in the plot.
INTEREST_RULES['vriendschap'] = r'vriendschap(?!sverzoek)\w*|beste vriend\w*|boezemvriend\w*'
STORY_RULES['vriendschap'] = INTEREST_RULES['vriendschap']


def identity(title, who):
    return normal(re.sub(r'^(de|het|een)\s+', '', title.strip(), flags=re.I)) + '|' + author(who)


def assertion(value, source, evidence, status='supported', confidence='medium'):
    return {'value': value, 'sourceUrl': source['url'], 'checkedAt': source['checkedAt'],
            'status': status, 'confidence': confidence, 'evidence': evidence,
            'method': VERSION, 'scope': 'work-review-not-edition'}


def classify(source):
    raw_description = plot_text(source.get('description', ''))
    # Author biographies and discussion of other titles cannot support plot tags.
    sentences = re.split(r'(?<=[.!?])\s+', raw_description)
    description = ' '.join(sentence for sentence in sentences if not re.search(
        r'\b(?:schreef|schreven|publiceerde|publiceerden)\b.{0,70}\b(?:boeken|romans|detectives|verhalen)\b|\b(?:auteur|schrijver|schrijfster|fans van|eerder verscheen|vervolg op)\b', sentence, re.I))
    subjects = source.get('subjects', '')
    assessment = assess(description, subjects, source['url'])
    result = {'interests': {}, 'storyTags': {}, 'reading': {}, 'audience': {},
              'facts': {},
              'conflicts': source.get('conflicts', []),
              'source': {key: source[key] for key in ['url','checkedAt','matchedTitle','matchedAuthor']},
              'summaryExcerpt': description[:217].rsplit(' ', 1)[0] + '…' if len(description) > 220 else description}
    language = source.get('fields', {}).get('Taal')
    if not any(c.get('field')=='language' for c in source.get('conflicts',[])) and language in {'Nederlands':'nl','Engels':'en','Duits':'de','Frans':'fr'}:
        result['facts']['language'] = assertion({'Nederlands':'nl','Engels':'en','Duits':'de','Frans':'fr'}[language], source, 'Taal: '+language, status='fact', confidence='high')
    first = source.get('fields', {}).get('Eerste druk','')
    if re.fullmatch(r'\d{4}',first) and 1450 <= int(first) <= datetime.datetime.now().year:
        result['facts']['firstPublicationYear'] = assertion(int(first),source,'Eerste druk: '+first,status='fact',confidence='high')
    for section, rules in [('interests', INTEREST_RULES), ('storyTags', STORY_RULES)]:
        subject_labels = {t['value'] for t in terms(subjects, rules, source['url'])}
        for item in assessment[section]:
            label = item['value']
            expression = r'(?<!\w)(?:' + rules[label] + r')(?!\w)'
            occurrences = list(re.finditer(expression, description, re.I))
            main = label in subject_labels or (len(occurrences) >= 2 and occurrences[0].start() < 180)
            # A broad fantasy/SF shelf label must still be corroborated by plot.
            role = 'main' if main else 'supporting'
            cell = assertion(role, source, item['evidence'], status='supported' if main else 'provisional')
            cell['rationale'] = 'Expliciet catalogusthema, of herhaald en vroeg in de bronbeschrijving.' if main else 'Inhoudelijke vermelding; centrale rol niet vastgesteld.'
            result[section][label] = cell
    clues = {
        'shortSentences': r'\bkorte zinnen\b',
        'accessibleVocabulary': r'\b(?:gemakkelijke|eenvoudige) woorden\b|\beenvoudig(?: en effectief)? taalgebruik\b',
        'shortChapters': r'\bkorte hoofdstukken\b',
        'clearStoryline': r'\b(?:heldere|duidelijke) verhaallijn\b',
        'fastStart': r'\b(?:het verhaal begint meteen spannend|vanaf de eerste pagina spannend)\b',
        'briskPace': r'\bhoog (?:lees)?tempo\b|\bvaart in het verhaal\b',
    }
    for field, pattern in clues.items():
        match = re.search(pattern, description, re.I)
        if match and not re.search(r'\b(geen|niet|zonder)\b[^.!?;]{0,25}$', description[max(0,match.start()-35):match.start()], re.I):
            quote = description[max(0,match.start()-40):match.end()+70]
            result['reading'][field] = assertion(True, source, quote)
    ages = list(re.finditer(r'\bVanaf\s+(?:ca\.?\s*)?(\d{1,2})\s*jaar\b',description,re.I))
    values = {int(m.group(1)) for m in ages if 6 <= int(m.group(1)) <= 21}
    if len(values) == 1:
        result['audience']['ageMin'] = assertion(next(iter(values)), source, ages[0].group(), status='supported')
    elif len(values) > 1:
        result['conflicts'].append({'field': 'ageMin', 'values': sorted(values)})
    return result


def build(cache_dir):
    source = json.loads((ROOT/'data/library-catalog.json').read_text())
    if not cache_dir.is_dir() or not any(cache_dir.glob('*.json')):
        raise ValueError('Broncache ontbreekt; bestaande beoordelingen blijven ongewijzigd. Haal brongegevens eerst bewust opnieuw op.')
    rows = {}
    matched = {}
    missing = []
    for book in source['records']:
        path = cache_dir/(book['id']+'.json')
        cached = json.loads(path.read_text()) if path.exists() else {}
        evidence = cached.get('evidence')
        if not evidence:
            missing.append(book['id']);continue
        if identity(book['title'],book['author']) != identity(evidence['matchedTitle'],evidence['matchedAuthor']):
            raise ValueError('Bronidentiteit past niet bij Excel-ID: '+book['id'])
        row = classify(evidence)
        rows[book['id']] = row
        matched.setdefault(identity(evidence['matchedTitle'],evidence['matchedAuthor']),[]).append(book['id'])
    seed = json.loads(subprocess.check_output(['node','-e',"global.window=global;require('./data/books.js');process.stdout.write(JSON.stringify(BOOKS))"],cwd=ROOT))
    legacy = {}
    for book in seed:
        candidates = matched.get(identity(book['title'],book['author']),[])
        if len(candidates) == 1:
            legacy[book['id']] = candidates[0]
    return {'schemaVersion':2, 'method':VERSION,
            'sourceSha256':source['sourceSha256'],
            'generatedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),
            'note':'Verwerking van gedateerde bronreviews; geen nieuwe live broncontrole of editiebevestiging.',
            'recordCount':len(rows),'missingCachedEvidence':missing,'legacyLinks':legacy,'records':rows}


if __name__ == '__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--cache-dir',type=Path,default=Path('/workspace/boekenmatch-enrichment-cache'))
    args=parser.parse_args();result=build(args.cache_dir)
    target=ROOT/'data/book-assessments.json';temporary=target.with_suffix('.tmp')
    if target.exists():
        previous=json.loads(target.read_text())
        if len(result['records']) < len(previous['records']):
            raise ValueError('Onvolledige broncache: aantal beoordelingen zou dalen; bestaand bestand blijft behouden.')
    temporary.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n');temporary.replace(target)
    print(f"{len(result['records'])} source reviews; {len(result['legacyLinks'])} unambiguous legacy links; {len(result['missingCachedEvidence'])} unknowns")
