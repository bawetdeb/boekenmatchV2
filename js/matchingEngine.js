window.MATCH_WEIGHTS = {level:0.25, interests:0.25, themes:0.25, readingStyle:0.10, length:0.05, mood:0.10};
window.matchingEngine = {
  clamp(n,min=0,max=1){ return Math.max(min,Math.min(max,n)); },
  profileFor(book){ return book.bookProfile || bookProfile.normalize(book).bookProfile; },
  known(cell){ return bookProfile.usable(cell) ? cell.value : null; },
  role(cell){
    if(!cell || (!cell.sourceUrl && !cell.sourcePath) || !cell.evidence || !['supported','reviewed','provisional','fact'].includes(cell.status))return null;
    return ({main:1,supporting:0.35,absent:0})[cell.value] ?? null;
  },
  currentAvailability(profile){
    const c=profile.bibliographic.availability;
    const age=(Date.parse(profile.referenceDate)-Date.parse(c.checkedAt))/86400000;
    return this.known(c)!==null && age>=0 && age<=7 ? c.value : null;
  },
  suitability(book,p){
    const q=this.profileFor(book), levels=this.known(q.audience.schoolLevels), difficulty=this.known(q.reading.difficulty);
    const capacity=({1:2,2:3,3:5})[p.readingAbility]||3;
    const easy=this.known(q.reading.shortSentences)===true && this.known(q.reading.accessibleVocabulary)===true;
    const reading=difficulty!==null ? (difficulty<=capacity?'supported':'outside') : (easy?'supported':'unknown');
    const min=this.known(q.audience.ageMin), experienceMin=this.known(q.audience.experienceAgeMin);
    return {school:levels ? (levels.includes(p.level)?'supported':'outside'):'unknown',reading,
      age:min!==null && Number.isFinite(p.ageMax)&&min>p.ageMax ? 'outside' : min!==null&&Number.isFinite(p.ageMin)&&min<=p.ageMin ? 'supported':'unknown',
      experience:experienceMin!==null&&Number.isFinite(p.ageMax)&&experienceMin>p.ageMax?'outside':experienceMin!==null&&Number.isFinite(p.ageMin)&&experienceMin<=p.ageMin?'supported':'unknown',
      ageMin:min};
  },
  evaluate(book,p,feedback={}){
    const q=this.profileFor(book), entries=[], content=[], w=window.MATCH_WEIGHTS;
    const add=(key,weight,fit,cell,note,coverage=1)=>{
      const usable=Number.isFinite(fit);
      entries.push({key,weight,fit:usable?this.clamp(fit):null,source:cell||null,note:note||'',coverage:usable?coverage:0});
    };
    const levels=this.known(q.audience.schoolLevels);
    if(p.level)add('schoolLevel',w.level*.6,levels ? (levels.includes(p.level)?1:0):null,q.audience.schoolLevels);
    const years=this.known(q.audience.schoolYears);
    if(p.schoolYear)add('schoolYear',w.level*.2,years ? (years.includes(Number(p.schoolYear))?1:0.2):null,q.audience.schoolYears);
    const difficulty=this.known(q.reading.difficulty), capacity=({1:2,2:3,3:5})[p.readingAbility]||3;
    if(p.readingAbility)add('readingAbility',w.level*.2,difficulty===null?null:this.clamp(1-Math.max(0,difficulty-capacity)/3),q.reading.difficulty);
    const interests=p.interests||[], total=interests.reduce((sum,k)=>sum+(k===p.primaryInterest?2:1),0);
    for(const key of interests){
      const cell=q.content.interests[key],value=this.role(cell);
      add('interest:'+key,w.interests*(key===p.primaryInterest?2:1)/total,value===null?null:(value===0?0:.5+.5*value),cell);
      if(value>0)content.push({key,semantic:key,value,cell,main:value===1});
    }
    const stories=p.storyPreferences||[];
    const semantic={romantiek:'verliefdheid',misdaad:'criminaliteit',technologie:'computers',waargebeurd:'waargebeurde verhalen'};
    for(const key of stories){
      const cell=q.content.storyTags[key],value=this.role(cell);
      add('story:'+key,w.themes/stories.length,value===null?null:(value===0?0:.5+.5*value),cell);
      if(value>0)content.push({key,semantic:semantic[key]||key,value,cell,main:value===1});
    }
    const intensities=Object.entries(p.themes||{}).filter(([,v])=>Number.isFinite(v));
    for(const [key,wanted] of intensities){
      const cell=q.content.themes[key],amount=this.known(cell);
      const presence=q.content.storyTags[key],role=this.role(presence);
      if(amount!==null)add('intensity:'+key,w.mood/intensities.length,1-Math.abs(amount-wanted)/5,cell,'Gemeten/beoordeelde hoeveelheid');
      else if(role>0 && (wanted===0||wanted>=3)){
        add('intensity:'+key,w.mood/intensities.length,wanted===0?.15:.65,presence,'Alleen aanwezigheid bekend; hoeveelheid onbekend',.5);
        if(wanted>=3)content.push({key,semantic:semantic[key]||key,value:role,cell:presence,main:role===1});
      }else add('intensity:'+key,w.mood/intensities.length,null,cell,'Hoeveelheid onbekend');
    }
    if(p.readingDifficulty!=null)add('difficulty',w.readingStyle*.6,difficulty===null?null:1-Math.abs(difficulty-p.readingDifficulty)/4,q.reading.difficulty);
    const speed=this.known(q.reading.speed);
    if(p.readingSpeed!=null)add('speed',w.readingStyle*.4,speed!==null?1-Math.abs(speed-p.readingSpeed)/4:
      this.known(q.reading.briskPace)===true?(p.readingSpeed>=4?.85:.25):null,speed!==null?q.reading.speed:q.reading.briskPace);
    if(p.readingMotivation<=2 && !(p.readingDifficulty>=4)){
      const keys=['shortSentences','accessibleVocabulary','shortChapters','clearStoryline','fastStart'];
      for(const key of keys){const v=this.known(q.reading[key]);add('motivation:'+key,.06/keys.length,v===null?null:(v?1:0),q.reading[key]);}
    }
    const pages=this.known(q.bibliographic.pages);
    if(p.maxPages!=null)add('length',w.length,pages===null?null:1-Math.max(0,pages-p.maxPages)/400,q.bibliographic.pages);
    const realism=this.known(q.content.realismFantasy);
    if(p.realismFantasy!=null){
      const fantasy=q.content.storyTags.fantasy, speculative=this.role(fantasy);
      add('realism',.05,realism!==null?1-Math.abs(realism-p.realismFantasy)/4:
        speculative>0?(p.realismFantasy<=2?.15:p.realismFantasy>=4?.8:null):null,
        realism!==null?q.content.realismFantasy:fantasy,realism===null?'Fantasie-elementen bekend; schaalwaarde onbekend':'Beoordeelde schaalwaarde',realism===null?.5:1);
    }
    const requested=entries.reduce((sum,e)=>sum+e.weight,0);
    const observed=entries.filter(e=>e.fit!==null);
    // Unknown entries make no positive or negative contribution. The fixed
    // denominator depends on the pupil's requests, never metadata completeness.
    const contribution=observed.reduce((sum,e)=>sum+e.weight*(e.fit-.5),0);
    let adjustment=0;
    for(const [id,value] of Object.entries(feedback)){
      const other=this.books?.find(b=>b.id===id);
      if(other && [1,-1].includes(value)) adjustment+=value*6*diversification.similarity(book,other);
    }
    adjustment=this.clamp(adjustment,-8,8);
    const score=requested ? this.clamp(50+100*contribution/requested+adjustment,0,100):50;
    const coverage=requested?observed.reduce((sum,e)=>sum+e.weight*e.coverage,0)/requested:0;
    const unique=new Map();for(const hit of content){const old=unique.get(hit.semantic);if(!old||old.value<hit.value)unique.set(hit.semantic,hit);}
    const positive=[...unique.values()];
    const enoughPositive=positive.some(h=>h.main)||positive.length>=2;
    const fit=this.suitability(book,p);
    const warnings=[];
    if(fit.school==='unknown')warnings.push('Schoolniveau niet beoordeeld');
    if(fit.reading==='unknown')warnings.push('Leesmoeilijkheid onbekend');
    if(fit.reading==='outside')warnings.push('Moeilijker dan je aangegeven leesvaardigheid');
    if(fit.experience==='unknown')warnings.push('Belevingsniveau niet beoordeeld');
    if(fit.age!=='supported'&&fit.ageMin!==null)warnings.push(`Bron noemt vanaf ongeveer ${fit.ageMin} jaar; controleer of dit bij je past`);
    const percentage=coverage>=.85 && fit.school==='supported' && fit.reading==='supported' && positive.length>=2 ? Math.round(score):null;
    return {matchScore:Math.round(score*100)/100,matchPercentage:percentage,scoreKind:'uniform-evidence',criteria:entries,
      requestedWeight:requested,contribution,feedbackAdjustment:adjustment,enoughPositive,positiveEvidence:positive,
      dataConfidence:{coverage:Math.round(coverage*100),label:coverage>=.85?'Goed onderbouwd':coverage>=.5?'Deels onderbouwd':'Beperkte gegevens'},
      suitability:fit,warnings,parts:{level:fit.school==='unknown'?null:(fit.school==='supported'?1:0),
        readingStyle:difficulty===null?null:difficulty,length:pages===null?null:pages,mood:observed.some(e=>e.key.startsWith('intensity:'))?'partial':null}};
  },
  eligible(book,p,options={}){
    if(!['basis','kader','gt'].includes(p.level))return false;
    const q=this.profileFor(book), fit=this.suitability(book,p);
    if(fit.school==='outside'||fit.experience==='outside'||fit.age==='outside')return false;
    const available=this.currentAvailability(q);
    if(available===false || ((p.requireAvailable||options.requireAvailable)&&available!==true))return false;
    if(p.language && this.known(q.bibliographic.language)!==p.language)return false;
    if(options.requireAura && !this.known(q.bibliographic.auraId))return false;
    if((p.requireSchoolLevel||options.requireSchoolLevel)&&fit.school!=='supported')return false;
    if((p.requireReadingSuitability||options.requireReadingSuitability)&&fit.reading!=='supported')return false;
    const avoid=p.avoidTopics||[];
    if(avoid.length){
      const topics=this.known(q.content.sensitiveTopics);
      if(this.known(q.content.sensitiveTopicsComplete)!==true || !Array.isArray(topics) || avoid.some(t=>topics.includes(t)))return false;
    }
    const summary=this.known(q.bibliographic.summary);
    const manual=Object.values(q.content.interests).concat(Object.values(q.content.storyTags)).some(c=>c.status==='reviewed');
    if((!summary || summary.length<60)&&!manual)return false;
    return this.evaluate(book,p,{}).enoughPositive;
  },
  reasons(book,p){
    const e=this.evaluate(book,p,{}),reasons=[];
    for(const hit of e.positiveEvidence.slice(0,2)) reasons.push(hit.main?`Past bij je keuze voor ${hit.key} (broninschatting)`:`In de bron staat ook iets over ${hit.key}`);
    const q=this.profileFor(book);
    if(e.suitability.school==='supported')reasons.push('Niveau-indicatie sluit aan bij jouw schoolniveau');
    else if(this.known(q.reading.shortSentences)===true&&this.known(q.reading.accessibleVocabulary)===true)reasons.push('De bron noemt korte zinnen en eenvoudige woorden');
    else if(p.readingSpeed>=4&&this.known(q.reading.briskPace)===true)reasons.push('De bron beschrijft een vlot verhaaltempo');
    return reasons.slice(0,3);
  },
  scoreBook(book,p,feedback={}){return this.evaluate(book,p,feedback).matchScore;},
  recommend(books,p,limit=5,options={}){
    this.books=books; const excluded=new Set(options.exclude||[]),feedback=options.feedback||{};
    const ranked=books.filter(b=>this.eligible(b,p,options)).map(book=>{
      const e=this.evaluate(book,p,feedback);return {...book,...e,matchReasons:this.reasons(book,p),recommendationKind:e.suitability.school==='supported'&&e.suitability.reading==='supported'?'supported':'content-suggestion'};
    }).sort((a,b)=>b.matchScore-a.matchScore||a.id.localeCompare(b.id));
    const shownWorks=new Set(books.filter(b=>excluded.has(b.id)).map(b=>this.profileFor(b).workKey));
    const dislikedWorks=new Set(books.filter(b=>feedback[b.id]===-1).map(b=>this.profileFor(b).workKey));
    const seen=b=>excluded.has(b.id)||shownWorks.has(this.profileFor(b).workKey);
    const disliked=b=>feedback[b.id]===-1||dislikedWorks.has(this.profileFor(b).workKey);
    const tiers=[ranked.filter(b=>!seen(b)&&!disliked(b)),ranked.filter(b=>seen(b)&&!disliked(b)),ranked.filter(b=>disliked(b))];
    const candidates=[];for(let i=0;i<tiers.length;i++){candidates.push(...tiers[i].map(b=>({...b,noveltyTier:i})));if(new Set(candidates.map(b=>this.profileFor(b).workKey)).size>=limit)break;}
    return diversification.select(candidates,limit);
  }
};
