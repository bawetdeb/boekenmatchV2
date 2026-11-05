const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {runtime}=require('../scripts/runtime.cjs');
test('all twenty actual learner profiles preserve source-backed, deterministic, duplicate-free results',async()=>{
 const c=runtime(),books=await c.bookRepository.getBooks({includeUnreviewed:true});
 const profiles=JSON.parse(fs.readFileSync('data/quality/learner-profiles.json'));
 assert.equal(profiles.length,20);
 for(const {name,profile} of profiles){
  const a=c.matchingEngine.recommend(books,profile),b=c.matchingEngine.recommend(books,profile,5,{seed:42});
  assert.deepEqual(a.map(x=>x.id),b.map(x=>x.id),name);assert.equal(new Set(a.map(x=>x.bookProfile.workKey)).size,a.length,name);
  for(const x of a){assert.ok(c.matchingEngine.eligible(x,profile),name);assert.equal(x.matchPercentage,null);assert.ok(x.positiveEvidence.length>0);assert.ok(x.matchReasons.length>0);}
 }
});
test('all original records and 1529 Excel source rows survive normalization; model validates',async()=>{
 const c=runtime(),books=await c.bookRepository.getBooks({includeUnreviewed:true}),baseline=JSON.parse(fs.readFileSync('data/quality/baseline.json'));
 const ids=new Set(books.map(x=>x.id));assert.ok(baseline.ids.every(id=>ids.has(id)));
 assert.equal(books.flatMap(x=>x.excelSources||[]).length,1529);
 for(const b of books)assert.equal(c.bookProfile.validate(b.bookProfile).length,0,b.id);
});
