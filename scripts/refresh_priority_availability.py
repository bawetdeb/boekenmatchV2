"""Read-only availability observations for explicitly listed priority books.

No borrower names, logins, loans or reservations. Unknown status is not false.
Run after regenerating data/quality/availability-targets.json.
"""
import concurrent.futures
import datetime
import json
from pathlib import Path
from urllib.parse import urlencode
from sync_aura import lookup, BASE

ROOT=Path(__file__).resolve().parents[1]


def availability(copies):
    statuses=[c.get('status','').strip().lower() for c in copies]
    if 'aanwezig' in statuses:return True
    if statuses and all(s.startswith(('uitgeleend','niet aanwezig','vermist','afgeschreven','gereserveerd')) for s in statuses):return False
    return None


def observe(book):
    checked=datetime.datetime.now(datetime.timezone.utc).isoformat()
    source=BASE+'auraiczoekenx.aspx?'+urlencode({'field':'title','zoekterm':book['title']})
    result={'id':book['id'],'title':book['title'],'author':book['author'],'value':None,
            'checkedAt':checked,'sourceUrl':source,'status':'unknown','confidence':'unknown','scope':'matched-work-copies-not-excel-edition'}
    try:
        record=lookup(book)
        if record:
            result['value']=availability(record['copies'])
            result['evidence']='; '.join(c['status'] for c in record['copies'])
            result['status']='fact' if result['value'] is not None else 'unknown'
            result['confidence']='high' if result['value'] is not None else 'unknown'
            result['auraUrl']=record.get('auraUrl') or None
            result['auraId']=record['auraId'] if result['auraUrl'] else None
        else:result['evidence']='Geen voldoende zeker overeenkomend catalogusrecord; geen uitspraak over bezit of beschikbaarheid.'
    except Exception as error:result['error']=str(error)[:200]
    return result


if __name__=='__main__':
    books=json.loads((ROOT/'data/quality/availability-targets.json').read_text())
    source=json.loads((ROOT/'data/library-catalog.json').read_text())
    previous=json.loads((ROOT/'data/availability-observations.json').read_text())
    rows={}
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        for index,result in enumerate(pool.map(observe,books),1):
            old=previous.get('records',{}).get(result['id'])
            if result.get('error') and old and old['value'] is not None:
                result={**old,'refreshError':result['error'],'refreshAttemptAt':result['checkedAt']}
            rows[result['id']]=result
            if index%10==0:print(f'Availability {index}/{len(books)}',flush=True)
    payload={'schemaVersion':2,'sourceSha256':source['sourceSha256'],'records':rows,
             'scope':'Een beperkte prioriteitsselectie, geen volledige live schoolcatalogus.'}
    target=ROOT/'data/availability-observations.json';temporary=target.with_suffix('.tmp')
    temporary.write_text(json.dumps(payload,ensure_ascii=False,indent=2)+'\n');temporary.replace(target)
    print('Observed',len(rows),'records;',sum(r['value'] is True for r in rows.values()),'present;',sum(r['value'] is None for r in rows.values()),'unknown',flush=True)
