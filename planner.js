(() => {
  'use strict';

  const data = window.mraData;
  if (!data) return;
  const byId = (id) => document.getElementById(id);
  const html = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
  const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const topics = [
    ['rare', 'Rare melanoma', /\b(?:acral|uveal|mucosal|vulvar|pediatric|paediatric|spitz|rare melanoma|ocular melanoma)\b/i],
    ['metastasis', 'Metastasis / brain and CNS', /\b(?:metasta\w*|leptomeningeal|brain|central nervous system|in.transit|dissemination)\b/i],
    ['immunotherapy', 'Immunotherapy and immune response', /\b(?:immune|immun\w*|checkpoint|t.cell\w*|pd.[1l]|ctla.4|tils?|tcr|car.t|vaccine)\b/i],
    ['treatment', 'Treatment and resistance', /\b(?:treat\w*|therap\w*|resistan\w*|refractory|drug\w*|inhibit\w*|target\w*|neoadjuvant)\b/i],
    ['diagnostics', 'Detection / diagnostics and biomarkers', /\b(?:detect\w*|diagnos\w*|biomarker\w*|prognos\w*|liquid biopsy|ctdna|circulating tumor dna|risk prediction)\b/i],
    ['prevention', 'Prevention and risk', /\b(?:prevent\w*|screen\w*|sun exposure|uv radiation|risk|predisposition)\b/i],
    ['patient', 'Patient outcomes and engagement', /\b(?:quality of life|survivorship|patient.engagement|patient outcome\w*|patient.reported|disparit\w*|health equity|access to care|caregiver\w*|patient registry)\b/i]
  ];
  const topicLabel = (key) => topics.find(([id]) => id === key)?.[1] || 'All research areas';
  const topicMatches = (text) => topics.filter(([, , rule]) => rule.test(text ?? '')).map(([id]) => id);
  const diseases = [
    ['', 'All melanoma and skin cancers'], ['melanoma', 'Melanoma (all subtypes)'], ['cutaneous', 'Cutaneous melanoma'],
    ['acral', 'Acral melanoma'], ['mucosal', 'Mucosal melanoma'], ['uveal', 'Uveal / ocular melanoma'], ['pediatric', 'Pediatric melanoma'],
    ['skin-general', 'Skin cancer (multiple types)'], ['basal', 'Basal cell carcinoma'], ['squamous', 'Cutaneous squamous cell carcinoma'], ['merkel', 'Merkel cell carcinoma']
  ];
  const funderTypes = [['', 'All funder types'], ['nonprofit', 'Foundation / nonprofit'], ['government', 'Government agency'], ['society', 'Professional society'], ['academic', 'University / research center'], ['corporate', 'Corporate program']];
  const melanomaTypes = ['melanoma', 'cutaneous', 'acral', 'mucosal', 'uveal', 'pediatric'];
  const otherTypes = ['basal', 'squamous', 'merkel'];
  const melanomaPatterns = { cutaneous: /\bcutaneous melanoma\b/i, acral: /\bacral\b/i, mucosal: /\b(?:mucosal|vulvar)\b/i, uveal: /\b(?:uveal|ocular melanoma|choroidal melanoma)\b/i, pediatric: /\b(?:pediatric|paediatric|spitz)\b/i };
  const diseaseLabel = (type) => diseases.find(([id]) => id === type)?.[1] || 'Broader cancer research';
  const funderTypeLabel = (type) => funderTypes.find(([id]) => id === type)?.[1] || 'Grantmaker';
  const normalize = (text) => String(text ?? '').normalize('NFKD').replace(/\p{Mark}/gu, '').toLowerCase().replaceAll('&', ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
  const campuses = new Map([
    ['university of california san francisco', 'ucsf'], ['university of california san francisco ucsf', 'ucsf'],
    ['university of california los angeles', 'ucla'], ['university of california at los angeles', 'ucla'], ['ucla', 'ucla'], ['ucsf', 'ucsf'],
    ['university of texas md anderson cancer center', 'md anderson'], ['university of texas m d anderson cancer center', 'md anderson'], ['md anderson cancer center', 'md anderson'], ['m d anderson cancer center', 'md anderson'],
    ['dana farber cancer institute inc', 'dana farber cancer institute'],
    ['memorial sloan kettering cancer center', 'memorial sloan kettering cancer center'], ['memorial sloan kettering cancer ctr', 'memorial sloan kettering cancer center'],
    ['h lee moffitt cancer center and research institute inc', 'moffitt'], ['h lee moffitt cancer center and research institute', 'moffitt'], ['moffitt cancer center', 'moffitt'],
    ['new york university langone health', 'nyu school of medicine'], ['nyu langone health', 'nyu school of medicine'], ['nyu grossman school of medicine', 'nyu school of medicine'], ['new york university school of medicine', 'nyu school of medicine'],
    ['yale university school of medicine', 'yale university'], ['yale school of medicine', 'yale university'],
    ['columbia university irving medical center', 'columbia university'], ['trustees of columbia university in the city of new york', 'columbia university'],
    ['university of north carolina at chapel hill', 'unc chapel hill'], ['university of north carolina chapel hill', 'unc chapel hill'],
    ['fred hutchinson cancer research center', 'fred hutchinson cancer center'], ['fred hutchinson cancer research center inc', 'fred hutchinson cancer center'],
    ['brigham and women s hospital inc', 'brigham and women s hospital'], ['massachusetts general hospital', 'massachusetts general hospital'], ['general hospital corporation', 'massachusetts general hospital'],
    ['research institute of fox chase cancer center', 'fox chase cancer center'], ['the research institute of fox chase cancer center', 'fox chase cancer center'],
    ['oregon health and science university ohsu', 'oregon health and science university'],
    ['washington university in st louis', 'washington university in saint louis'], ['washington university school of medicine', 'washington university in saint louis']
  ]);
  const institutionKey = (name) => {
    const cleaned = normalize(name).replace(/^(?:the )?(?:(?:regents|trustees) of (?:the )?)?/, '').replace(/^univ /, 'university ');
    return campuses.get(cleaned) ?? (cleaned.replace(/ (?:inc|corporation)$/, '') || normalize(name));
  };
  const internationalByAlias = new Map(data.internationalInstitutions.flatMap((record) => record.names.map((name) => [institutionKey(name), record])));
  const internationalCountries = [...new Set(data.internationalInstitutions.map(({ country }) => country))].sort();

  const defaults = { budget: 500000, mode: 'balanced', focus: '', type: 'both', disease: 'melanoma', stage: '', applicant: '', location: '', evidence: 'all', funderType: '', scope: 'all', organization: '', minimum: 0 };
  const controls = { mode: 'plan-mode', focus: 'plan-focus', type: 'plan-type', disease: 'plan-disease', stage: 'plan-stage', applicant: 'plan-applicant', location: 'plan-location', evidence: 'plan-evidence', funderType: 'plan-funder-type', scope: 'plan-funder-scope', minimum: 'plan-minimum' };
  const weights = { balanced: [45, 25, 30], focus: [65, 15, 20], readiness: [30, 25, 45] };
  const domesticOnly = new Set(['mrf-pilot-translational', 'mrf-resident-fellow', 'acs-rsg']);
  const budgetRange = byId('project-budget');
  const budgetNumber = byId('project-budget-value');
  const status = byId('plan-status');
  const firstProgramNames = new Set(data.plannerPrograms.map(({ name }) => normalize(name)));
  const duplicateIndexes = new Set(['national cancer institute', 'u s department of defense cdmrp']);
  const programScopes = {
    'mrf-pilot-translational': ['cutaneous', 'mucosal'], 'mrf-resident-fellow': ['melanoma'], 'mrfbc-team-science': ['melanoma'],
    'nih-nci-parent-r01': ['all-cancers'], 'dod-cdmrp-mrp': ['melanoma'], 'acs-rsg': ['all-cancers'],
    'cri-clip': ['all-cancers'], 'cri-clinical-innovator': ['all-cancers'],
    'melanoma research alliance': ['acral', 'uveal'], 'st baldrick s foundation': ['pediatric'],
    'american society for radiation oncology': ['all-cancers'], 'stand up to cancer': ['all-cancers'],
    'rosetrees trust': ['all-cancers'], 'bristol myers squibb': ['all-cancers']
  };
  const supplemental = data.plannerFunders.filter((item) => {
    const name = normalize(item.name);
    const independentTrack = name === 'melanoma research alliance' && /next steps/i.test(item.program ?? '');
    return item.opportunitiesUrl && Object.hasOwn(programScopes, name) && !duplicateIndexes.has(name) && (independentTrack || !firstProgramNames.has(name));
  });
  const plannerPrograms = [...data.plannerPrograms, ...supplemental];
  const countryNames = new Intl.DisplayNames(['en-US'], { type: 'region' });
  byId('plan-disease').replaceChildren(...diseases.map(([id, label]) => new Option(label, id)));
  byId('plan-funder-type').replaceChildren(...funderTypes.map(([id, label]) => new Option(label, id)));
  let context = { year: 2024, focus: '', country: '', state: '', city: '' };
  let scenario = { ...defaults };
  let selected = '';

  function calendarDate() {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts();
    const value = (kind) => parts.find(({ type }) => type === kind).value;
    return `${value('year')}-${value('month')}-${value('day')}`;
  }

  function programStatus(program, today) {
    const deadline = program.deadline?.slice(0, 10);
    if (program.status === 'Rolling') return 'Rolling applications';
    if (program.status === 'Invited' || program.status === 'Restricted') return 'Invitation or preapproval only';
    if (program.opens && program.opens.slice(0, 10) > today) return 'Upcoming opening';
    if (['Open', 'Upcoming'].includes(program.status) && deadline && deadline >= today) return 'Open at verification';
    if (['Open', 'Upcoming'].includes(program.status) && deadline) return 'Listed deadline passed';
    if (program.status === 'Upcoming') return 'Upcoming opening';
    if (program.status === 'Historical') return 'Historical award program';
    if (program.status === 'Watch' || /passed|closed/i.test(program.status ?? '')) return 'Watch for next cycle';
    return 'Check program availability';
  }

  function organizationKey(name) {
    const label = normalize(name).replace(/^the /, '');
    if (/^national cancer institute/.test(label)) return 'national cancer institute';
    if (/department of defense.*cdmrp/.test(label)) return 'department of defense cdmrp';
    if (label === 'melanoma research alliance foundation') return 'melanoma research alliance';
    return label;
  }

  function funderType(program) {
    if (program.funderType) return program.funderType;
    if (organizationKey(program.name) === 'american cancer society') return 'nonprofit';
    if (/national cancer institute|department of defense|government/i.test(program.name)) return 'government';
    if (/university/i.test(program.name)) return 'academic';
    if (/society|academy|american college|\bAACR\b/i.test(program.name)) return 'society';
    if (/Bristol Myers Squibb/i.test(program.name)) return 'corporate';
    return 'nonprofit';
  }

  function diseaseFit(programTypes, type) {
    const specific = programTypes.filter((id) => id !== 'all-cancers');
    if (specific.includes(type)) return 1;
    if (!type && specific.length) return 1;
    if (type === 'melanoma' && specific.some((id) => melanomaTypes.includes(id))) return 0.94;
    if (type === 'skin-general' && specific.some((id) => otherTypes.includes(id))) return 0.94;
    if (type && melanomaTypes.includes(type) && specific.includes('melanoma')) return 0.86;
    if (type && specific.includes('skin-general') && !['uveal', 'mucosal'].includes(type)) return type === 'merkel' ? 0.62 : 0.84;
    return scenario.scope === 'all' && programTypes.includes('all-cancers') ? 0.52 : 0;
  }

  function publishedAward(program) {
    const currency = program.currency || 'USD';
    const format = new Intl.NumberFormat('en-US', { style: 'currency', currency, currencyDisplay: currency === 'USD' ? 'narrowSymbol' : 'code', maximumFractionDigits: 0 });
    const { awardMin, awardMax } = program;
    if (!awardMax) return program.awardLabel || 'Amount varies or is unpublished';
    const size = awardMin && awardMin !== awardMax ? `${format.format(awardMin)}–${format.format(awardMax)}` : `${awardMin === awardMax ? '' : 'Up to '}${format.format(awardMax)}`;
    return `${size}${program.awardBasis === 'annual' ? ' per year' : ''}`;
  }

  function fundingDirectory() {
    const directory = new Map();
    const today = calendarDate();
    function profile(name) {
      const key = organizationKey(name);
      if (!directory.has(key)) directory.set(key, { key, name, aliases: [], programs: [], grants: [], relationships: [] });
      const record = directory.get(key);
      if (!record.aliases.includes(name)) record.aliases.push(name);
      return record;
    }
    for (const program of plannerPrograms) {
      const record = profile(program.name);
      const statusLabel = programStatus(program, today);
      record.type = funderTypeLabel(funderType(program));
      record.programs.push({ ...program, award: publishedAward(program), statusLabel, isOpen: ['Open at verification', 'Rolling applications'].includes(statusLabel), subjects: (program.diseases || programScopes[program.id] || programScopes[record.key] || []).map(diseaseLabel) });
    }
    for (const item of data.plannerFunders) {
      if (item.type === 'Grantmaker' && !item.relationshipSourceUrl) continue;
      const record = profile(item.name);
      record.relationships.push(item);
    }
    for (const item of data.plannerProfiles || []) profile(item.name).publicProfile = item;
    for (const item of data.plannerFundingHistory || []) profile(item.funder).grants.push(item);
    return [...directory.values()].map((record) => {
      if (!record.type) {
        const role = record.relationships[0]?.type;
        record.type = role === 'Corporate collaborator' ? role : role === 'MRA supporter' && /leveraged finance/i.test(record.name) ? 'Fundraising initiative' : role === 'Research co-funder' ? role : record.grants.length ? 'Recorded institutional funder' : role || 'Foundation / nonprofit';
      }
      record.programs.sort((left, right) => Number(right.isOpen) - Number(left.isOpen) || left.program.localeCompare(right.program));
      record.grants.sort((left, right) => right.fiscalYear - left.fiscalYear || right.amount - left.amount);
      return record;
    });
  }

  function fitToBudget(budget, lower, upper) {
    if (!lower && !upper) return 0.4;
    if (lower && budget < lower) return budget / lower;
    if (upper && budget > upper) return upper / budget;
    return 1;
  }

  function scoring(parts) {
    const raw = parts.map((part, index) => part * weights[scenario.mode][index]);
    const points = raw.map(Math.floor);
    let remainder = Math.round(raw.reduce((sum, part) => sum + part, 0)) - points.reduce((sum, part) => sum + part, 0);
    const remainders = raw.map((part, index) => ({ index, fraction: part - points[index] })).sort((left, right) => right.fraction - left.fraction);
    for (const entry of remainders) {
      if (remainder-- <= 0) break;
      points[entry.index] += 1;
    }
    return { points, score: points.reduce((sum, part) => sum + part, 0) };
  }

  function rankFunders(focus, today) {
    const ranked = [];
    for (const program of plannerPrograms) {
      if (scenario.organization && organizationKey(program.name) !== scenario.organization) continue;
      const type = funderType(program);
      if (scenario.funderType && type !== scenario.funderType) continue;
      if (program.programKind === 'community-prevention' && ((scenario.disease && scenario.disease !== 'skin-general') || (focus && focus !== 'prevention') || scenario.stage)) continue;
      const programTypes = program.diseases || programScopes[program.id] || programScopes[normalize(program.name)] || [];
      if (scenario.scope === 'specific' && programTypes.includes('all-cancers')) continue;
      const alignment = diseaseFit(programTypes, scenario.disease);
      if (!alignment) continue;
      const statusLabel = programStatus(program, today);
      const open = ['Open at verification', 'Rolling applications'].includes(statusLabel);
      if (scenario.evidence === 'current' && !open) continue;
      if (scenario.stage && program.stages?.length && !program.stages.includes(scenario.stage)) continue;
      if (scenario.applicant && program.applicants?.length && !program.applicants.includes(scenario.applicant)) continue;
      const usOnly = program.geography === 'us' || domesticOnly.has(program.id) || (!program.geography && /U\.S\. (?:academic|nonprofit|institution|residency|research institution|citizen|based)|United States institutional/i.test(program.eligibility ?? '') && !/internationally|international applicants/i.test(program.eligibility ?? ''));
      if (context.country === 'international' && usOnly) continue;
      if (context.country === 'us' && program.country && program.country !== 'US') continue;
      const topicFit = focus ? (program.topics.includes(focus) ? 1 : program.topics.includes('general') ? 0.63 : 0.28) : 1;
      const comparable = (!program.currency || program.currency === 'USD') && program.awardBasis !== 'annual' && Boolean(program.awardMax || program.awardMin);
      const budgetFit = comparable ? fitToBudget(scenario.budget, program.awardMin, program.awardMax) : 0.4;
      const stageFit = scenario.stage && !program.stages?.length ? 0.75 : 1;
      const applicantFit = scenario.applicant && !program.applicants?.length ? 0.75 : 1;
      const readiness = (open ? 1 : statusLabel === 'Upcoming opening' ? 0.69 : statusLabel === 'Check program availability' ? 0.48 : 0.22) * stageFit * applicantFit;
      const coverage = comparable && program.awardMax ? Math.min(100, Math.round(100 * program.awardMax / scenario.budget)) : null;
      const rationale = alignment < 0.6 ? 'Broader oncology program. Confirm that your project is in scope.' : alignment < 1 ? 'Related melanoma or skin cancer scope. Confirm subtype eligibility.' : 'The published program matches the selected cancer area.';
      ranked.push({ ...program, statusLabel, award: publishedAward(program), rationale, coverage, comparable, programTypes, funderType: type, alignment, key: `funder-${program.id || normalize(program.name)}`, ...scoring([0.7 * alignment + 0.3 * topicFit, budgetFit, readiness]) });
    }
    return ranked.sort((left, right) => right.score - left.score || left.name.localeCompare(right.name));
  }

  function groupPrograms(programs) {
    const groups = new Map();
    for (const program of programs) {
      const id = organizationKey(program.name);
      const group = groups.get(id) || [];
      group.push(program);
      groups.set(id, group);
    }
    return [...groups.values()].map(([lead, ...alternatives]) => ({ ...lead, alternatives }));
  }

  function institutionRecords() {
    const matches = new Map();
    const byName = new Map();
    for (const filing of data.recipients.filings) {
      if (filing.year > context.year) continue;
      for (const row of filing.rows) {
        const alias = institutionKey(row.name);
        const key = row.ein || alias;
        const record = matches.get(key) ?? { key: `grantee-${key}`, name: row.name, payments: [], projects: [] };
        record.name = row.name;
        record.payments.push({ ...row, year: filing.year, sourceUrl: filing.officialPdfUrl || filing.sourceUrl });
        matches.set(key, record);
        if (!byName.has(alias)) byName.set(alias, key);
        else if (byName.get(alias) !== key) byName.set(alias, null);
      }
    }
    for (const cohort of data.awards.years) {
      if (cohort.year > context.year) continue;
      for (const project of cohort.awards) {
        if (!project.institution) continue;
        const alias = institutionKey(project.institution);
        const key = byName.get(alias) || `award-${alias}`;
        const international = internationalByAlias.get(alias);
        const record = matches.get(key) ?? { key: `grantee-${key}`, name: international?.name || project.institution, payments: [], projects: [], international };
        record.projects.push({ ...project, year: cohort.year, sourceUrl: cohort.sourceUrl, focus: topicMatches(project.title) });
        matches.set(key, record);
      }
    }
    return [...matches.values()];
  }

  function rankGrantees(focus) {
    const country = scenario.location.startsWith('country:') ? scenario.location.slice(8) : '';
    const state = country || context.country === 'international' ? '' : scenario.location || context.state;
    const city = state === context.state ? context.city : '';
    const ranked = [];
    for (const record of institutionRecords()) {
      const matchingPayments = record.payments.filter((row) => (!state || row.state === state) && (!city || normalize(row.city) === normalize(city)));
      if ((state || city || context.country === 'us') && !matchingPayments.length) continue;
      if (context.country === 'international' && !record.international) continue;
      if (country && record.international?.country !== country) continue;
      const recent = matchingPayments.at(-1);
      const projects = [...record.projects].reverse();
      const subtype = melanomaPatterns[scenario.disease];
      const specific = Boolean(focus || subtype);
      const matchingProjects = projects.filter((row) => (!focus || row.focus.includes(focus)) && (!subtype || subtype.test(row.title)));
      const namedProject = matchingProjects[0] || projects[0];
      const topicPayments = matchingPayments.filter((row) => (!focus || topicMatches(row.purpose).includes(focus)) && (!subtype || subtype.test(row.purpose ?? '')));
      const closest = matchingPayments.reduce((best, row) => !best || Math.abs(row.amount - scenario.budget) < Math.abs(best.amount - scenario.budget) ? row : best, null);
      const receipt = closest ? Math.min(closest.amount / scenario.budget, scenario.budget / closest.amount) : 0.28;
      const topicFit = specific ? matchingProjects.length ? 1 : topicPayments.length ? 0.8 : 0.2 : projects.length ? 0.89 : 0.55;
      const readiness = Math.min(1, 0.2 + Math.min(matchingPayments.length, 4) * 0.14 + Math.min(projects.length, 4) * 0.1 + (recent && context.year - recent.year <= 1 ? 0.14 : 0));
      const place = recent ? [recent.city, recent.state].filter(Boolean).join(', ') : record.international?.country || 'Mailing location unverified';
      const sources = [namedProject && [`${namedProject.year} award announcement`, namedProject.sourceUrl], closest && [`FY${closest.year} receipt source`, closest.sourceUrl], recent && recent.year !== closest?.year && [`FY${recent.year} latest filing`, recent.sourceUrl], record.international && ['Institution location', record.international.sourceUrl]].filter(Boolean);
      ranked.push({ ...record, ...scoring([topicFit, receipt, readiness]), place, sources, closest, namedProject, matchingProjects, topicPayments, matchingPayments, directTopicMatch: !specific || matchingProjects.length > 0 || topicPayments.length > 0, cash: matchingPayments.reduce((sum, row) => sum + row.amount, 0) });
    }
    return ranked.sort((left, right) => right.score - left.score || left.name.localeCompare(right.name));
  }

  function sourceLink(label, url) {
    return url ? `<a class="text-link" href="${html(url)}" target="_blank" rel="noopener noreferrer">${html(label)} ↗</a>` : '';
  }

  function matchedProfile(name) {
    return (data.plannerProfiles || []).find((item) => organizationKey(item.name).replace(/ inc$/, '') === organizationKey(name).replace(/ inc$/, ''));
  }

  function platformLinks(record) {
    if (!record) return '';
    return [sourceLink('Impala profile', record.impalaUrl), sourceLink('Candid profile', record.candidUrl)].join('');
  }

  function printMorePrograms(alternatives) {
    if (!alternatives?.length) return '';
    return `<details class="more-programs"><summary>${alternatives.length} other matching ${alternatives.length === 1 ? 'program' : 'programs'} at this funder</summary><ul>${alternatives.map((record) => `<li><strong>${html(record.program)}</strong><small>${html(record.statusLabel)} · ${html(record.award)}${record.deadlineLabel ? ` · ${html(record.deadlineLabel)}` : ''}</small>${sourceLink('Official program', record.sourceUrl)}</li>`).join('')}</ul></details>`;
  }

  function renderPlatformEvidence() {
    const history = [...(data.plannerFundingHistory || [])].sort((left, right) => right.fiscalYear - left.fiscalYear || right.amount - left.amount);
    const historyBody = history.map((row) => `<tr><th scope="row">${html(row.funder)}</th><td>${html(row.recipient)}</td><td>${html(row.fiscalYear)}</td><td class="numeric">${row.amount == null ? '—' : dollars.format(row.amount)}</td><td>${html(row.purpose)}</td><td>${sourceLink(row.evidenceType || 'Source record', row.sourceUrl)}</td></tr>`).join('');
    byId('funder-history-data').innerHTML = history.length ? `<p>${history.length} selected historical grant records. A grant from a donor-advised fund sponsor can represent a donor’s recommendation. These records describe past payments.</p><div class="table-wrap pane-link" tabindex="0" role="region" aria-label="Historical grants received"><table><thead><tr><th scope="col">Reported funder</th><th scope="col">Recipient</th><th scope="col">Fiscal year</th><th scope="col" class="numeric">Amount</th><th scope="col">Reported purpose</th><th scope="col">Filing</th></tr></thead><tbody>${historyBody}</tbody></table></div>` : '<p>No historical funding rows are bundled.</p>';
    byId('funder-profile-data').innerHTML = (data.plannerProfiles || []).map((record) => `<article><h3>${html(record.name)}</h3><p>${html(record.notes)}</p><div class="section-actions">${platformLinks(record)}${sourceLink('Official organization source', record.officialUrl)}</div></article>`).join('');
  }

  function scoreEvidence(item, type) {
    const names = ['Research alignment', type === 'funder' ? 'Published award size' : 'Prior receipt size', type === 'funder' ? 'Program readiness' : 'Grant and project evidence'];
    return `<div class="plan-score-breakdown">${item.points.map((point, index) => `<span><small>${names[index]}</small><b>${point} / ${weights[scenario.mode][index]}</b></span>`).join('')}</div>`;
  }

  function detail(item, type) {
    if (type === 'funder') {
      const typeLabel = funderTypeLabel(item.funderType);
      const region = item.country ? countryNames.of(item.country) : item.geography === 'us' ? 'United States host' : item.geography === 'international' ? 'International eligibility' : 'See geographic eligibility';
      const scopes = item.programTypes.map(diseaseLabel).join(' · ');
      const currencyNote = !item.comparable && item.awardMax ? item.awardBasis === 'annual' ? 'The published cap is annual. The planner uses its unknown-budget score for this program.' : 'The award is shown in its source currency. The planner uses its unknown-budget score for this program.' : '';
      return `<h3>${html(item.name)}</h3><p class="plan-subtitle">${html(item.program)} · ${html(item.statusLabel)}</p><div class="plan-classification"><span>${html(typeLabel)}</span><span>${html(region)}</span></div>${scoreEvidence(item, type)}<p><strong>${html(item.award)}</strong>${item.deadlineLabel ? ` · ${html(item.deadlineLabel)}` : ''}</p>${currencyNote ? `<p>${html(currencyNote)}</p>` : ''}<p><strong>Published scope</strong><br>${html(scopes)}</p><p>${html(item.rationale)} ${html(item.evidence)}</p><p><strong>Eligibility</strong><br>${html(item.eligibility || 'Review the official program criteria before applying.')}</p><div class="section-actions">${sourceLink('Program evidence', item.sourceUrl)}${sourceLink('Application page', item.opportunitiesUrl)}${platformLinks(matchedProfile(item.name))}</div>${printMorePrograms(item.alternatives)}`;
    }
    const awardText = item.namedProject ? `${item.namedProject.year} · ${item.namedProject.title}` : '';
    const history = item.closest ? `Closest prior annual cash receipt ${dollars.format(item.closest.amount)} in FY${item.closest.year}.` : 'The bundled filings do not contain a matched cash receipt for this institution.';
    const funding = item.matchingPayments.length ? `<p><strong>${dollars.format(item.cash)}</strong> in tracked cash grant rows · ${item.matchingPayments.length} filing row${item.matchingPayments.length === 1 ? '' : 's'}.</p>` : '';
    return `<h3>${html(item.name)}</h3><p class="plan-subtitle">${html(item.place)} · ${item.matchingProjects.length} ${scenario.focus || context.focus || melanomaPatterns[scenario.disease] ? 'matched ' : ''}named project${item.matchingProjects.length === 1 ? '' : 's'}</p>${scoreEvidence(item, type)}${funding}<p>${html(history)}</p>${awardText ? `<p><strong>${item.matchingProjects.length ? 'Named project evidence' : 'Other award history'}</strong><br>${html(awardText)}</p>` : ''}<div class="section-actions">${item.sources.map(([label, url]) => sourceLink(label, url)).join('')}</div>`;
  }

  function shortlist(rows, type, blocked = false) {
    const title = type === 'funder' ? 'Funder shortlist' : 'Grantee shortlist';
    const label = type === 'funder' ? 'Each organization is ranked by its best matching program.' : 'Select a row to review its supporting evidence.';
    const message = blocked ? 'The grantee evidence in this dashboard covers melanoma. For this cancer type, use the funder shortlist.' : 'No candidates meet these filters. Try a broader scope or a lower score threshold.';
    const first = 12;
    const listRows = (items) => items.map((item) => `<li><button type="button" data-plan-key="${html(item.key)}" aria-pressed="${selected === item.key}"><span><strong>${html(item.name)}</strong><small>${html(item.program || item.place)}${item.statusLabel ? ` · ${html(item.statusLabel)}` : ''}</small></span><b>${item.score}<small> / 100</small></b></button></li>`).join('');
    const showMore = type === 'funder' && rows.length > first;
    const expanded = byId('funder-more')?.open || rows.slice(first).some(({ key }) => key === selected);
    const rest = showMore ? `<details class="more-programs" id="funder-more"${expanded ? ' open' : ''}><summary>Show ${rows.length - first} more funders</summary><ol start="${first + 1}">${listRows(rows.slice(first))}</ol></details>` : '';
    return `<section class="panel opp-shortlist"><div class="section-top"><div><h2>${title}</h2><p>${rows.length > first ? 'Showing the 12 highest-ranked matches first. ' : ''}${label}</p></div><span class="plan-table-score">Fit score</span></div>${rows.length ? `<ol>${listRows(rows.slice(0, first))}</ol>${rest}` : `<p class="empty">${message}</p>`}</section>`;
  }

  function render() {
    const locations = [...new Set(data.recipients.filings.filter(({ year }) => year <= context.year).flatMap(({ rows }) => rows.map(({ state }) => state)))].filter(Boolean).sort();
    const stateOptions = context.country === 'international' ? [] : locations.map((value) => new Option(`U.S. · ${value}`, value));
    const countryOptions = context.country === 'us' ? [] : internationalCountries.map((country) => new Option(country, `country:${country}`));
    const choices = [...stateOptions, ...countryOptions];
    if (scenario.location && !choices.some(({ value }) => value === scenario.location)) scenario.location = '';
    byId('plan-location').replaceChildren(new Option('Use Global Context', ''), ...choices);
    const focus = scenario.focus || context.focus;
    const nonMelanoma = otherTypes.includes(scenario.disease) || scenario.disease === 'skin-general';
    const matchedPrograms = scenario.type === 'grantee' ? [] : rankFunders(focus, calendarDate()).filter((item) => item.score >= scenario.minimum);
    const funders = groupPrograms(matchedPrograms);
    const grantees = scenario.type === 'funder' || nonMelanoma ? [] : rankGrantees(focus).filter((item) => item.score >= scenario.minimum);
    const leadGrantee = grantees.find(({ directTopicMatch }) => directTopicMatch);
    const leadFunder = funders[0];
    const choice = [...funders, ...grantees].find(({ key }) => key === selected) || leadFunder || leadGrantee || grantees[0];
    selected = choice?.key || '';
    const type = choice?.key.startsWith('funder-') ? 'funder' : 'grantee';
    byId('plan-focus').replaceChildren(new Option(context.focus ? 'Use Global Context' : 'All research areas', ''), ...topics.map(([id, label]) => new Option(label, id)));
    for (const [key, id] of Object.entries(controls)) byId(id).value = scenario[key];
    document.querySelectorAll('[data-funder-filter]').forEach((field) => { field.hidden = scenario.type === 'grantee'; });
    document.querySelectorAll('[data-grantee-filter]').forEach((field) => { field.hidden = scenario.type === 'funder' || nonMelanoma; });
    const advancedCount = (scenario.type === 'grantee' ? 0 : [scenario.stage, scenario.applicant, scenario.evidence !== 'all', scenario.funderType, scenario.scope !== 'all'].filter(Boolean).length) + Number(scenario.type !== 'funder' && !nonMelanoma && Boolean(scenario.location));
    byId('advanced-filter-count').textContent = advancedCount ? `${advancedCount} applied` : '';
    for (const button of document.querySelectorAll('[data-plan-mode]')) button.setAttribute('aria-pressed', String(button.dataset.planMode === scenario.mode));
    budgetRange.value = scenario.budget;
    if (document.activeElement !== budgetNumber) budgetNumber.value = scenario.budget;
    byId('project-budget-label').textContent = dollars.format(scenario.budget);
    byId('plan-minimum-label').textContent = `${scenario.minimum} / 100`;
    const programFilter = scenario.type === 'grantee' ? '' : plannerPrograms.find((item) => organizationKey(item.name) === scenario.organization)?.name;
    byId('plan-org-filter').hidden = !programFilter;
    byId('plan-org-filter-name').textContent = programFilter ? `Viewing programs from ${programFilter}` : '';
    const counts = [scenario.type === 'grantee' ? '' : `${funders.length} funders / ${matchedPrograms.length} programs`, scenario.type === 'funder' || nonMelanoma ? '' : `${grantees.length} grantee organizations`].filter(Boolean);
    const location = scenario.type === 'funder' || nonMelanoma ? '' : scenario.location.replace(/^country:/, '') || context.state;
    status.textContent = [...counts, diseaseLabel(scenario.disease), topicLabel(focus), location].filter(Boolean).join(' · ');
    byId('plan-method-text').textContent = `This mode weighs research alignment ${weights[scenario.mode][0]}%, budget comparison ${weights[scenario.mode][1]}% and documented readiness or grant history ${weights[scenario.mode][2]}%. Research alignment combines the cancer type with the stated research focus. Non-USD or annual award amounts are displayed as published and are not converted to a project budget. Research stage and applicant type screen funder programs. Funding calls and dates were checked on November 30, 2026. The official application page controls current status.`;
    const bestCards = [
      scenario.type !== 'grantee' && `<article class="panel plan-top-card"><p class="eyebrow">Lead funder for eligibility review</p>${leadFunder ? `<h3>${html(leadFunder.name)}</h3><p>${html(leadFunder.program)} · ${leadFunder.score} / 100</p><p><strong>${html(leadFunder.award)}</strong> · ${html(leadFunder.statusLabel)}</p>${leadFunder.coverage != null && leadFunder.coverage < 100 ? `<p>Published maximum covers ${leadFunder.coverage}% of the project budget.</p>` : ''}<p class="plan-gate">${html(leadFunder.eligibility || 'Check the official program’s eligibility rules.')}</p>${sourceLink('Check eligibility and deadline', leadFunder.opportunitiesUrl)}` : '<p>No program qualifies for these filters.</p>'}</article>`,
      scenario.type !== 'funder' && !nonMelanoma && `<article class="panel plan-top-card"><p class="eyebrow">Lead grantee for research fit</p>${leadGrantee ? `<h3>${html(leadGrantee.name)}</h3><p>${html(leadGrantee.place)} · ${leadGrantee.score} / 100</p><p>${leadGrantee.matchingPayments.length ? `<strong>${dollars.format(leadGrantee.cash)}</strong> in tracked filing cash grants` : 'Evidence from published research projects'}</p>${leadGrantee.sources.slice(0, 1).map(([label, url]) => sourceLink(label, url)).join('')}` : '<p>No grantee has direct evidence for this research focus in the filtered results. Review related histories in the shortlist.</p>'}</article>`,
      `<article class="panel plan-top-card"><p class="eyebrow">Scenario in view</p><h3>${html(diseaseLabel(scenario.disease))}</h3><p>${html(topicLabel(focus))} · <strong>${dollars.format(scenario.budget)} USD</strong> project budget</p>${scenario.type === 'funder' || nonMelanoma ? `<p>${html(funderTypeLabel(scenario.funderType))}</p>` : `<p>Melanoma grantee evidence from 2020 through ${context.year}${location ? ` · ${html(location)}` : ''}</p>`}<a class="text-link" href="#sources">Ledger &amp; Sources →</a></article>`
    ].filter(Boolean);
    byId('plan-recommendation').innerHTML = (choice ? `<section class="panel opp-recommendation"><div><p class="eyebrow">${type === 'funder' ? 'Funder' : 'Grantee'} selected for review</p><h2>${html(choice.name)}</h2><p>${html(choice.program || choice.place)}</p></div><div class="recommendation-score"><small>Opportunity score</small><b>${choice.score}<small> / 100</small></b></div></section>` : '') + `<div class="opp-three-grid">${bestCards.join('')}</div>`;
    const lists = [scenario.type !== 'grantee' && shortlist(funders, 'funder'), scenario.type !== 'funder' && shortlist(grantees, 'grantee', nonMelanoma)].filter(Boolean);
    const peers = type === 'funder' ? funders : grantees;
    const midpoint = Math.floor(peers.length / 2);
    const median = peers.length % 2 ? peers[midpoint]?.score : (peers[midpoint - 1]?.score + peers[midpoint]?.score) / 2;
    const comparison = choice ? `<div class="score-compare"><div><b>Scenario score</b><span>${choice.score} / 100</span></div><i style="--score:${choice.score}%"></i><div><b>Shortlist median</b><span>${median} / 100</span></div><i class="score-median" style="--score:${median}%"></i></div>` : '';
    byId('plan-results').innerHTML = `<div class="opp-list-stack">${lists.join('')}</div><section class="panel opp-decision" id="plan-decision" tabindex="-1"><h2>Decision recommendation</h2>${choice ? detail(choice, type) + comparison : '<p>Select a broader search to compare supporting evidence.</p>'}</section>`;
  }

  function updateBudget(value) {
    if (value !== '') scenario.budget = Math.max(1000, Math.min(5000000, Math.round(Number(value)) || defaults.budget));
  }

  function loadScenario(hash) {
    const params = new URLSearchParams(hash);
    scenario = { ...defaults };
    updateBudget(params.get('budget') ?? '');
    const restricted = { mode: Object.keys(weights), focus: ['', ...topics.map(([id]) => id)], type: ['both', 'funder', 'grantee'], disease: diseases.map(([id]) => id), stage: ['', 'discovery', 'preclinical', 'clinical'], applicant: ['', 'academic', 'nonprofit', 'industry', 'investigator'], evidence: ['all', 'current'], funderType: funderTypes.map(([id]) => id), scope: ['all', 'specific'] };
    for (const [key, values] of Object.entries(restricted)) if (values.includes(params.get(key))) scenario[key] = params.get(key);
    const organization = params.get('organization');
    if (organization && plannerPrograms.some(({ name }) => organizationKey(name) === organization)) scenario.organization = organization;
    if (/^[A-Z]{2}$/.test(params.get('location') ?? '') || internationalCountries.some((country) => params.get('location') === `country:${country}`)) scenario.location = params.get('location');
    scenario.minimum = Math.max(0, Math.min(100, Math.round(Number(params.get('minimum')) || 0)));
    selected = '';
  }

  for (const [key, id] of Object.entries(controls)) byId(id).addEventListener('input', (event) => {
    scenario[key] = key === 'minimum' ? Number(event.target.value) : event.target.value;
    selected = '';
    render();
  });
  budgetRange.addEventListener('input', () => { updateBudget(budgetRange.value); selected = ''; render(); });
  budgetNumber.addEventListener('change', () => { updateBudget(budgetNumber.value); budgetNumber.value = scenario.budget; selected = ''; render(); });
  for (const button of document.querySelectorAll('[data-plan-mode]')) button.addEventListener('click', () => {
    scenario.mode = button.dataset.planMode;
    selected = '';
    render();
  });
  byId('plan-results').addEventListener('click', (event) => {
    const button = event.target.closest('[data-plan-key]');
    if (!button) return;
    selected = button.dataset.planKey;
    render();
    if (window.matchMedia('(max-width: 710px)').matches) {
      byId('plan-decision').focus({ preventScroll: true });
      byId('plan-decision').scrollIntoView({ block: 'start' });
    } else {
      [...byId('plan-results').querySelectorAll('[data-plan-key]')].find((item) => item.dataset.planKey === selected)?.focus({ preventScroll: true });
    }
  });
  byId('copy-plan').addEventListener('click', async () => {
    const link = new URL(window.location.href);
    const params = new URLSearchParams({ ...scenario, contextYear: context.year, contextFocus: context.focus, contextCountry: context.country, contextState: context.state, contextCity: context.city });
    link.hash = `opportunity?${params}`;
    try {
      await navigator.clipboard.writeText(link.href);
      byId('copy-plan').textContent = 'Plan link copied';
    } catch {
      window.prompt('Copy the link to this plan', link.href);
    }
  });

  byId('clear-plan-organization').addEventListener('click', () => {
    scenario.organization = '';
    selected = '';
    const params = new URLSearchParams(window.location.hash.split('?')[1]);
    params.delete('organization');
    window.history.replaceState(null, '', `#opportunity${params.size ? `?${params}` : ''}`);
    render();
    byId('plan-type').focus({ preventScroll: true });
  });

  renderPlatformEvidence();

  window.mraPlanner = {
    topics, topicLabel, topicMatches, loadScenario, fundingDirectory,
    render(nextContext) { context = nextContext; render(); }
  };
})();
