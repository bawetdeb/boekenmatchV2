(async function () {
  const app = document.getElementById("app"),
    books = await bookRepository.getBooks({ includeUnreviewed: true }),
    state = appState,
    p = state.profile;
  const esc = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const isAura = bookRepository.status.source === "aura";
  const checkedDate = isAura
    ? new Intl.DateTimeFormat("nl-NL", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Europe/Amsterdam",
      }).format(new Date(bookRepository.status.checkedAt))
    : "";
  const collectionNote = `${books.length} catalogusrecords met bronvermelding. Dit zijn inhoudelijke boekentips. Als leesniveau of belevingsniveau niet beoordeeld is, melden we dat; vraag bij twijfel je docent. Beschikbaarheid is niet live gecontroleerd.`;
  const display = (b,section,key) => {
    const cell=b.bookProfile?.[section]?.[key];
    return bookProfile.usable(cell) ? (Array.isArray(cell.value)?cell.value.join(" / "):String(cell.value)) : "Onbekend / niet beoordeeld";
  };
  function availabilityText(b) {
    const cell=b.bookProfile.bibliographic.availability;
    if(cell.value===null||!cell.checkedAt)return "Onbekend — controleer dit in de schoolcatalogus";
    const date=new Intl.DateTimeFormat('nl-NL',{dateStyle:'medium',timeZone:'Europe/Amsterdam'}).format(new Date(cell.checkedAt));
    return `${cell.value?'Aanwezig':'Niet aanwezig'} bij controle op ${date}. Dit is een momentopname, geen live uitleenstatus.`;
  }
  const matchLabel = b => Number.isFinite(b.matchPercentage) ? `${b.matchPercentage}% inhoudelijke aansluiting` : "Voorlopige boekentip";
  function advancedChoices(q) {
    if(q.key==='schoolYear')return `<details class="extra-preferences"><summary>Leeftijdsgroep (optioneel)</summary><label>Welke leeftijdsgroep past bij jou?<select id="age-band"><option value="">Liever niet aangeven</option><option value="12-13" ${p.ageMin===12?'selected':''}>12–13 jaar</option><option value="14-15" ${p.ageMin===14?'selected':''}>14–15 jaar</option><option value="16+" ${p.ageMin===16?'selected':''}>16 jaar of ouder</option></select></label><p class="small">Alleen in deze sessie. Een leeftijdsadvies bij een boek is geen leesniveau.</p></details>`;
    if(q.key!=='readingDifficulty')return '';
    const select=(id,label,options,current)=>`<label>${label}<select id="${id}"><option value="">Geen voorkeur</option>${options.map(([value,text])=>`<option value="${value}" ${String(current)===String(value)?'selected':''}>${text}</option>`).join('')}</select></label>`;
    return `<details class="extra-preferences"><summary>Meer leesvoorkeuren (optioneel)</summary>${select('pace','Tempo',[[1,'Rustig'],[3,'Gemiddeld'],[5,'Snel']],p.readingSpeed)}${select('length','Boeklengte',[[150,'Tot ongeveer 150 pagina’s'],[250,'Tot ongeveer 250 pagina’s'],[400,'Tot ongeveer 400 pagina’s']],p.maxPages)}${select('realism','Verhaalwereld',[[1,'Het liefst realistisch'],[5,'Graag fantasie']],p.realismFantasy)}${select('language','Taal',[['nl','Nederlands'],['en','Engels']],p.language)}<fieldset><legend>Onderwerpen die je echt wilt uitsluiten</legend>${['horror','geweld','dood','drugs'].map(t=>`<label><input type="checkbox" data-avoid="${t}" ${p.avoidTopics.includes(t)?'checked':''}> ${t}</label>`).join('')}</fieldset><p class="small">Bij een uitsluiting laten we boeken met een onvolledige inhoudscontrole weg. Daardoor kun je weinig of geen tips krijgen.</p><label><input id="require-reading" type="checkbox" ${p.requireReadingSuitability?'checked':''}> Alleen met onderbouwde taaltoegankelijkheid</label><label><input id="require-level" type="checkbox" ${p.requireSchoolLevel?'checked':''}> Alleen met een beoordeling voor mijn schoolniveau</label><label><input id="require-available" type="checkbox" ${p.requireAvailable?'checked':''}> Alleen recent bevestigd aanwezig op school</label></details>`;
  }
  const { groups, questions } = quizConfig;
  let current = [],
    resultVersion = 0;
  function frame(content) {
    app.innerHTML = `<div class="shell"><header><a href="#" id="home" aria-label="BoekenMatch opnieuw beginnen"><span class="logo">B<span>✦</span></span> BoekenMatch</a><span class="school">csg Bogerman <span class="badge">${isAura ? "BOEKENCOLLECTIE" : "TESTCOLLECTIE"}</span></span></header>${content}<footer>Jouw smaak. Jouw verhaal. <span>Geen account · antwoorden blijven in deze sessie · <a href="kwaliteit.html">Datakwaliteit voor docenten</a></span></footer></div>`;
    document.getElementById("home").onclick = (e) => {
      e.preventDefault();
      welcome();
    };
  }
  function welcome() {
    resultVersion++;
    frame(
      `<main class="hero"><div><span class="eyebrow">ONTDEK JOUW VOLGENDE VERHAAL</span><h1>Een boek dat<br>bij <em>jou</em> past.</h1><p>Geen eindeloze boekenlijst. Vertel wat jij leuk vindt en ontdek vijf verhalen die jouw aandacht verdienen.</p><button id="start" class="primary">Vind mijn boeken <span>↗</span></button><p class="small">${questions.length} korte stappen · ongeveer 3 minuten</p><a class="catalog-link" href="https://bogerman.auralibrary.nl/auraicx.aspx" target="_blank" rel="noopener">Bekijk de schoolbibliotheek ↗</a></div><div class="hero-art" aria-hidden="true"><div class="paper purple">EEN ANDERE<br>WERELD <span>✦</span></div><div class="paper red">NOG ÉÉN<br>HOOFDSTUK <span>↗</span></div><div class="paper yellow">JOUW<br>VERHAAL <span>☺</span></div></div></main><section class="intro"><span>01 <strong>Vertel wat je raakt</strong></span><span>02 <strong>Ontdek jouw top 5</strong></span><span>03 <strong>Kies je volgende boek</strong></span></section>`,
    );
    document.getElementById("start").onclick = () => {
      state.step = 0;
      state.shown.clear();
      quiz();
    };
    const browse = document.createElement("button");
    browse.id = "browse-catalog";
    browse.className = "secondary";
    browse.textContent = `Bekijk de boekendatabase (${bookRepository.status.excelCount} Excelregels)`;
    browse.onclick = catalog;
    document.querySelector(".hero > div").append(browse);
  }
  function catalog() {
    resultVersion++;
    frame(`<main class="quiz"><h1>De boekendatabase</h1><p>${bookRepository.status.excelCount} regels uit de aangeleverde Excel. ${bookRepository.status.linkedExcelCount} regels zijn op titel en volledige auteur gekoppeld aan bestaande Aura-boeken. ${bookRepository.status.onlineMatchedCount} regels hebben online brongegevens; Inhoudelijke bruikbaarheid wordt per leerling door de nieuwe matching gecontroleerd. C en D zijn oorspronkelijke cataloguscodes, geen vmbo-schoolniveaus. Leesniveau blijft onbekend zonder beoordeling; beschikbaarheid is een gedateerde waarneming. Overige titels zijn doorzoekbaar; ontbrekende kenmerken worden niet ingevuld.</p><label for="catalog-search">Zoek op titel of auteur</label><input id="catalog-search" type="search" placeholder="Bijvoorbeeld Slagveld of Mirjam Mous"><label for="catalog-level">Catalogusniveau uit Excel</label><select id="catalog-level"><option value="">Alle niveaus</option><option value="C">C</option><option value="D">D</option><option value="unknown">Onbekend</option></select><p id="catalog-count" role="status"></p><div id="catalog-records"></div><button id="catalog-more" class="secondary">Toon meer boeken</button><button id="catalog-back" class="primary">Terug naar de startpagina</button></main>`);
    const rows = books.flatMap((book) => (book.excelSources || []).map((source) => ({ book, source })));
    let limit = 30;
    function render() {
      const query = document.getElementById("catalog-search").value.trim().toLocaleLowerCase("nl");
      const level = document.getElementById("catalog-level").value;
      const filtered = rows.filter(({ source }) =>
        `${source.title} ${source.author}`.toLocaleLowerCase("nl").includes(query) &&
        (!level || (level === "unknown" ? !source.catalogLevel : source.catalogLevel?.split(/[ /-]/)[0] === level)));
      document.getElementById("catalog-count").textContent = `${filtered.length} Excelregels gevonden · ${Math.min(limit, filtered.length)} getoond`;
      document.getElementById("catalog-records").innerHTML = filtered.slice(0, limit).map(({ book, source }) => `<article class="catalog-record"><h2>${esc(source.title)}</h2><p>${esc(source.author)}</p><dl><dt>Catalogusniveau</dt><dd>${esc(source.catalogLevel || "Onbekend")}</dd><dt>Beschikbaarheid</dt><dd>${esc(availabilityText(book))}</dd><dt>Matchgegevens</dt><dd>Broninschattingen afzonderlijk geregistreerd; schoolniveau en leesmoeilijkheid niet bevestigd. Zie de kwaliteitscontrole voor ontbrekende gegevens.</dd><dt>Bron</dt><dd>${esc(source.source.sheet)}, rij ${source.source.row}</dd><dt>Ontbrekend in Excel</dt><dd>${esc(source.missingFields.join(", "))}</dd></dl>${sourceDetails(book)}</article>`).join("");
      document.getElementById("catalog-more").hidden = limit >= filtered.length;
    }
    for (const id of ["catalog-search", "catalog-level"]) document.getElementById(id).oninput = () => { limit = 30; render(); };
    document.getElementById("catalog-more").onclick = () => { limit += 30; render(); };
    document.getElementById("catalog-back").onclick = welcome;
    render();
  }
  const choices = (q, options) =>
    `<div class="choices">${options
      .map(([value, label]) => {
        const selected = Array.isArray(p[q.key])
          ? p[q.key].includes(value)
          : p[q.key] === (value === "any" ? null : value);
        return `<button class="choice ${selected ? "selected" : ""}" data-value="${esc(value)}" aria-pressed="${selected}">${esc(label)} <span>${selected ? "✓" : "+"}</span></button>`;
      })
      .join("")}</div>`;
  function quiz() {
    const q = questions[state.step];
    frame(
      `<main class="quiz"><div class="progress-meta"><span>JOUW LEESPROFIEL</span><span>Stap ${state.step + 1} van ${questions.length}</span></div><progress max="${questions.length}" value="${state.step + 1}" aria-label="Voortgang vragenlijst"></progress><div class="question" tabindex="-1"><span class="eyebrow">${String(state.step + 1).padStart(2, "0")} / LET’S MATCH</span><h1>${q.title}</h1><p>${q.hint || "Kies wat het beste bij jou past."}</p><div id="answers">${
        q.type === "interests"
          ? Object.entries(groups)
              .map(
                ([g, values]) =>
                  `<fieldset><legend>${g}</legend>${choices(
                    q,
                    values.map((x) => [x, x]),
                  )}</fieldset>`,
              )
              .join("") +
            `<label class="favorite">Mijn belangrijkste interesse<select id="primary"><option value="">Kies je favoriet</option>${p.interests.map((i) => `<option ${p.primaryInterest === i ? "selected" : ""}>${esc(i)}</option>`).join("")}</select></label><button type="button" id="no-interests" class="secondary">Ik weet het nog niet</button>`
          : q.type === "sliders"
            ? Object.entries(p.themes)
                .map(
                  ([k, v]) =>
                    `<div class="slider"><label for="slider-${k}">${k}</label><output id="out-${k}">${v ?? "Geen voorkeur"}</output><input id="slider-${k}" type="range" min="0" max="5" step="1" value="${v ?? 2}" data-theme="${k}" aria-label="${k}"><label class="neutral-theme"><input type="checkbox" data-neutral-theme="${k}" ${v===null?"checked":""}> Geen voorkeur</label></div>`,
                )
                .join("")
            : choices(q, q.options)
      }</div>${advancedChoices(q)}<p id="validation" role="status"></p><nav><button id="back" class="secondary">← ${state.step ? "Vorige" : "Startpagina"}</button><button id="next" class="primary">${state.step === questions.length - 1 ? "Ontdek mijn top 5 ✦" : "Volgende →"}</button></nav></div></main>`,
    );
    document.querySelectorAll("[data-value]").forEach(
      (btn) =>
        (btn.onclick = () => {
          let v = btn.dataset.value;
          if (
            [
              "schoolYear",
              "readingMotivation",
              "readingAbility",
              "readingDifficulty",
              "realismFantasy",
              "readingSpeed",
              "maxPages",
            ].includes(q.key)
          )
            v = v === "any" ? null : Number(v);
          if (q.type === "multi" || q.type === "interests") {
            if (
              !p[q.key].includes(v) &&
              q.maxSelections &&
              p[q.key].length >= q.maxSelections
            ) {
              document.getElementById("validation").textContent =
                `Kies maximaal ${q.maxSelections}. Haal eerst een keuze weg.`;
              return;
            }
            if(q.key==='interests') p.noClearInterests = false;
            p[q.key] = p[q.key].includes(v)
              ? p[q.key].filter((x) => x !== v)
              : [...p[q.key], v];
            if (!p.interests.includes(p.primaryInterest))
              p.primaryInterest = "";
          } else p[q.key] = v;
          quiz();
          document
            .querySelector(`[data-value="${CSS.escape(String(v))}"]`)
            ?.focus();
        }),
    );
    document.querySelectorAll("[data-theme]").forEach(
      (el) =>
        (el.oninput = () => {
          p.themes[el.dataset.theme] = Number(el.value);
          document.getElementById("out-" + el.dataset.theme).value = el.value;
          document.querySelector(`[data-neutral-theme="${el.dataset.theme}"]`).checked = false;
        }),
    );
    document.querySelectorAll('[data-neutral-theme]').forEach(el=>el.onchange=()=>{
      const key=el.dataset.neutralTheme;
      p.themes[key]=el.checked?null:Number(document.querySelector(`[data-theme="${key}"]`).value);
      document.getElementById('out-'+key).textContent=p.themes[key]??'Geen voorkeur';
    });
    const none=document.getElementById('no-interests');if(none)none.onclick=()=>{p.interests=[];p.primaryInterest='';p.noClearInterests=true;state.step++;quiz();};
    const age=document.getElementById('age-band');if(age)age.onchange=()=>{
      const bands={'12-13':[12,13],'14-15':[14,15],'16+':[16,null]};[p.ageMin,p.ageMax]=bands[age.value]||[null,null];
    };
    for(const [id,key] of [['pace','readingSpeed'],['length','maxPages'],['realism','realismFantasy'],['language','language']]){
      const el=document.getElementById(id);if(el)el.onchange=()=>p[key]=el.value===''?null:key==='language'?el.value:Number(el.value);
    }
    for(const [id,key] of [['require-reading','requireReadingSuitability'],['require-level','requireSchoolLevel'],['require-available','requireAvailable']]){
      const el=document.getElementById(id);if(el)el.onchange=()=>p[key]=el.checked;
    }
    document.querySelectorAll('[data-avoid]').forEach(el=>el.onchange=()=>{p.avoidTopics=Array.from(document.querySelectorAll('[data-avoid]:checked')).map(el=>el.dataset.avoid);});
    const primary = document.getElementById("primary");
    if (primary) primary.onchange = () => (p.primaryInterest = primary.value);
    document.getElementById("back").onclick = () => {
      if (state.step) {
        state.step--;
        quiz();
      } else welcome();
    };
    document.getElementById("next").onclick = () => {
      if (
        q.key === "interests" &&
        (!p.noClearInterests && (!p.interests.length || !p.primaryInterest))
      ) {
        document.getElementById("validation").textContent =
          "Kies minstens één interesse en je favoriet.";
        return;
      }
      if (state.step < questions.length - 1) {
        state.step++;
        quiz();
        document.querySelector(".question").focus();
        window.scrollTo(0, 0);
      } else {
        state.shown.clear();
        results();
      }
    };
  }
  function feedbackButtons(b) {
    return `<div class="feedback" aria-label="Feedback voor ${esc(b.title)}"><button data-feedback="1" data-id="${b.id}" aria-pressed="${state.feedback[b.id] === 1}">👍 Dit lijkt me leuk</button><button data-feedback="-1" data-id="${b.id}" aria-pressed="${state.feedback[b.id] === -1}">👎 Niks voor mij</button></div>`;
  }
  function results(keep = false) {
    const version = ++resultVersion;
    if (!keep) {
      current = matchingEngine.recommend(books, p, 5, {
        exclude: [...state.shown],
        feedback: state.feedback,
        seed: state.seed + state.round++,
      });
      current.forEach((b) => state.shown.add(b.id));
    }
    frame(
      `<main class="results"><span class="eyebrow">JOUW SMAAK, VERTAALD NAAR VERHALEN</span><h1>${current.length === 5 ? "Vijf verhalen." : current.length ? `${current.length} verhalen.` : "Geen matches."}<br><em>${current.length ? "Om samen te ontdekken." : "Pas je antwoorden aan."}</em></h1><p>Een startpunt om iets nieuws te ontdekken. Leesniveau en gegevenszekerheid staan los van de inhoudelijke aansluiting. Onbeoordeelde boeken zijn voorlopige tips, geen bevestiging dat het niveau bij je past.</p><p class="notice">${esc(collectionNote)}</p>${!current.length ? '<p role="status">Geen voldoende onderbouwde tips met deze voorkeuren en voorwaarden. We vullen de lijst niet aan met onzekere matches. Bekijk de catalogus of vraag je docent.</p>' : ""}<div class="book-grid">${current
        .map(
          (b, i) =>
            `<article class="book-card ${i === 0 ? "featured" : ""}"><button class="book-open" data-book="${b.id}" aria-label="Bekijk ${esc(b.title)}"><div class="cover-wrap"><img data-cover="${b.id}" src="${coverService.fallback(b)}" alt="Omslag ${esc(b.title)}"><span class="rank">${String(i + 1).padStart(2, "0")}</span><small class="cover-note" data-cover-note="${b.id}">Omslag wordt geladen</small></div><div class="book-text">${i === 0 ? '<span class="top-pick">✦ JOUW BESTE MATCH</span>' : ""}<span class="match">${esc(matchLabel(b))}</span><p class="data-confidence">${esc(b.dataConfidence.label)} · ${b.suitability.reading==='supported'?'taaltoegankelijkheid onderbouwd':'leesbaarheid te controleren'}</p><h2>${esc(b.title)}</h2><p class="author">${esc(b.author)}</p><div class="tags">${b.positiveEvidence.map(hit=>hit.key)
              .slice(0, 3)
              .map((t) => `<span>${esc(t)}</span>`)
              .join(
                "",
              )}</div><ul>${b.matchReasons.map((r) => `<li>${esc(r)}</li>`).join("")}</ul><span class="detail-link">Bekijk jouw match →</span></div></button>${feedbackButtons(b)}</article>`,
        )
        .join(
          "",
        )}</div><div class="result-actions"><button id="more" class="primary" ${current.length ? "" : "disabled"}>🔄 Geef mij vijf andere</button><button id="edit" class="secondary">Pas mijn antwoorden aan</button></div><p class="small">Nieuwe rondes gebruiken eerst ongeziene boeken. Als die op zijn, kunnen titels terugkomen. Feedback wordt alleen in deze browsersessie bewaard.</p></main><dialog id="details"></dialog>`,
    );
    document.getElementById("more").onclick = () => results();
    document.getElementById("edit").onclick = () => {
      state.step = 0;
      quiz();
    };
    document.querySelectorAll("[data-book]").forEach(
      (btn) =>
        (btn.onclick = () =>
          modal(
            current.find((b) => b.id === btn.dataset.book),
            btn,
          )),
    );
    bindFeedback();
    current.forEach((b) =>
      coverService.findCover(b).then((url) => {
        if (version === resultVersion) {
          if (b.coverVariantSelected && b.catalogCover) url = b.catalogCover.url;
          document.querySelectorAll(`[data-cover="${b.id}"]`).forEach((img) => (img.src = url));
          document.querySelectorAll(`[data-cover-note="${b.id}"]`).forEach((note) => {
            note.textContent = url.startsWith("data:") ? "Geen bevestigde omslag" : coverLabel(b);
          });
        }
      }),
    );
  }
  function bindFeedback() {
    document.querySelectorAll("[data-feedback]").forEach(
      (btn) =>
        (btn.onclick = () => {
          const id = btn.dataset.id,
            value = Number(btn.dataset.feedback);
          if (state.feedback[id] === value) delete state.feedback[id];
          else state.feedback[id] = value;
          saveFeedback();
          current = current
            .map((b) => ({
              ...b,
              ...matchingEngine.evaluate(b, p, state.feedback),
            }))
            .sort((a, b) => b.matchScore - a.matchScore);
          results(true);
        }),
    );
  }
  function sourceDetails(b) {
    const q=b.bookProfile;if(!q)return "";
    const rows=[];
    for(const section of ['bibliographic','audience','reading'])for(const [key,c] of Object.entries(q[section]))if(c.value!==null&&c.evidence)rows.push({key:section+'.'+key,...c});
    for(const group of ['interests','storyTags','themes'])for(const [key,c] of Object.entries(q.content[group]))if(c.value!==null)rows.push({key:group+'.'+key,...c});
    const link=c=>{try{const u=new URL(c.sourceUrl);return u.protocol==='https:'?`<a href="${esc(u.href)}" target="_blank" rel="noopener">Bron</a>`:esc(c.sourcePath||'');}catch{return esc(c.sourcePath||'');}};
    return `<details class="source-details"><summary>Bronnen en onderbouwing</summary><p>Feiten en broninschattingen staan apart. Een broninschatting bevestigt geen schoolniveau of intensiteit. ISBN en paginatal blijven onbekend zonder editiecontrole.</p><ul>${rows.map(c=>`<li><strong>${esc(c.key)}</strong>: ${esc(Array.isArray(c.value)?c.value.join(', '):String(c.value))} · ${esc(c.status)} · betrouwbaarheid ${esc(c.confidence)} · ${esc(c.checkedAt||'datum onbekend')} · ${link(c)}<br>“${esc(c.evidence||'')}”</li>`).join('')}</ul>${q.conflicts.length?`<p>Tegenstrijdige gegevens: ${esc(JSON.stringify(q.conflicts))}</p>`:''}</details>`;
  }

  function coverLabel(b) {
    return b.catalogCover?.scope === "school-catalog-cover"
      ? "Schoolcatalogus · druk kan afwijken"
      : "Voorbeeldomslag · druk kan afwijken";
  }
  function coverSource(b) {
    if (!b.catalogCover) return "";
    try {
      const url = new URL(b.catalogCover.sourceUrl);
      if (url.protocol !== "https:" || !["bogerman.auralibrary.nl", "openlibrary.org"].includes(url.hostname)) return "";
      const date = new Intl.DateTimeFormat("nl-NL", {dateStyle: "medium", timeZone: "Europe/Amsterdam"}).format(new Date(b.catalogCover.checkedAt));
      return `<p class="small cover-source"><a href="${esc(url.href)}" target="_blank" rel="noopener">Bron van de omslag</a> · gecontroleerd ${esc(date)}. Titel en auteur komen overeen; andere drukken kunnen een andere omslag hebben.</p>`;
    } catch { return ""; }
  }
  function modal(b, trigger) {
    const d = document.getElementById("details");
    const safeAura = (() => {
      try {
        const u = new URL(b.bookProfile?.bibliographic.auraUrl.value || b.auraUrl);
        return u.protocol === "https:" &&
          u.hostname === "bogerman.auralibrary.nl"
          ? u.href
          : null;
      } catch {
        return null;
      }
    })();
    d.innerHTML = `<button id="close" class="close" aria-label="Sluiten">✕</button><div class="modal-content"><figure><img data-cover="${b.id}" src="${esc(document.querySelector(`[data-cover="${b.id}"]`).src)}" alt="Omslag ${esc(b.title)}"><figcaption class="cover-note" data-cover-note="${b.id}">${document.querySelector(`[data-cover="${b.id}"]`).src.startsWith("data:") ? "Geen bevestigde omslag" : esc(coverLabel(b))}</figcaption></figure><div><span class="match">${esc(matchLabel(b))}</span><h2 id="modal-title">${esc(b.title)}</h2><p class="author">${esc(b.author)}</p><section class="match-explanation" aria-labelledby="match-why"><span class="eyebrow">GEMAAKT VOOR JOUW LEESPROFIEL</span><h3 id="match-why">Waarom dit boek bij jou past</h3><ul>${b.matchReasons.map((r) => `<li><span aria-hidden="true">✓</span> ${esc(r)}</li>`).join("")}</ul><p>Gebaseerd op jouw antwoorden · ${esc(matchLabel(b))} · ${esc(b.dataConfidence.label)}</p><ul class="suitability-warnings">${b.warnings.map(w=>`<li>${esc(w)}</li>`).join("")}</ul></section><section class="story-summary"><h3>Waar gaat het over?</h3><p>${esc(b.teaser || b.summary || "Geen beschrijving beschikbaar")}</p>${!b.teaser ? '<p class="small">Kort bronfragment. Interesses en verhaalthema’s zijn automatische inschattingen op basis van deze bron; intensiteit, leesniveau en geschiktheid zijn niet bevestigd.</p>' : '<p class="small">Bestaande redactionele teaser; niet als bevestigd feit of leesniveaubeoordeling gebruikt.</p>'}</section><dl><dt>Niveau</dt><dd>${esc(display(b,"audience","schoolLevels"))}</dd><dt>Leeftijdsadvies bron (vanaf)</dt><dd>${esc(display(b,"audience","ageMin"))}</dd><dt>Belevingsniveau</dt><dd>${b.suitability.experience==='supported'?'Beoordeeld voor opgegeven leeftijdsgroep':'Niet beoordeeld'}</dd><dt>Bevestigd paginatal</dt><dd>${esc(display(b,"bibliographic","pages"))}</dd><dt>Thema’s</dt><dd>${esc(Object.entries(b.bookProfile.content.storyTags).filter(([,c])=>c.value==='main'||c.value==='supporting').map(([key,c])=>key+(c.value==='main'?' (belangrijk volgens bron)':' (bijvermelding)')).join(', ')||'Onbekend')}</dd><dt>Locatie</dt><dd>${esc(display(b,"bibliographic","location"))}</dd><dt>Beschikbaarheid</dt><dd>${esc(availabilityText(b))}</dd></dl>${coverSource(b)}${sourceDetails(b)}${safeAura ? `<a class="primary" href="${esc(safeAura)}" target="_blank" rel="noopener">Bekijk in Aura ↗</a>` : `<a class="secondary" href="https://bogerman.auralibrary.nl/auraicx.aspx" target="_blank" rel="noopener">Open de schoolcatalogus ↗</a><p class="small">Zoek daar op titel of auteur. ${b.catalogSource === "aura" ? "Deze titel is bevestigd in jullie catalogus, maar heeft geen betrouwbare directe recordlink." : "Deze titel komt uit Excel; zoek op titel of auteur en controleer de actuele beschikbaarheid."}</p>`}</div></div>`;
    d.setAttribute("aria-labelledby", "modal-title");
    if (b.catalogCoverVariants?.length > 1) {
      const variants = document.createElement("div");
      variants.className = "cover-variants";
      variants.setAttribute("aria-label", "Omslagvarianten uit de catalogus");
      variants.innerHTML = `<p class="small">Ook gevonden in de catalogus:</p>` + b.catalogCoverVariants.map((cover, index) =>
        `<button type="button" data-cover-variant="${index}" aria-label="Toon omslagvariant ${index + 1}" aria-pressed="${cover.sha256 === b.catalogCover.sha256}"><img src="${esc(cover.url)}" alt="Omslagvariant ${index + 1} van ${esc(b.title)}"></button>`).join("");
      d.querySelector("figure").append(variants);
      variants.querySelectorAll("[data-cover-variant]").forEach((button) => {
        button.onclick = () => {
          const cover = b.catalogCoverVariants[Number(button.dataset.coverVariant)];
          b.catalogCover = cover;
          b.coverVariantSelected = true;
          document.querySelectorAll(`[data-cover="${b.id}"]`).forEach((img) => (img.src = cover.url));
          document.querySelectorAll(`[data-cover-note="${b.id}"]`).forEach((note) => (note.textContent = coverLabel(b)));
          variants.querySelectorAll("button").forEach((option) => option.setAttribute("aria-pressed", String(option === button)));
          const source = d.querySelector(".cover-source");
          if (source) source.outerHTML = coverSource(b);
        };
      });
    }
    d.showModal();
    document.getElementById("close").onclick = () => d.close();
    d.onclick = (e) => {
      if (e.target === d) d.close();
    };
    d.onclose = () => trigger.focus();
  }
  welcome();
})().catch(() => {
  const app = document.getElementById("app");
  app.textContent = "De boekendatabase kon niet worden geladen. Vernieuw de pagina of probeer het later opnieuw.";
  app.setAttribute("role", "alert");
});
