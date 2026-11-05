const fs = require('node:fs'), path = require('node:path');
const {runtime,root} = require('./runtime.cjs');
(async () => {
  const c=runtime({baseline:true}), books=await c.bookRepository.getBooks({includeUnreviewed:true});
  const profiles=JSON.parse(fs.readFileSync(path.join(root,'data/quality/learner-profiles.json')));
  const fields=['levels','schoolYear','readingDifficulty','readingSpeed','chapterLength','pages','ageMin','ageMax','summary','language','isbn'];
  const coverage=Object.fromEntries(fields.map(k=>[k,books.filter(b=>Array.isArray(b[k])?b[k].length:b[k]!==null&&b[k]!==undefined&&b[k]!=='').length]));
  const results=profiles.map(({id,name,profile})=>({id,name,books:c.matchingEngine.recommend(books,profile,5,{seed:0}).map(b=>({id:b.id,title:b.title,author:b.author,score:b.matchScore,mode:b.matchMode||'legacy',reasons:b.matchReasons}))}));
  const frequency={};for(const r of results)for(const b of r.books)frequency[b.id]=(frequency[b.id]||0)+1;
  const output={baselineCommit:'a0ab0a7',bookCount:books.length,ids:books.map(b=>b.id),excelRows:books.flatMap(b=>b.excelSources||[]).length,coverage,
    modeCounts:{evidence:books.filter(b=>b.matchMode==='evidence').length,legacy:books.filter(b=>b.matchMode!=='evidence').length},
    eligible:books.filter(b=>['basis','kader','gt'].some(level=>c.matchingEngine.eligible(b,{level,interests:Object.values(c.quizConfig.groups).flat(),storyPreferences:c.quizConfig.questions.find(q=>q.key==='storyPreferences').options.map(([k])=>k),avoidTopics:[]}))).length,
    results,frequency};
  fs.writeFileSync(path.join(root,'data/quality/baseline.json'),JSON.stringify(output,null,2)+'\n');
  console.log(JSON.stringify({bookCount:books.length,coverage,modeCounts:output.modeCounts,eligible:output.eligible}));
})().catch(e=>{console.error(e);process.exitCode=1;});
