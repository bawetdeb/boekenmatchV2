const test=require('node:test'),assert=require('node:assert/strict');
const {runtime}=require('../scripts/runtime.cjs');
const c=runtime(),e=c.matchingEngine;
const source={status:'reviewed',confidence:'high',sourceUrl:'https://example.org/review',checkedAt:'2026-11-05',evidence:'Synthetic test assessment, not production book data'};
const cell=v=>({...c.bookProfile.unknown(),...source,value:v});
function book(id='one',role='main'){
 const b=c.bookProfile.normalize({id,title:'Test '+id,author:'Auteur '+id},null,'2026-11-05T12:00:00Z');
 b.bookProfile.bibliographic.summary=cell('Een uitsluitend synthetische samenvatting voor de test van herleidbare aanbevelingen en veilige onbekende waarden.');
 b.bookProfile.content.interests.voetbal=cell(role);return b;
}
const p={level:'basis',schoolYear:1,readingAbility:1,readingMotivation:3,interests:['voetbal'],primaryInterest:'voetbal',storyPreferences:[],themes:{},avoidTopics:[]};
test('legacy illustrative numerical values never become trusted facts',()=>{
 const b=c.bookProfile.normalize({...c.BOOKS[0],readingDifficulty:1,pages:80});
 assert.equal(b.bookProfile.reading.difficulty.value,null);assert.equal(b.bookProfile.bibliographic.pages.value,null);
 assert.equal(e.recommend([b],p).length,0);
});
test('unknown values are null, not zero; verified false and zero are retained',()=>{
 assert.equal(c.bookProfile.cell(null).value,null);assert.equal(c.bookProfile.cell(false,source).value,false);assert.equal(c.bookProfile.cell(0,source).value,0);
 const b=book();assert.equal(e.evaluate(b,p).matchPercentage,null);assert.equal(e.suitability(b,p).school,'unknown');
 assert.ok(!e.reasons(b,p).some(r=>/eenvoudig|Niveau|korte/.test(r)));
});
test('main content qualifies, incidental single mentions and unrelated books do not',()=>{
 assert.ok(e.eligible(book(),p));assert.ok(!e.eligible(book('side','supporting'),p));
 assert.ok(!e.eligible(book(),{...p,interests:['games']}));
});
test('supporting evidence is positive but weaker than main evidence',()=>{
 assert.ok(e.scoreBook(book(),p)>e.scoreBook(book('side','supporting'),p));
 assert.ok(e.scoreBook(book('side','supporting'),p)>50);
});
test('two genuinely distinct supporting cues qualify; duplicate semantics do not',()=>{
 const b=book('side','supporting');b.bookProfile.content.storyTags.romantiek=cell('supporting');
 assert.ok(e.eligible(b,{...p,storyPreferences:['romantiek']}));
 b.bookProfile.content.interests={verliefdheid:cell('supporting')};
 assert.ok(!e.eligible(b,{...p,interests:['verliefdheid'],storyPreferences:['romantiek']}));
});
test('primary interest doubles the requested weight',()=>{
 const b=book(),a={...p,interests:['voetbal','games']};
 assert.ok(e.scoreBook(b,{...a,primaryInterest:'voetbal'})>e.scoreBook(b,{...a,primaryInterest:'games'}));
});
test('unknown metadata and observed neutral fit make the same score contribution',()=>{
 const b=book(),a=structuredClone(b);a.bookProfile.reading.difficulty=cell(3);
 const q={...p,readingAbility:null,readingDifficulty:1}; // distance 2 of 4 => neutral .5
 assert.equal(e.scoreBook(b,q),e.scoreBook(a,q));
 assert.ok(e.evaluate(a,q).dataConfidence.coverage>e.evaluate(b,q).dataConfidence.coverage);
});
test('source main/school/reading metadata uses one formula and exposes the audit',()=>{
 const b=book(),r=e.evaluate(b,p);
 assert.equal(r.matchScore,Math.round((50+100*r.contribution/r.requestedWeight)*100)/100);
 assert.ok(r.criteria.some(x=>x.key==='schoolLevel'&&x.fit===null));
 assert.ok(r.positiveEvidence.every(x=>x.cell.sourceUrl&&x.cell.evidence));
});
test('wrong or strictly unknown school levels and unknown reading suitability are excluded',()=>{
 const b=book();assert.equal(e.recommend([b],{...p,requireSchoolLevel:true}).length,0);
 assert.equal(e.recommend([b],{...p,requireReadingSuitability:true}).length,0);
 b.bookProfile.audience.schoolLevels=cell(['gt']);assert.ok(!e.eligible(b,p));
 b.bookProfile.audience.schoolLevels=cell(['basis']);b.bookProfile.reading.difficulty=cell(2);
 assert.ok(e.eligible(b,{...p,requireSchoolLevel:true,requireReadingSuitability:true}));
});
test('source age is distinct from experience age; known excessive age is filtered',()=>{
 const b=book();b.bookProfile.audience.ageMin=cell(16);
 assert.ok(!e.eligible(b,{...p,ageMax:13}));assert.equal(e.suitability(b,{...p,ageMin:16}).experience,'unknown');
});
test('availability must be recent, explicit and dated; unknown is never absent or present',()=>{
 const b=book();assert.ok(e.eligible(b,p));assert.ok(!e.eligible(b,{...p,requireAvailable:true}));
 b.bookProfile.bibliographic.availability=cell(false);assert.ok(!e.eligible(b,p));
 b.bookProfile.bibliographic.availability.checkedAt='2026-10-01';assert.ok(e.eligible(b,p));
 b.bookProfile.bibliographic.availability=cell(true);assert.ok(e.eligible(b,{...p,requireAvailable:true}));
});
test('language, Aura and safety filters require evidence and keep unknowns unknown',()=>{
 const b=book();assert.ok(!e.eligible(b,{...p,language:'nl'}));assert.ok(!e.eligible(b,p,{requireAura:true}));
 assert.ok(!e.eligible(b,{...p,avoidTopics:['geweld']}));
 b.bookProfile.content.sensitiveTopics=cell([]);b.bookProfile.content.sensitiveTopicsComplete=cell(true);
 assert.ok(e.eligible(b,{...p,avoidTopics:['geweld']}));
 b.bookProfile.content.sensitiveTopics=cell(['geweld']);assert.ok(!e.eligible(b,{...p,avoidTopics:['geweld']}));
});
test('motivation prefers explicit accessibility; challenge preference overrides this bonus',()=>{
 const b=book();b.bookProfile.reading.shortSentences=cell(true);
 assert.ok(e.evaluate(b,{...p,readingMotivation:1}).criteria.some(x=>x.key==='motivation:shortSentences'&&x.fit===1));
 assert.ok(!e.evaluate(b,{...p,readingMotivation:1,readingDifficulty:5}).criteria.some(x=>x.key.startsWith('motivation:')));
});
test('deterministic top5, unique works, first strongest, other rounds avoid previous works',()=>{
 const books=Array.from({length:12},(_,i)=>book('b'+i));const first=e.recommend(books,p);
 assert.equal(first.length,5);assert.deepEqual(first.map(x=>x.id),e.recommend(books,p,5,{seed:999}).map(x=>x.id));
 assert.equal(first[0].id,[...books].sort((a,b)=>a.id.localeCompare(b.id))[0].id);
 const other=e.recommend(books,p,5,{exclude:first.map(x=>x.id)});assert.ok(other.every(x=>!first.some(a=>a.id===x.id)));
 const duplicate=structuredClone(books[0]);duplicate.id='alias';assert.equal(e.recommend([books[0],duplicate],p).length,1);
});
test('feedback stays bounded and alters related source-supported scores',()=>{
 const b=book();e.books=[b];assert.ok(e.scoreBook(b,p,{one:1})>e.scoreBook(b,p,{one:-1}));assert.ok(Math.abs(e.evaluate(b,p,{one:1}).feedbackAdjustment)<=8);
});
test('no preferences gives no fabricated personalized list',()=>assert.equal(e.recommend([book()],{...p,interests:[]}).length,0));
test('review overlays need provenance and verified editions; ISBN checksum enforced',()=>{
 const b=book();assert.throws(()=>c.bookProfile.applyReview(b,{bibliographic:{pages:cell(123)}}),/Editie/);
 assert.throws(()=>c.bookProfile.applyReview(b,{editionVerified:true,bibliographic:{isbn:cell('1234567890')}}),/checksum/);
 assert.throws(()=>c.bookProfile.applyReview(b,{reading:{difficulty:{value:2}}}),/Bron/);
 assert.equal(c.bookProfile.applyReview(b,{editionVerified:true,bibliographic:{isbn:cell('9780140328721')}}).bookProfile.bibliographic.isbn.value,'9780140328721');
});
test('source-backed quantitative mood, school year, reading ability and soft length affect fit',()=>{
 const b=book();b.bookProfile.content.themes.horror=cell(5);b.bookProfile.audience.schoolYears=cell([4]);b.bookProfile.reading.difficulty=cell(5);b.bookProfile.bibliographic.pages=cell(500);
 assert.ok(e.scoreBook(b,{...p,themes:{horror:5}})>e.scoreBook(b,{...p,themes:{horror:0}}));
 assert.ok(e.scoreBook(b,{...p,schoolYear:4})>e.scoreBook(b,{...p,schoolYear:1}));
 assert.ok(e.scoreBook(b,{...p,readingAbility:3})>e.scoreBook(b,{...p,readingAbility:1}));
 assert.ok(e.scoreBook(b,{...p,maxPages:600})>e.scoreBook(b,{...p,maxPages:150}));
 assert.ok(e.eligible(b,{...p,maxPages:150}));
});
test('local documented reviews qualify as evidence and diversity never jumps beyond five scorepoints',()=>{
 const b=book();b.bookProfile.content.interests.voetbal={...cell('main'),sourceUrl:null,sourcePath:'reviews/test.md'};
 assert.ok(e.eligible(b,p));
 const candidates=[book('first'),book('same'),book('near'),book('far')];
 candidates[1].author=candidates[0].author;
 for(const [i,score]of [100,99,96,80].entries())candidates[i].matchScore=score;
 const result=c.diversification.select(candidates,3);
 assert.equal(result[0].id,'first');assert.equal(result[1].id,'near');assert.equal(result[2].id,'same');
});
