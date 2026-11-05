"""Validate all runtime book profiles against the independently interpreted schema."""
import json
from pathlib import Path
import subprocess
from jsonschema import Draft202012Validator
ROOT = Path(__file__).resolve().parents[1]

def validate():
    schema=json.loads((ROOT/'data/book-profile.schema.json').read_text())
    Draft202012Validator.check_schema(schema)
    script="const {runtime}=require('./scripts/runtime.cjs');(async()=>{const c=runtime();process.stdout.write(JSON.stringify((await c.bookRepository.getBooks({includeUnreviewed:true})).map(b=>b.bookProfile)))})();"
    profiles=json.loads(subprocess.check_output(['node','-e',script],cwd=ROOT))
    validator=Draft202012Validator(schema)
    errors=[f"{p['id']}: {list(e.path)} {e.message}" for p in profiles for e in validator.iter_errors(p)]
    if errors:
        raise ValueError('\n'.join(errors[:20]))
    print(f'PASS: {len(profiles)} book profiles validate against JSON Schema 2020-12')

if __name__=='__main__':
    validate()
