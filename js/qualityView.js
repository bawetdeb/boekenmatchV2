(async()=>{
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 try{
  const response=await fetch('data/quality/current.json');if(!response.ok)throw new Error('Rapport niet bereikbaar');const q=await response.json();
  document.getElementById('quality-status').textContent='Gegenereerd op '+q.referenceDate+' · momentopname';
  document.getElementById('quality-summary').innerHTML=`<dl><dt>Catalogusrecords</dt><dd>${q.recordCount}</dd><dt>Unieke werken volgens bronidentiteit</dt><dd>${q.uniqueWorkCount}</dd><dt>Inhoudelijke tips mogelijk</dt><dd>${q.recommendable} records / ${q.recommendableUniqueWorks} werken</dd><dt>Schoolniveau én leesniveau bevestigd</dt><dd>${q.validatedSchoolAndReading}</dd><dt>Zonder bevestigde ISBN</dt><dd>${q.missingISBN}</dd><dt>Zonder bevestigde paginatallen</dt><dd>${q.missingPages}</dd><dt>Zonder omslag</dt><dd>${q.missingCovers}</dd></dl>`;
  document.getElementById('quality-coverage').innerHTML=Object.entries(q.coverage).map(([k,v])=>`<tr><td>${esc(k)}</td><td>${v} / ${q.recordCount}</td></tr>`).join('');
  let limit=20;const render=()=>{const term=document.getElementById('quality-search').value.toLocaleLowerCase('nl');const rows=q.reviewQueue.filter(b=>(b.title+' '+b.author).toLocaleLowerCase('nl').includes(term));document.getElementById('quality-count').textContent=`${rows.length} boeken · ${Math.min(limit,rows.length)} getoond`;document.getElementById('quality-queue').innerHTML=rows.slice(0,limit).map(b=>`<article class="catalog-record"><h3>${esc(b.title)}</h3><p>${esc(b.author)} · prioriteit ${esc(b.priority)}</p><p>${esc((b.issues||b.reasons||[]).join(' · '))}</p></article>`).join('');document.getElementById('quality-more').hidden=limit>=rows.length;};
  document.getElementById('quality-search').oninput=()=>{limit=20;render();};document.getElementById('quality-more').onclick=()=>{limit+=20;render();};render();
 }catch(error){document.getElementById('quality-status').textContent='Kwaliteitsrapport kon niet worden geladen: '+error.message;}
})();
