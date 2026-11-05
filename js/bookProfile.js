// One provenance-aware schema for catalog records, source assessments and legacy
// test metadata. A legacy number is not a verified reading characteristic.
window.bookProfile = {
  unknown() { return {value:null,status:'unknown',confidence:'unknown',sourceUrl:null,sourcePath:null,checkedAt:null,evidence:null}; },
  usable(cell) { return cell?.value != null && ['fact','supported','reviewed'].includes(cell.status); },
  validIsbn(value){
    const s=String(value).replace(/[-\s]/g,'').toUpperCase();
    if(/^\d{13}$/.test(s))return [...s].reduce((sum,n,i)=>sum+Number(n)*(i%2?3:1),0)%10===0;
    if(/^\d{9}[\dX]$/.test(s))return [...s].reduce((sum,n,i)=>sum+(n==='X'?10:Number(n))*(10-i),0)%11===0;
    return false;
  },
  cell(value, source = {}) {
    if (value === undefined || value === null || value === '' || (Array.isArray(value) && !value.length)) return this.unknown();
    return {...this.unknown(),...source,value};
  },
  normalize(book, additions = null, referenceDate = new Date().toISOString()) {
    if (book.bookProfile) return book;
    const u=()=>this.unknown(), cell=(v,s)=>this.cell(v,s);
    const legacy = {status:'provisional',confidence:'low',sourcePath:'data/books.js',evidence:'Illustratieve testmetadata; niet inhoudelijk geverifieerd.'};
    const origin = book.excelSources?.[0]?.source;
    const identitySource = origin ? {status:'fact',confidence:'high',sourcePath:`${origin.file}#${origin.sheet}:${origin.row}`} :
      {status:'fact',confidence:'high',sourcePath:'data/aura-catalog.js',checkedAt:book.catalogCheckedAt||null};
    const facts=book.enrichment?.facts||{};
    const external=(field)=>facts[field] ? cell(facts[field].value,{...facts[field],status:'fact'}) : u();
    const a=additions||{};
    const summary=external('summary');
    if (!summary.value && a.summaryExcerpt) Object.assign(summary,cell(a.summaryExcerpt,{...a.source,status:'fact',confidence:'high',sourceUrl:a.source.url}));
    const bibliographic={title:cell(book.title,identitySource),author:cell(book.author,identitySource),
      isbn:u(),publisher:u(),publicationYear:u(),firstPublicationYear:a.facts?.firstPublicationYear||u(),pages:u(),
      language:a.facts?.language||external('language'),genre:u(),subgenres:u(),summary,
      teaser:book.teaser ? cell(book.teaser,legacy) : {...summary},cover:u(),availability:u(),auraId:u(),auraUrl:u(),location:u()};
    if (book.catalogSource==='aura') {
      const source={status:'fact',confidence:'high',sourcePath:'data/aura-catalog.js',sourceUrl:book.auraUrl||'https://bogerman.auralibrary.nl/auraicx.aspx',checkedAt:book.catalogCheckedAt||null,scope:'historical-catalog-record'};
      bibliographic.availability=cell(typeof book.available==='boolean'?book.available:null,source);
      if(bibliographic.language.value===null&&book.language)bibliographic.language=cell(book.language,source);
      bibliographic.auraId=cell(book.auraId,source);bibliographic.auraUrl=cell(book.auraUrl,source);bibliographic.location=cell(book.location,source);
    }
    if(book.catalogCover) bibliographic.cover=cell(book.catalogCover.url,{...book.catalogCover,status:'fact',sourceUrl:book.catalogCover.sourceUrl,scope:'work-cover-not-excel-edition'});
    const audience=Object.fromEntries(['schoolLevels','schoolYears','ageMin','ageMax','experienceAgeMin','experienceAgeMax'].map(k=>[k,u()]));
    Object.assign(audience,a.audience||{});
    const reading=Object.fromEntries(['difficulty','chapterLength','sentenceComplexity','vocabularyComplexity','perspectiveCount','speed','eventComplexity','shortSentences','accessibleVocabulary','shortChapters','clearStoryline','fastStart','briskPace','lowMotivationSuitability'].map(k=>[k,u()]));
    Object.assign(reading,a.reading||{});
    const interests=structuredClone(a.interests||{}), storyTags=structuredClone(a.storyTags||{});
    // Published source-backed weak mentions remain provisional. Never promote
    // unverified legacy interests or intensity numbers to factual content.
    if (!additions && book.enrichment?.assessments) {
      for (const [section,destination] of [['interests',interests],['storyTags',storyTags]])
        for(const item of book.enrichment.assessments[section]||[]) destination[item.value]=cell('supporting',{...item,status:'provisional'});
    }
    const themeKeys=['spanning','humor','romantiek','mysterie','horror','fantasy','actie','oorlog','vriendschap','sport','emotioneel','psychologie','sciencefiction','school','technologie','misdaad','waargebeurd','donker','feelgood'];
    const themes=Object.fromEntries(themeKeys.map(k=>[k,u()]));
    const content={interests,storyTags,themes,realismFantasy:u(),sensitiveTopics:u(),sensitiveTopicsComplete:cell(false,{status:'fact',confidence:'high',sourcePath:'data/book-assessments.json',evidence:'Geen volledige inhoudsclassificatie beschikbaar.'})};
    const source=a.source || {};
    const canonical=(s)=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
    const workKey=canonical(source.matchedTitle||book.title)+'|'+canonical((source.matchedAuthor||book.author).split(';')[0]).split(/\s+/).sort().join(' ');
    const genreTags=Object.entries(storyTags).filter(([key,c])=>['spanning','humor','romantiek','fantasy','sciencefiction','horror','waargebeurd'].includes(key)&&c.value==='main');
    if(genreTags.length)bibliographic.genre=cell(genreTags.map(([key])=>key),{...genreTags[0][1],evidence:'Genreclassificatie uit expliciete catalogusthema’s; '+genreTags[0][1].evidence});
    const profile={schemaVersion:2,id:book.id,workKey,referenceDate,bibliographic,audience,reading,content,
      conflicts:structuredClone(a.conflicts||book.enrichment?.conflicts||[]),
      legacyClaims:{levels:cell(book.levels,legacy),schoolYear:cell(book.schoolYear,legacy),difficulty:cell(book.readingDifficulty,legacy),pages:cell(book.pages,legacy),themes:cell(book.themes,legacy),isbn:cell(book.isbn,{...legacy,evidence:'Kandidaat uit eerder bestand; Excel-editie niet bevestigd.'})}};
    return {...book,bookProfile:profile};
  },
  applyReview(book,review){
    if(!review)return book;
    const q=structuredClone(book.bookProfile);
    for(const section of ['bibliographic','audience','reading','content']){
      for(const [key,cell] of Object.entries(review[section]||{})){
        if(!(key in q[section]))throw new Error('Onbekend beoordelingsveld: '+section+'.'+key);
        if(section==='bibliographic'&&['title','author'].includes(key))throw new Error('Boekidentiteit mag niet via een leesbeoordeling wijzigen');
        const cells=section==='content'&&['interests','storyTags','themes'].includes(key)?Object.values(cell):[cell];
        for(const value of cells)if(value?.value!==null&&(!value?.checkedAt||(!value?.sourceUrl&&!value?.sourcePath)||!value?.evidence))throw new Error('Bron, controledatum en onderbouwing vereist');
        if(section==='content'&&['interests','storyTags','themes'].includes(key)){
          for(const [tag,value] of Object.entries(cell))q.content[key][tag]=structuredClone(value);
        }else q[section][key]=structuredClone(cell);
      }
    }
    for(const key of ['isbn','pages','publisher','publicationYear'])if(review.bibliographic?.[key]?.value!=null&&!review.editionVerified)throw new Error('Editiecontrole vereist: '+key);
    if(review.reading?.chapterLength?.value!=null&&!review.editionVerified)throw new Error('Editiecontrole vereist: chapterLength');
    const errors=this.validate(q);if(errors.length)throw new Error('Ongeldige beoordeling: '+errors.join(', '));
    return {...book,bookProfile:q};
  },
  applyAvailability(book,observation){
    if(!observation || !observation.sourceUrl?.startsWith('https://bogerman.auralibrary.nl/'))return book;
    const key=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/^(de|het|een)\s+/,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
    const who=s=>key(s.split(';')[0]).split(/\s+/).sort().join(' ');
    if(key(observation.title)!==key(book.title)||who(observation.author)!==who(book.author))return book;
    const q=structuredClone(book.bookProfile);
    q.bibliographic.availability=this.cell(observation.value,observation);
    if(observation.auraUrl){
      q.bibliographic.auraUrl=this.cell(observation.auraUrl,{...observation,value:observation.auraUrl});
      q.bibliographic.auraId=this.cell(observation.auraId,{...observation,value:observation.auraId});
    }
    return {...book,bookProfile:q};
  },
  validate(profile) {
    const errors=[];
    if(profile.schemaVersion!==2||!profile.id)errors.push('schema/id');
    for(const section of ['bibliographic','audience','reading']) for(const [key,c] of Object.entries(profile[section]||{})) {
      if(!c||!('value' in c)||!['unknown','fact','supported','provisional','reviewed'].includes(c.status))errors.push(`${section}.${key}`);
      if(c.value!==null&&c.status==='unknown')errors.push(`${section}.${key}:known-status`);
      if(c.checkedAt!==null&&c.checkedAt!==undefined&&!Number.isFinite(Date.parse(c.checkedAt)))errors.push(`${section}.${key}:date`);
      if(c.value===null&&c.status!=='unknown') errors.push(`${section}.${key}:unknown-status`);
      if(c.value!=null&&['supported','reviewed'].includes(c.status)&&(!c.evidence||(!c.sourceUrl&&!c.sourcePath)))errors.push(`${section}.${key}:missing-provenance`);
    }
    for(const [key,c] of Object.entries(profile.content.themes))if(c.value!==null&&(!Number.isFinite(c.value)||c.value<0||c.value>5))errors.push(`theme.${key}`);
    for(const [section,values] of [['schoolLevels',['basis','kader','gt']],['schoolYears',[1,2,3,4]]]){
      const value=profile.audience[section].value;if(value!==null&&(!Array.isArray(value)||value.some(v=>!values.includes(v))))errors.push(section);
    }
    for(const group of ['interests','storyTags','themes'])for(const [key,c] of Object.entries(profile.content[group])){
      if(c.value!==null&&(!c.evidence||(!c.sourceUrl&&!c.sourcePath)||!c.checkedAt))errors.push(`content.${group}.${key}:provenance`);
      if(group!=='themes'&&c.value!==null&&!['main','supporting','absent'].includes(c.value))errors.push(`content.${group}.${key}:role`);
    }
    if(profile.reading.difficulty.value!==null&&(!Number.isFinite(profile.reading.difficulty.value)||profile.reading.difficulty.value<1||profile.reading.difficulty.value>5))errors.push('difficulty');
    for(const key of ['shortSentences','accessibleVocabulary','shortChapters','clearStoryline','fastStart','briskPace','lowMotivationSuitability']){
      const v=profile.reading[key].value;if(v!==null&&typeof v!=='boolean')errors.push('reading.'+key+':boolean');
    }
    for(const key of ['sentenceComplexity','vocabularyComplexity','speed','eventComplexity']){
      const v=profile.reading[key].value;if(v!==null&&(!Number.isFinite(v)||v<1||v>5))errors.push('reading.'+key+':scale');
    }
    const isbn=profile.bibliographic.isbn.value;if(isbn!==null&&!this.validIsbn(isbn))errors.push('isbn:checksum');
    const pages=profile.bibliographic.pages.value;if(pages!==null&&(!Number.isInteger(pages)||pages<=0))errors.push('pages');
    const stock=profile.bibliographic.availability.value;if(stock!==null&&typeof stock!=='boolean')errors.push('availability:boolean');
    return errors;
  }
};
