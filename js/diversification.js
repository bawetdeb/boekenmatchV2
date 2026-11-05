window.diversification = {
  tags(book){
    const q=book.bookProfile;
    if(q)return new Set([...Object.entries(q.content.interests),...Object.entries(q.content.storyTags)]
      .filter(([,c])=>['main','supporting'].includes(c.value)&&(c.sourceUrl||c.sourcePath)&&c.evidence).map(([key])=>key));
    return new Set([...(book.interests||[]),...(book.storyTags||[])]);
  },
  similarity(a,b){
    const left=this.tags(a),right=this.tags(b),union=new Set([...left,...right]);
    return union.size?[...left].filter(k=>right.has(k)).length/union.size:0;
  },
  select(ranked,limit=5){
    if(!ranked.length||limit<=0)return [];
    const result=[],remaining=[...ranked],seen=new Set();
    while(result.length<limit&&remaining.length){
      const tier=Math.min(...remaining.map(b=>b.noveltyTier??0));
      const pool=remaining.filter(b=>(b.noveltyTier??0)===tier&&!seen.has(b.bookProfile?.workKey||b.id));
      if(!pool.length){for(let i=remaining.length-1;i>=0;i--)if((remaining[i].noveltyTier??0)===tier)remaining.splice(i,1);continue;}
      pool.sort((a,b)=>b.matchScore-a.matchScore||a.id.localeCompare(b.id));
      const best=pool[0].matchScore;
      const nearby=pool.filter(b=>b.matchScore>=best-5);
      const authorKey=b=>String(b.author).split(';')[0].toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim().split(/\s+/).sort().join(' ');
      const distinct=nearby.filter(b=>!result.some(r=>authorKey(r)===authorKey(b)));
      const diverse=distinct.length?distinct:nearby;
      // Keep the strongest first match. Later changes stay within five points
      // and use only content/author diversity, never random noise or popularity.
      const candidates=result.length?diverse:[pool[0]];
      const utility=b=>b.matchScore-3*Math.max(0,...result.map(r=>this.similarity(b,r)));
      candidates.sort((a,b)=>utility(b)-utility(a)||a.id.localeCompare(b.id));
      const chosen=candidates[0];result.push(chosen);seen.add(chosen.bookProfile?.workKey||chosen.id);
      remaining.splice(remaining.indexOf(chosen),1);
    }
    return result;
  }
};
