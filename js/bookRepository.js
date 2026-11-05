window.bookRepository = {
  status: { source: "test", checkedAt: null },
  async getBooks(options = {}) {
    const verified = await this.getVerifiedBooks();
    if (!options.includeUnreviewed) return verified;
    const response = await fetch("data/library-catalog.json");
    if (!response.ok) throw new Error("De Excelcatalogus kon niet worden geladen");
    const catalog = await response.json();
    if (catalog.source !== "excel" || !Array.isArray(catalog.records) ||
        catalog.recordCount !== catalog.records.length ||
        new Set(catalog.records.map((b) => b.id)).size !== catalog.records.length ||
        catalog.records.some((b) => !b.id || !b.source || typeof b.title !== "string" || typeof b.author !== "string"))
      throw new Error("Ongeldige Excelcatalogus");
    const enrichedResponse = await fetch("data/enriched-catalog.json");
    if (!enrichedResponse.ok) throw new Error("De verrijkte catalogus kon niet worden geladen");
    const snapshot = await enrichedResponse.json();
    if (snapshot.schemaVersion !== 1 || snapshot.sourceSha256 !== catalog.sourceSha256 ||
        !Array.isArray(snapshot.records) || snapshot.recordCount !== snapshot.records.length ||
        new Set(snapshot.records.map((r) => r.id)).size !== snapshot.records.length)
      throw new Error("Ongeldige verrijkte catalogus");
    const sourceIds = new Set(catalog.records.map((r) => r.id));
    if (snapshot.records.some((r) => !sourceIds.has(r.id))) throw new Error("Onbekend Excelrecord in verrijking");
    const online = new Map(snapshot.records.map((r) => [r.id, r]));
    // Only exact title and full author matches (allowing surname-first notation).
    // No fuzzy matching: similar titles and different editions remain separate.
    const normalize = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    const key = (b) => normalize(b.title) + "|" + normalize(b.author).split(/\s+/).sort().join(" ");
    const candidates = new Map();
    for (const b of verified) {
      const k = key(b);
      candidates.set(k, [...(candidates.get(k) || []), b]);
    }
    const books = verified.map((b) => ({ ...b, excelSources: [] }));
    const byId = new Map(books.map((b) => [b.id, b]));
    const editorial = new Map();
    for (const b of window.BOOKS || []) {
      const k = key(b);
      editorial.set(k, [...(editorial.get(k) || []), b]);
    }
    const enriched = new Map();
    let linked = 0, enrichedRows = 0;
    for (const source of catalog.records) {
      const evidence = online.get(source.id);
      const matches = candidates.get(key(source)) || [];
      if (matches.length === 1) {
        const book = byId.get(matches[0].id);
        book.excelSources.push(structuredClone(source));
        if (evidence) book.enrichment = structuredClone(evidence);
        linked++;
      } else {
        if (evidence?.recommendationReady && evidence.sources?.length &&
            evidence.facts?.summary?.value && evidence.assessments) {
          books.push({ ...structuredClone(source),
            interests: evidence.assessments.interests.map((r) => r.value),
            storyTags: evidence.assessments.storyTags.map((r) => r.value),
            themes: {}, summary: evidence.facts.summary.value,
            language: evidence.facts.language?.value ?? null,
            catalogSource: "excel", metadataStatus: "inferred-from-sources",
            matchMode: "evidence", enrichment: structuredClone(evidence),
            recommendationReady: true, excelSources: [structuredClone(source)] });
          enrichedRows++;
          continue;
        }
        const known = editorial.get(key(source)) || [];
        if (known.length === 1) {
          // Reuse existing editorial descriptions, never infer them from C/D.
          const k = key(source);
          if (enriched.has(k)) {
            enriched.get(k).excelSources.push(structuredClone(source));
          } else {
            const book = { ...structuredClone(known[0]),
              id: source.id, title: source.title, author: source.author,
              isbn: null, auraId: null, auraUrl: null, coverUrl: null,
              location: null, available: null, catalogLevel: source.catalogLevel,
              catalogSource: "excel", metadataStatus: "editorial",
              metadataSource: { file: "data/books.js", id: known[0].id },
              recommendationReady: true, excelSources: [structuredClone(source)] };
            if (evidence) book.enrichment = structuredClone(evidence);
            books.push(book);
            enriched.set(k, book);
          }
          enrichedRows++;
          continue;
        }
        // Keep unknown values intact; these records can be searched, not scored.
        books.push({ ...structuredClone(source), recommendationReady: false,
          catalogSource: "excel", enrichment: evidence ? structuredClone(evidence) : null,
          excelSources: [structuredClone(source)] });
      }
    }
    this.status.excelCount = catalog.records.length;
    this.status.linkedExcelCount = linked;
    this.status.enrichedExcelCount = enrichedRows;
    this.status.pendingExcelCount = catalog.records.length - linked - enrichedRows;
    this.status.verifiedCount = verified.length;
    this.status.onlineMatchedCount = snapshot.records.filter((r) => r.sources?.length).length;
    this.status.onlineReadyCount = snapshot.records.filter((r) => r.recommendationReady).length;
    const assessmentResponse = await fetch("data/book-assessments.json");
    if (!assessmentResponse.ok) throw new Error("De bronbeoordelingen konden niet worden geladen");
    const assessments = await assessmentResponse.json();
    if(assessments.schemaVersion !== 2 || assessments.sourceSha256 !== catalog.sourceSha256 || !assessments.records)
      throw new Error("Ongeldige bronbeoordelingen");
    const reviewResponse=await fetch('data/book-reviews.json');
    if(!reviewResponse.ok)throw new Error('De handmatige beoordelingen konden niet worden geladen');
    const reviews=await reviewResponse.json();
    if(reviews.schemaVersion!==2||reviews.sourceSha256!==catalog.sourceSha256||!reviews.records)throw new Error('Ongeldige handmatige beoordelingen');
    const availabilityResponse=await fetch('data/availability-observations.json');
    if(!availabilityResponse.ok)throw new Error('Beschikbaarheidswaarnemingen niet beschikbaar');
    const availability=await availabilityResponse.json();
    if(availability.schemaVersion!==2||availability.sourceSha256!==catalog.sourceSha256)throw new Error('Ongeldige beschikbaarheidswaarnemingen');
    const normalizeBooks = () => {
      const observationsByWork=new Map();
      const models=books.map(book=>{
        const sourceId=assessments.legacyLinks?.[book.id]||book.excelSources?.[0]?.id||book.id;
        const normalized=bookProfile.applyReview(bookProfile.normalize(book,assessments.records[sourceId]||null),reviews.records[book.id]||reviews.records[sourceId]);
        const observation=availability.records[book.id]||availability.records[sourceId];
        if(observation){
          const previous=observationsByWork.get(normalized.bookProfile.workKey);
          if(!previous||Date.parse(observation.checkedAt)>Date.parse(previous.checkedAt))observationsByWork.set(normalized.bookProfile.workKey,observation);
        }
        return normalized;
      });
      return models.map(book=>{
        const normalized=bookProfile.applyAvailability(book,observationsByWork.get(book.bookProfile.workKey));
        const errors=bookProfile.validate(normalized.bookProfile);
        if(errors.length)throw new Error('Ongeldig boekprofiel: '+book.id+': '+errors.join(', '));
        return normalized;
      });
    };
    // The app never replaces a missing/rejected catalog cover with an unrelated
    // live search result. Cover absence must not make the quiz unavailable.
    books.forEach((book) => { book.coverCatalogChecked = true; });
    let coverCatalog;
    this.status.localCoverCount = 0;
    try {
      const coverResponse = await fetch("data/cover-catalog.json");
      if (!coverResponse.ok) throw new Error("Omslagcatalogus niet beschikbaar");
      coverCatalog = await coverResponse.json();
    } catch {
      this.status.coverCatalogState = "unavailable";
      return normalizeBooks();
    }
    if (coverCatalog.schemaVersion !== 1 || coverCatalog.sourceSha256 !== catalog.sourceSha256 ||
        !coverCatalog.records || typeof coverCatalog.records !== "object" || Array.isArray(coverCatalog.records))
      { this.status.coverCatalogState = "invalid"; return normalizeBooks(); }
    this.status.coverCatalogState = "available";
    const identity = (b) => normalize(b.title.replace(/^(de|het|een)\s+/i, "")) + "|" + normalize(b.author.split(";")[0]).split(/\s+/).sort().join(" ");
    for (const book of books) {
      const candidates = [book.id, ...(book.excelSources || []).map((r) => r.id)]
        .flatMap((id) => coverCatalog.records[id]?.covers || []);
      const valid = candidates.filter((cover) =>
        /^assets\/covers\/[a-f0-9]{64}\.(jpg|png|webp)$/.test(cover.url) &&
        cover.sha256 === cover.url.split("/").pop().split(".")[0] &&
        cover.identityConfidence === "high" && Number.isFinite(Date.parse(cover.checkedAt)) &&
        typeof cover.matchedTitle === "string" && typeof cover.matchedAuthor === "string" &&
        identity({ title: cover.matchedTitle, author: cover.matchedAuthor }) === identity(book));
      if (valid.length) {
        book.catalogCoverVariants = [...new Map(valid.map((cover) => [cover.sha256, structuredClone(cover)])).values()];
        book.catalogCover = structuredClone(book.catalogCoverVariants[0]);
      }
    }
    this.status.localCoverCount = books.filter((b) => b.catalogCover).length;
    return normalizeBooks();
  },
  async getVerifiedBooks() {
    const snapshot = window.AURA_CATALOG;
    const seed = window.BOOKS || [];
    if (!snapshot) {
      this.status = { source: "test", checkedAt: null };
      return seed.map((b) => structuredClone(b));
    }
    if (
      snapshot.source !== "aura" ||
      !Array.isArray(snapshot.records) ||
      !snapshot.checkedAt
    )
      throw new Error("Ongeldige Aura-catalogussnapshot");
    this.status = {
      source: "aura",
      checkedAt: snapshot.checkedAt,
      candidateCount: snapshot.candidateCount,
      recordCount: snapshot.records.length,
    };
    return snapshot.records.flatMap((record) => {
      const book = seed.find((b) => b.id === record.id);
      if (!book || !record.auraId || typeof record.available !== "boolean")
        return [];
      try {
        if (record.auraUrl) {
          const u = new URL(record.auraUrl);
          if (
            u.protocol !== "https:" ||
            u.hostname !== "bogerman.auralibrary.nl"
          )
            return [];
        }
      } catch {
        return [];
      }
      return [
        {
          ...structuredClone(book),
          ...structuredClone(record),
          author: book.author,
          catalogSource: "aura",
          catalogCheckedAt: snapshot.checkedAt,
          metadataStatus: "editorial",
        },
      ];
    });
  },
};
