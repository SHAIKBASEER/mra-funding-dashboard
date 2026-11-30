(() => {
  'use strict';

  const byId = (id) => document.getElementById(id);
  const data = window.mraData;
  const planner = window.mraPlanner;
  if (!data) {
    byId('main').textContent = 'The dashboard data could not load. Open the standalone HTML or keep all files from the ZIP together.';
    return;
  }

  const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const count = new Intl.NumberFormat('en-US');
  const stateNames = {
    AK: 'Alaska', AL: 'Alabama', AR: 'Arkansas', AZ: 'Arizona', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DC: 'District of Columbia', DE: 'Delaware', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', IA: 'Iowa', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', MA: 'Massachusetts', MD: 'Maryland', ME: 'Maine', MI: 'Michigan', MN: 'Minnesota', MO: 'Missouri', MS: 'Mississippi', MT: 'Montana', NC: 'North Carolina', ND: 'North Dakota', NE: 'Nebraska', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NV: 'Nevada', NY: 'New York', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VA: 'Virginia', VT: 'Vermont', WA: 'Washington', WI: 'Wisconsin', WV: 'West Virginia', WY: 'Wyoming'
  };
  const mapRows = [
    'AK -- -- -- -- -- -- -- -- -- -- ME',
    '-- WA ID MT ND MN -- WI -- VT NH --',
    '-- OR NV WY SD IA IL MI NY MA RI --',
    '-- CA UT CO NE MO IN OH PA NJ CT --',
    '-- -- AZ NM KS AR KY WV VA MD DE DC',
    'HI -- -- -- OK LA MS TN NC SC -- --',
    '-- -- -- -- TX -- -- AL GA FL -- --'
  ];
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => entities[character]);
  const compact = (value) => {
    const absolute = Math.abs(value);
    if (absolute < 1e6) return usd.format(value);
    const millions = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(absolute / 1e6);
    return `${value < 0 ? '−' : ''}$${millions}M`;
  };
  const sum = (rows, property) => rows.reduce((total, row) => total + row[property], 0);
  const plural = (number, singular, multiple = `${singular}s`) => `${count.format(number)} ${number === 1 ? singular : multiple}`;
  const money = (value) => value == null ? '—' : usd.format(value);

  const financials = data.financials.financials;
  const financialYears = financials.map(({ year }) => year);
  const latestFiling = financialYears.at(-1);
  const views = [...document.querySelectorAll('.view')];
  const navLinks = [...document.querySelectorAll('nav [data-view]')];
  const yearSelect = byId('year');
  const awardSearch = byId('award-search');
  const awardCategory = byId('award-category');
  const recipientSearch = byId('recipient-search');
  const recipientState = byId('recipient-state');
  const awardYears = data.awards.years.map(({ year }) => year);
  const stateData = { view: 'overview', year: latestFiling, awardsYear: awardYears.at(-1) };
  const scope = { focus: '', country: '', state: '', city: '' };
  const globalControls = { focus: byId('global-focus'), country: byId('global-country'), state: byId('global-state'), city: byId('global-city') };
  const foundationKey = 'melanoma research alliance';
  const directory = planner.fundingDirectory().sort((left, right) => Number(right.programs.length > 0) - Number(left.programs.length > 0) || left.name.localeCompare(right.name));
  let openMember = '';
  let memberGroup = 'all';
  let selectedPartner = '';
  let sourceCategory = 'filings';
  const awardColors = ['#6548eb', '#078674', '#df8c21', '#cf4a79', '#45749b', '#9c5bd5', '#667b96', '#40795b'];
  const financialFields = [
    ['Revenue', 'revenue'], ['Contributions and grants received', 'contributions'], ['Expenses', 'expenses'],
    ['Revenue less expenses', 'revenueLessExpenses'], ['Domestic grants', 'domesticGrants'],
    ['Foreign grants', 'foreignGrants'], ['Total grants', 'grants'], ['Program service expenses', 'programExpenses'],
    ['Management and general expenses', 'managementExpenses'], ['Fundraising expenses', 'fundraisingExpenses'],
    ['Total assets', 'totalAssets'], ['Total liabilities', 'totalLiabilities'], ['Net assets', 'netAssets'], ['Grants payable', 'grantsPayable'], ['Publicly traded securities', 'publiclyTradedSecurities']
  ];

  function card(label, value, detail, emphasis = false, exact = '') {
    return `<article class="metric${emphasis ? ' emphasis' : ''}"><p class="metric-label">${escape(label)}</p><strong class="metric-value"${exact ? ` title="${escape(exact)}"` : ''}>${escape(value)}</strong><small>${escape(detail)}</small></article>`;
  }

  function moneyCard(label, value, detail, emphasis = false) {
    return card(label, compact(value), detail, emphasis, money(value));
  }

  function miniColumns(items, format) {
    const max = Math.max(1, ...items.map(({ value }) => value || 0));
    return `<span class="mini-columns" style="--column-count:${items.length}">${items.map(({ label, value, selected }) => `<span class="mini-column${selected ? ' selected' : ''}" title="${escape(label)}: ${value == null ? 'No row in filing' : escape(format(value))}"><span class="mini-track"><i style="--bar-size:${value == null ? 0 : 100 * value / max}%"></i></span><small>${escape(label)}</small></span>`).join('')}</span>`;
  }

  function sourceLink(id, url) {
    const link = byId(id);
    link.hidden = !url;
    if (url) link.href = url;
    else link.removeAttribute('href');
  }

  function options(select, values, firstLabel) {
    const current = select.value;
    const entries = firstLabel ? [['', firstLabel], ...values] : values;
    select.replaceChildren(...entries.map(([value, label]) => new Option(label, value)));
    if (entries.some(([value]) => String(value) === current)) select.value = current;
  }

  function trendChart() {
    const topValue = Math.max(...financials.map(({ grants }) => grants)) * 1.13;
    const bars = financials.map(({ year, grants, domesticGrants, foreignGrants }) => {
      const label = `FY${year}. Domestic grants ${money(domesticGrants)}. Foreign grants ${money(foreignGrants)}. Show this year's snapshot.`;
      return `<button type="button" class="stack-column" aria-pressed="${year === stateData.year}" aria-label="${escape(label)}" title="${escape(label)}" data-chart-year="${year}"><span class="stack-visual" aria-hidden="true"><span class="stack-bar" style="--height:${100 * grants / topValue}%;--foreign:${100 * foreignGrants / grants}%"><span>${compact(grants)}</span></span></span><strong>${year}</strong><span class="stack-details"><span><i></i>Domestic <b>${compact(domesticGrants)}</b></span><span><i></i>Foreign <b>${compact(foreignGrants)}</b></span></span></button>`;
    }).join('');
    byId('annual-trend').innerHTML = `<div class="stack-chart" aria-label="Select a fiscal year">${bars}</div><div class="chart-legend"><span><i class="legend-mark"></i>Domestic grants</span><span><i class="legend-mark expenses"></i>Foreign grants</span></div>`;
  }

  function renderOverview(row) {
    byId('summary-year').textContent = `FY${row.year}`;
    sourceLink('snapshot-source', row.sourceUrl);
    byId('overview-metrics').innerHTML = [
      moneyCard('Grant capital', row.grants, 'Domestic and foreign · Part IX', true),
      moneyCard('Total revenue', row.revenue, 'Form 990 · Part I'),
      moneyCard('Total expenses', row.expenses, 'Form 990 · Part I'),
      moneyCard('Net assets', row.netAssets, 'Fiscal year-end · Part I'),
      card('Named U.S. grant rows', count.format(currentFiling()?.rows.length ?? 0), 'Schedule I Part II')
    ].join('');
    byId('grant-mix-period').textContent = `FY${row.year} · Largest named U.S. cash grant rows`;
    byId('grant-mix').innerHTML = recipientRanking(yearRecipientRows());
    trendChart();
  }

  function matched(query, fields) {
    const search = query.toLocaleLowerCase('en-US').trim();
    return !search || search.split(/\s+/).every((term) => fields.join(' ').toLocaleLowerCase('en-US').includes(term));
  }

  function awardYear() {
    return data.awards.years.find(({ year }) => year === stateData.awardsYear);
  }

  function currentAwards() {
    const cohort = awardYear();
    return (cohort?.awards ?? []).filter((row) => (!scope.focus || planner.topicMatches(row.title).includes(scope.focus)) && (!awardCategory.value || row.category === awardCategory.value) && matched(awardSearch.value, [row.title, row.investigator, row.institution, row.category]));
  }

  function renderAwardResults() {
    const rows = currentAwards();
    byId('award-count').textContent = `${plural(rows.length, 'result')} · ${stateData.awardsYear} award announcements`;
    byId('award-rows').innerHTML = rows.map((row) => `<tr><td><strong>${escape(row.title)}</strong></td><td>${escape(row.investigator)}<small>${escape(row.institution)}</small></td><td><span class="category">${escape(row.category)}</span></td></tr>`).join('') || '<tr><td colspan="3" class="empty">No awards match the current filters.</td></tr>';
    byId('export-awards').disabled = rows.length === 0;
  }

  function renderAwards() {
    const cohort = awardYear();
    const rows = cohort?.awards ?? [];
    const types = [...new Set(rows.map(({ category }) => category).filter(Boolean))].sort();
    const funding = cohort?.portfolioInvestment ?? cohort?.announcedFunding;
    sourceLink('award-source', cohort?.sourceUrl);
    byId('award-metrics').innerHTML = [
      card('Named awards', count.format(rows.length), `${stateData.awardsYear} announcement`),
      card('Award types', count.format(types.length), 'Published award categories'),
      card(cohort?.portfolioInvestment ? 'Portfolio investment' : 'Announced funding', funding == null ? '—' : `${cohort.fundingApproximate || cohort.portfolioInvestment ? '≈' : ''}${cohort.fundingApproximate || cohort.portfolioInvestment ? compact(funding) : money(funding)}`, cohort?.portfolioInvestment ? 'Research awards and related infrastructure' : 'Published annual announcement total', true)
    ].join('');
    byId('award-note').textContent = cohort?.note || 'The announcement reports an aggregate funding figure for the cohort.';
    const ranked = planner.topics.map(([id, label]) => ({ id, label, total: rows.filter((row) => planner.topicMatches(row.title).includes(id)).length })).sort((left, right) => right.total - left.total);
    byId('topic-buttons').innerHTML = ranked.map(({ id, label, total }, index) => `<button type="button" class="topic-rank" data-topic="${id}" aria-pressed="${scope.focus === id}" style="--topic-color:${awardColors[index]}"><span><strong>${escape(label)}</strong><small>${plural(total, 'award')}</small></span><span class="rank-track" aria-hidden="true"><i class="rank-fill" style="--width:${rows.length ? 100 * total / rows.length : 0}%"></i></span></button>`).join('');
    byId('clear-issue').hidden = !scope.focus;
    byId('issue-detail-title').textContent = scope.focus ? planner.topicLabel(scope.focus) : 'Awards by year';
    byId('issue-detail-note').textContent = scope.focus ? 'Count of published award titles matching the selected topic.' : 'Named projects in MRA’s annual grant award announcements.';
    byId('issue-trend').innerHTML = miniColumns(data.awards.years.map(({ year, awards }) => ({ label: year, value: scope.focus ? awards.filter((award) => planner.topicMatches(award.title).includes(scope.focus)).length : awards.length, selected: year === cohort?.year })), String);
    options(awardCategory, types.map((type) => [type, type]), 'All award types');
    renderAwardResults();
  }

  function currentFiling() {
    return data.recipients.filings.find(({ year }) => year === stateData.year);
  }

  function yearRecipientRows() {
    if (scope.country === 'international') return [];
    return (currentFiling()?.rows ?? []).filter((row) => (!scope.state || row.state === scope.state) && (!scope.city || row.city === scope.city));
  }

  function recipientRanking(rows) {
    const ranked = [...rows].sort((first, second) => second.amount - first.amount).slice(0, 10);
    return ranked.map((row) => `<div class="recipient-bar"><div><span>${escape(row.name)}</span><strong title="${money(row.amount)}">${compact(row.amount)}</strong></div><span class="rank-track" aria-hidden="true"><i class="rank-fill" style="--width:${100 * row.amount / ranked[0].amount}%"></i></span></div>`).join('') || '<p class="empty">No U.S. recipient rows in the selected location.</p>';
  }

  function stateBreakdown(rows) {
    const groups = new Map();
    for (const row of rows) {
      if (!row.state) continue;
      const entry = groups.get(row.state) ?? { amount: 0, count: 0 };
      entry.amount += row.amount;
      entry.count += 1;
      groups.set(row.state, entry);
    }
    return groups;
  }

  function currentRecipients() {
    const rows = yearRecipientRows().filter((row) => (!recipientState.value || row.state === recipientState.value) && matched(recipientSearch.value, [row.name, row.city, row.state, stateNames[row.state], row.ein, row.purpose]));
    const sort = byId('recipient-sort').value;
    return rows.sort((left, right) => {
      if (sort === 'name') return left.name.localeCompare(right.name);
      if (sort === 'place') return (left.city ?? '').localeCompare(right.city ?? '') || left.name.localeCompare(right.name);
      return right.amount - left.amount || left.name.localeCompare(right.name);
    });
  }

  function drawRecipientCards(rows) {
    const wasOpen = new Set([...byId('recipient-cards').querySelectorAll('details[open]')].map((item) => item.dataset.recipient));
    return rows.map((row, index) => {
      const history = data.recipients.filings.map((filing) => ({ filing, record: filing.rows.find((entry) => row.ein ? entry.ein === row.ein : entry.name === row.name) }));
      const dated = history.filter(({ record }) => record);
      const key = row.ein || row.name;
      const chart = miniColumns(history.map(({ filing, record }) => ({ label: filing.year, value: record?.amount, selected: filing.year === stateData.year })), compact);
      const yearTable = dated.map(({ filing, record }) => `<tr><th scope="row">FY${filing.year}</th><td>${escape(record.purpose || 'Unspecified')}</td><td class="numeric">${money(record.amount)}</td><td><a class="text-link" href="${escape(filing.officialPdfUrl || filing.sourceUrl)}" target="_blank" rel="noopener noreferrer">Form 990 ↗</a></td></tr>`).join('');
      const purposeLabels = (row.purpose || '').split(/\s*(?:;|\n)\s*/).filter(Boolean);
      return `<details class="recipient-card" data-recipient="${escape(key)}"${wasOpen.has(key) ? ' open' : ''}><summary><span class="recipient-rank">${index + 1}</span><span class="recipient-identity"><strong>${escape(row.name)}</strong><small>${escape([row.city, row.state].filter(Boolean).join(', '))}${row.ein ? ` · EIN ${escape(row.ein)}` : ''}</small>${purposeLabels.length ? `<span class="filed-purpose">${escape(purposeLabels[0])}</span>` : ''}</span><span class="recipient-history"><small>Cash grants by year</small>${chart}</span><span class="recipient-amount"><strong>${money(row.amount)}</strong><small>FY${stateData.year} cash grant</small></span><span class="recipient-caret" aria-hidden="true">⌄</span></summary><div class="recipient-expanded"><div class="section-top"><div><h3>Schedule I filing history</h3><p>${money(sum(dated.map(({ record }) => record), 'amount'))} across ${plural(dated.length, 'filed year')} in the dashboard.</p></div></div><div class="table-wrap" tabindex="0" role="region" aria-label="Recipient filing history"><table><thead><tr><th scope="col">Year</th><th scope="col">Filing purpose</th><th class="numeric" scope="col">Cash grant</th><th scope="col">Source</th></tr></thead><tbody>${yearTable}</tbody></table></div></div></details>`;
    }).join('') || '<p class="empty">No recipients match the current filters.</p>';
  }

  function renderRecipientResults() {
    const rows = currentRecipients();
    byId('recipient-count').textContent = `${plural(rows.length, 'recipient row')} · ${money(sum(rows, 'amount'))} in cash grants`;
    byId('recipient-rows').innerHTML = rows.map((row) => `<tr><td><strong>${escape(row.name)}</strong>${row.ein ? `<small>EIN ${escape(row.ein)}</small>` : ''}</td><td>${escape([row.city, row.state].filter(Boolean).join(', ') || 'Unspecified')}</td><td>${escape(row.purpose || 'Unspecified')}</td><td class="numeric">${money(row.amount)}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">No recipients match the current filters.</td></tr>';
    if (stateData.view === 'recipients') byId('recipient-cards').innerHTML = drawRecipientCards(rows);
    byId('export-recipients').disabled = rows.length === 0;
    byId('clear-state').hidden = !recipientState.value;
    document.querySelectorAll('[data-map-state]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.mapState === recipientState.value)));
  }

  function renderMap(groups) {
    const ranking = [...groups.entries()].sort((left, right) => right[1].amount - left[1].amount);
    const max = ranking[0]?.[1].amount ?? 1;
    byId('state-map').innerHTML = mapRows.flatMap((line, row) => line.split(' ').map((state, column) => {
      if (state === '--') return '';
      const group = groups.get(state);
      const label = `${stateNames[state]}: ${group ? `${money(group.amount)} across ${plural(group.count, 'recipient row')}` : 'no named grants'}`;
      const level = group ? Math.ceil(Math.sqrt(group.amount / max) * 4) : 0;
      return `<button type="button" class="map-tile" style="--col:${column + 1};--row:${row + 1}" data-map-state="${state}" data-level="${level}" aria-label="${escape(label)}" title="${escape(label)}"${group ? '' : ' disabled'}>${state}</button>`;
    })).join('');
    byId('state-rank').innerHTML = ranking.slice(0, 6).map(([state, group]) => `<button type="button" class="rank-row" data-map-state="${escape(state)}"><span><span>${escape(stateNames[state] || state)}</span><strong title="${money(group.amount)}">${compact(group.amount)}</strong></span><span class="rank-track" aria-hidden="true"><span class="rank-fill" style="--width:${100 * group.amount / max}%"></span></span></button>`).join('') || '<p>No state-level rows are available.</p>';
  }

  function foreignRows() {
    return data.foreignGrants.filter(({ year }) => year === stateData.year);
  }

  function renderForeign() {
    const rows = foreignRows();
    const groups = new Map();
    for (const { region, amount } of rows) {
      const group = groups.get(region) ?? { amount: 0, count: 0 };
      group.amount += amount;
      group.count += 1;
      groups.set(region, group);
    }
    sourceLink('foreign-source', rows[0]?.sourceUrl);
    byId('foreign-rows').innerHTML = [...groups.entries()].sort((left, right) => right[1].amount - left[1].amount).map(([region, group]) => `<tr><th scope="row">${escape(region)}</th><td class="numeric">${group.count}</td><td class="numeric">${money(group.amount)}</td></tr>`).join('') || '<tr><td colspan="3" class="empty">No regional rows available for this year.</td></tr>';
    byId('export-foreign').disabled = rows.length === 0;
  }

  function renderFootprint(row) {
    const filing = currentFiling();
    const rows = yearRecipientRows();
    const groups = stateBreakdown(rows);
    const statesCount = groups.size - (groups.has('DC') ? 1 : 0);
    const showDomestic = scope.country !== 'international';
    byId(stateData.view === 'recipients' ? 'recipients-ledger' : 'footprint-ledger').append(byId('recipient-panel'));
    byId('recipient-panel').hidden = !showDomestic;
    byId('recipient-cards').hidden = stateData.view !== 'recipients';
    byId('recipient-table').hidden = stateData.view === 'recipients';
    byId('recipient-international').hidden = showDomestic;
    byId('domestic-map-panel').hidden = !showDomestic;
    byId('footprint-metrics').hidden = !showDomestic;
    byId('foreign-panel').hidden = scope.country === 'us';
    sourceLink('footprint-source', filing?.officialPdfUrl || row.sourceUrl);
    byId('footprint-metrics').innerHTML = [
      moneyCard('Cash grants to named recipients', sum(rows, 'amount'), `FY${row.year} · Schedule I Part II`, true),
      card('Listed recipient rows', count.format(rows.length), 'Named U.S. organizations'),
      card('States and D.C.', count.format(groups.size), `${plural(statesCount, 'state')}${groups.has('DC') ? ' plus D.C.' : ''}`)
    ].join('');
    byId('recipient-note').textContent = 'Each row shows the organization, mailing location, purpose, and cash amount disclosed in Schedule I Part II.';
    const stateOptions = [...groups.keys()].map((code) => [code, stateNames[code] || code]).sort((left, right) => left[1].localeCompare(right[1]));
    options(recipientState, stateOptions, 'All states and D.C.');
    renderMap(groups);
    renderRecipientResults();
    renderForeign();
  }

  function renderFinancials(row) {
    byId('financial-metrics').innerHTML = [
      moneyCard('Total assets', row.totalAssets, `FY${row.year} · Year-end`),
      moneyCard('Total liabilities', row.totalLiabilities, `FY${row.year} · Year-end`),
      moneyCard('Net assets', row.netAssets, `FY${row.year} · Year-end`, true),
      moneyCard('Grants payable', row.grantsPayable, `FY${row.year} · Year-end`)
    ].join('');
    byId('financial-years').innerHTML = '<th scope="col">Measure</th>' + financials.map((item) => `<th scope="col" class="numeric${item.year === row.year ? ' active-year' : ''}"><a class="text-link" href="${escape(item.sourceUrl)}" target="_blank" rel="noopener noreferrer">FY${item.year} filing <span aria-hidden="true">↗</span></a></th>`).join('');
    byId('financial-rows').innerHTML = financialFields.map(([label, key]) => `<tr><th scope="row">${escape(label)}</th>${financials.map((item) => `<td class="numeric${item.year === row.year ? ' active-year' : ''}">${money(item[key])}</td>`).join('')}</tr>`).join('');
    const audit = data.financials.audits.at(-1);
    if (!audit) return;
    byId('audit-section').hidden = false;
    byId('audit-title').textContent = `FY${audit.year} audited financials`;
    sourceLink('audit-source', audit.sourceUrl);
    byId('audit-metrics').innerHTML = [
      moneyCard('Total revenue', audit.revenue, 'Statement of activities'),
      moneyCard('Total expenses', audit.expenses, 'Statement of activities'),
      moneyCard('Research grant expenses', audit.researchGrantExpenses, 'Scientific program expense', true),
      moneyCard('Net assets', audit.netAssets, 'Fiscal year-end')
    ].join('');
  }

  function sourceList(sources) {
    return `<ul class="source-list">${sources.map(([name, url, detail]) => `<li><a class="text-link" href="${escape(url)}" target="_blank" rel="noopener noreferrer">${escape(name)} <i aria-hidden="true">↗</i></a><span>${escape(detail)}</span></li>`).join('')}</ul>`;
  }

  function filingCoverage() {
    return financials.map((row) => {
      const named = data.recipients.filings.find(({ year }) => year === row.year)?.rows ?? [];
      const regions = data.foreignGrants.filter(({ year }) => year === row.year);
      const domestic = sum(named, 'amount');
      const foreign = sum(regions, 'amount');
      return { year: row.year, rows: named.length, domestic, foreign, total: domestic + foreign, source: row.sourceUrl, reconciled: domestic === row.domesticGrants && foreign === row.foreignGrants && domestic + foreign === row.grants };
    });
  }

  function renderSources() {
    const identitySources = [
      ['MRA on Candid', 'https://app.candid.org/profile/8815066/melanoma-research-alliance-26-1636099?activeTab=2', 'Organization profile'],
      ['Official financials', 'https://www.curemelanoma.org/mra-overview/financials', 'Audit and return index'],
      ['Research overview', 'https://www.curemelanoma.org/research/research-overview', 'Lifetime research figures'],
      ['MRA grant directory', 'https://www.curemelanoma.org/research/grants', 'Published portfolio'],
      ['Melanoma micrograph', 'https://commons.wikimedia.org/wiki/File:Metastatic_Melanoma_Cells_Nci-vol-9872-300.jpg', 'Julio C. Valencia / NCI']
    ];
    const returns = financials.map(({ year, sourceUrl }) => [`FY${year} Form 990`, sourceUrl, 'Financials and grant schedules']).reverse();
    const audits = data.financials.audits.map(({ year, sourceUrl }) => [`FY${year} audited statements`, sourceUrl, 'Independent audit']);
    const awards = data.awards.years.map(({ year, sourceUrl }) => [`${year} research awards`, sourceUrl, 'MRA announcement']).reverse();
    const funding = data.plannerPrograms.map((item) => [`${item.name} · ${item.program}`, item.sourceUrl, 'Official program or call']);
    const buckets = { filings: [...audits, ...returns], awards, programs: funding, profile: identitySources };
    byId('filing-links').innerHTML = sourceList(buckets[sourceCategory]);
    for (const button of document.querySelectorAll('[data-source]')) button.setAttribute('aria-pressed', String(button.dataset.source === sourceCategory));
    byId('coverage-rows').innerHTML = [...filingCoverage()].reverse().map((row) => `<tr${row.year === stateData.year ? ' class="coverage-selected"' : ''}><th scope="row"><a class="text-link" href="${escape(row.source)}" target="_blank" rel="noopener noreferrer">FY${row.year} Form 990 ↗</a></th><td class="numeric">${row.rows}</td><td class="numeric">${money(row.domestic)}</td><td class="numeric">${money(row.foreign)}</td><td class="numeric"><strong>${money(row.total)}</strong></td><td><span class="coverage-check${row.reconciled ? '' : ' coverage-review'}">${row.reconciled ? 'Matches Part IX' : 'Review'}</span></td></tr>`).join('');
  }

  function inMemberGroup(record) {
    if (memberGroup === 'program') return record.programs.length > 0;
    if (memberGroup === 'history') return record.grants.length > 0 || record.relationships.length > 0;
    return true;
  }

  function renderMemberCards() {
    const filter = byId('member-type').value;
    const query = byId('member-search').value;
    const visible = directory.filter((record) => inMemberGroup(record) && (!filter || record.type === filter) && matched(query, [record.name, record.type, ...record.aliases, ...record.programs.flatMap((program) => [program.program, ...program.subjects, ...program.topics.map(planner.topicLabel)]), ...record.relationships.map(({ evidence }) => evidence)]));
    const records = visible.filter(({ key }) => key !== foundationKey);
    byId('open-profile').hidden = !visible.some(({ key }) => key === foundationKey);
    byId('members-caption').textContent = `${plural(visible.length, 'profile')} in view · ${plural(visible.filter(({ programs }) => programs.length).length, 'funder')} with documented programs`;
    byId('member-directory-cards').innerHTML = records.map((record) => {
      const openPrograms = record.programs.filter(({ isOpen }) => isOpen).length;
      const descriptor = record.programs.length ? `${plural(record.programs.length, 'funding program')}${openPrograms ? ` · ${plural(openPrograms, 'verified open call')}` : ''}` : record.grants.length ? plural(record.grants.length, 'documented past grant') : record.relationships.length ? plural(record.relationships.length, 'documented relationship') : 'Public organization profile';
      const main = record.programs[0]?.program || (record.grants[0] ? `Funded ${record.grants[0].recipient}` : record.relationships[0]?.type || record.publicProfile?.ein || '');
      return `<button type="button" class="member-profile-tile directory-tile" data-directory-member="${escape(record.key)}" aria-controls="partner-member-detail"><strong><i></i>${escape(record.name)}</strong><small>${escape(record.type)}</small><span class="directory-tile-detail">${escape(main)}</span><span class="directory-tile-foot${openPrograms ? ' directory-open' : ''}">${escape(descriptor)}</span></button>`;
    }).join('') || (!visible.length ? '<p class="empty">No organizations match these filters.</p>' : '');
    for (const button of document.querySelectorAll('[data-member-group]')) button.setAttribute('aria-pressed', String(button.dataset.memberGroup === memberGroup));
  }

  function memberSource(label, url) {
    return url ? `<a class="text-link" href="${escape(url)}" target="_blank" rel="noopener noreferrer">${escape(label)} ↗</a>` : '';
  }

  function memberPrograms(record) {
    if (!record.programs.length) return '';
    const link = `#opportunity?${new URLSearchParams({ type: 'funder', disease: '', organization: record.key })}`;
    return `<section class="directory-records" aria-label="Funding programs"><div class="section-top"><div><h3>Funding programs</h3><p>Dates, amounts, and eligibility as published by each program.</p></div><a class="text-link" href="${escape(link)}">View in Opportunity Planner →</a></div><div class="directory-programs">${record.programs.map((program) => `<details><summary><span><strong>${escape(program.program)}</strong><small>${escape(program.award)}</small></span><span class="directory-state${program.isOpen ? ' directory-open' : ''}">${escape(program.statusLabel)}</span></summary><div><p>${escape(program.evidence)}</p><p><strong>Eligibility</strong> ${escape(program.eligibility || 'See the official guidelines.')}</p>${program.deadlineLabel ? `<p>${escape(program.deadlineLabel)}</p>` : ''}${program.subjects.length ? `<p><strong>Scope</strong> ${escape(program.subjects.join(' · '))}</p>` : ''}<div class="section-actions">${memberSource('Program evidence', program.sourceUrl)}${program.opportunitiesUrl !== program.sourceUrl ? memberSource('Funding page', program.opportunitiesUrl) : ''}</div></div></details>`).join('')}</div></section>`;
  }

  function memberGrantHistory(record) {
    if (!record.grants.length) return '';
    const rows = record.grants.map(({ recipient, fiscalPeriodEnd, fiscalYear, amount, purpose, sourceUrl }) => `<tr><th scope="row">${escape(recipient)}</th><td>${escape(fiscalPeriodEnd || `FY${fiscalYear}`)}</td><td class="numeric">${money(amount)}</td><td>${escape(purpose)}</td><td>${memberSource('Filing', sourceUrl)}</td></tr>`).join('');
    return `<section class="directory-records"><h3>Documented past grants</h3><div class="table-wrap" tabindex="0" role="region" aria-label="Documented past grants"><table><thead><tr><th scope="col">Recipient</th><th scope="col">Fiscal period</th><th scope="col" class="numeric">Reported amount</th><th scope="col">Reported purpose</th><th scope="col">Source</th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
  }

  function renderDirectoryDetails(record) {
    const official = record.publicProfile?.officialUrl || record.relationships.find(({ organizationUrl }) => organizationUrl)?.organizationUrl;
    const ein = record.publicProfile?.ein || record.grants[0]?.funderEin;
    const links = [memberSource('Official website', official), memberSource('Impala profile', record.publicProfile?.impalaUrl), memberSource('Candid profile', record.publicProfile?.candidUrl)].join('');
    const notes = record.publicProfile?.notes;
    const relationships = record.relationships.map((item) => `<div><p><strong>${escape(item.type)}</strong> · ${escape(item.evidence)}</p>${memberSource('Relationship evidence', item.relationshipSourceUrl || item.sourceUrl)}</div>`).join('');
    byId('partner-member-detail').innerHTML = `<div class="section-top directory-detail-top"><div><p class="eyebrow">${escape(record.type)}${ein ? ` · EIN ${escape(ein)}` : ''}</p><h2>${escape(record.name)}</h2></div><div class="section-actions">${links}</div></div>${memberPrograms(record)}${memberGrantHistory(record)}${relationships ? `<section class="directory-records directory-relationships"><h3>Documented funding relationships</h3>${relationships}</section>` : ''}${notes ? `<section class="directory-records"><h3>Public profile notes</h3><p>${escape(notes)}</p></section>` : ''}`;
  }

  function showMemberDetail(key) {
    const record = key && directory.find((item) => item.key === key);
    const isFoundation = record?.key === foundationKey;
    openMember = record?.key || '';
    byId('member-summary').hidden = Boolean(record);
    byId('foundation-detail').hidden = !isFoundation;
    byId('partner-member-detail').hidden = !record || isFoundation;
    byId('close-profile').hidden = !record;
    for (const id of ['profile-rail', 'open-profile']) byId(id).setAttribute('aria-expanded', String(isFoundation));
    if (record && !isFoundation) renderDirectoryDetails(record);
  }

  function renderMember(row) {
    const named = currentFiling()?.rows.length ?? 0;
    byId('member-rail-capital').textContent = compact(row.grants);
    byId('member-tile-capital').textContent = compact(row.grants);
    byId('member-tile-grants').textContent = count.format(named);
    byId('member-years').innerHTML = miniColumns(financials.map((item) => ({ label: item.year, value: item.grants, selected: item.year === row.year })), compact);
    byId('member-detail-metrics').innerHTML = [moneyCard('Grant capital', row.grants, `FY${row.year} · Form 990 Part IX`, true), moneyCard('U.S. cash grants', row.domesticGrants, 'Named Schedule I recipients'), moneyCard('Foreign grants', row.foreignGrants, 'Schedule F regions')].join('');
    const foundation = directory.find(({ key }) => key === foundationKey);
    byId('foundation-programs').innerHTML = foundation ? memberPrograms(foundation) : '';
    byId('member-count-all').textContent = count.format(directory.length);
    byId('member-count-program').textContent = count.format(directory.filter(({ programs }) => programs.length).length);
    byId('member-count-history').textContent = count.format(directory.filter(({ grants, relationships }) => grants.length || relationships.length).length);
    options(byId('member-type'), [...new Set(directory.map(({ type }) => type))].sort().map((type) => [type, type]), 'All organization types');
    renderMemberCards();
    sourceLink('member-source', row.sourceUrl);
    showMemberDetail(openMember);
  }

  function categoryMix(rows) {
    const totals = new Map();
    for (const { category } of rows) totals.set(category || 'Unspecified', (totals.get(category || 'Unspecified') || 0) + 1);
    const groups = [...totals.entries()].sort((left, right) => right[1] - left[1]);
    let start = 0;
    const slices = groups.map(([, total], index) => {
      const end = start + 100 * total / rows.length;
      const result = `${awardColors[index % awardColors.length]} ${start}% ${end}%`;
      start = end;
      return result;
    });
    return groups.length ? `<div class="report-mix"><div aria-hidden="true" class="report-donut" style="--segments:${slices.join(',')}"><b>${rows.length}</b></div><ul>${groups.map(([label, total], index) => `<li><i style="--chip:${awardColors[index % awardColors.length]}"></i><span>${escape(label)}</span><b>${total}</b></li>`).join('')}</ul></div>` : '<p class="empty">No named projects in this cohort.</p>';
  }

  function renderReport(row) {
    const rows = yearRecipientRows();
    const locations = new Map();
    for (const record of rows) {
      const name = [record.city, record.state].filter(Boolean).join(', ');
      if (name) locations.set(name, (locations.get(name) || 0) + record.amount);
    }
    const cities = [...locations.entries()].map(([name, amount]) => ({ name, amount })).sort((left, right) => right.amount - left.amount);
    const states = new Set(rows.map(({ state }) => state).filter(Boolean));
    const namedAmount = sum(rows, 'amount');
    options(byId('report-year'), [...financialYears].reverse().map((year) => [year, `FY${year}`]));
    byId('report-year').value = row.year;
    byId('report-scope').textContent = `FY${row.year} · ${plural(rows.length, 'named U.S. recipient row')} / ${money(namedAmount)} in geographic scope. The Part IX grant total and annual award figures are filing-wide.`;
    byId('report-metrics').innerHTML = [moneyCard('Total grant capital', row.grants, 'All grants reported in Part IX', true), card('Named U.S. grant rows', count.format(rows.length), 'Current geographic scope'), card('Mailing cities', count.format(cities.length), 'Distinct city and state pairs'), card('States and D.C.', count.format(states.size), 'Reported recipient locations'), card('Average cash grant row', rows.length ? compact(Math.round(namedAmount / rows.length)) : '—', 'Schedule I rows in scope')].join('');
    byId('report-recipients').innerHTML = recipientRanking(cities.slice(0, 7));
    const cohort = data.awards.years.find(({ year }) => year === row.year);
    byId('report-awards').textContent = cohort ? `${plural(cohort.awards.length, 'named award')} in MRA’s ${cohort.year} announcement. ${compact(cohort.announcedFunding)} in announced funding across the cohort.` : 'No award announcement is bundled for this filing year.';
    byId('report-mix').innerHTML = categoryMix(cohort?.awards ?? []);
    byId('report-history').innerHTML = miniColumns(financials.map((item) => ({ label: item.year, value: item.grants, selected: item.year === row.year })), compact);
    const takeaways = [
      `${money(row.domesticGrants)} in U.S. grants and ${money(row.foreignGrants)} in foreign grants were reported for FY${row.year}.`,
      cities.length ? `${cities[0].name} is the largest mailing location in view, with ${money(cities[0].amount)} in disclosed cash grants.` : 'No named U.S. mailing locations match the current geographic filters.',
      cities.length ? `The three largest mailing locations account for ${Math.round(100 * sum(cities.slice(0, 3), 'amount') / namedAmount)}% of named U.S. cash grants in view.` : 'International grants are available by published region in Footprint Map.',
      cohort ? `${plural(cohort.awards.length, 'project')} appeared in the ${row.year} research award announcement.` : 'Open Ledger & Sources to review dated award announcements.'
    ];
    byId('report-takeaways').innerHTML = takeaways.map((text) => `<li>${escape(text)}</li>`).join('');
    byId('report-partners').innerHTML = sourceList(partnerRecords().filter((item) => item.type === 'Research co-funder').slice(0, 5).map((item) => [item.name, item.sourceUrl, 'Co-funded research']));
    sourceLink('report-source', row.sourceUrl);
  }

  function partnerRecords() {
    return data.plannerFunders.filter((item) => item.type !== 'Grantmaker' || item.relationshipSourceUrl).map((item, index) => ({ ...item, id: String(index), type: item.type === 'Grantmaker' ? 'Research relationship' : item.type }));
  }

  function renderCoInvestment() {
    const partners = partnerRecords();
    const types = [...new Set(partners.map(({ type }) => type))];
    const typeSelect = byId('partner-type');
    options(typeSelect, types.map((type) => [type, type]), 'All relationships');
    const rows = partners.filter((item) => (!typeSelect.value || item.type === typeSelect.value) && (!scope.focus || item.topics.includes(scope.focus)) && matched(byId('partner-search').value, [item.name, item.type, item.evidence, ...item.topics.map(planner.topicLabel)])).sort((left, right) => Number(right.type === 'Research co-funder') - Number(left.type === 'Research co-funder') || left.name.localeCompare(right.name));
    const chosen = rows.find(({ id }) => id === selectedPartner) ?? rows[0];
    selectedPartner = chosen?.id || '';
    byId('partner-metrics').innerHTML = [card('Documented relationships', count.format(rows.length), 'Public evidence in view', true), card('Research co-funders', count.format(rows.filter(({ type }) => type === 'Research co-funder').length), 'Published co-funded work'), card('Other collaborators and supporters', count.format(rows.filter(({ type }) => type !== 'Research co-funder').length), 'Research or fundraising relationships')].join('');
    byId('partner-count').textContent = plural(rows.length, 'partner');
    byId('partner-grid').innerHTML = rows.map((item) => `<button class="partner-row" type="button" data-partner="${item.id}" aria-pressed="${selectedPartner === item.id}"><span><strong>${escape(item.name)}</strong><small>${escape(item.type)}</small></span><span aria-hidden="true">→</span></button>`).join('') || '<p class="empty">No partners meet these filters.</p>';
    byId('partner-detail').innerHTML = chosen ? `<p class="eyebrow">${escape(chosen.type)}</p><h2>${escape(chosen.name)}</h2><p>${escape(chosen.evidence)}</p><div class="partner-topics">${chosen.topics.filter((topic) => topic !== 'general').map((topic) => `<span>${escape(planner.topicLabel(topic))}</span>`).join('')}</div><a class="text-link" href="${escape(chosen.relationshipSourceUrl || chosen.sourceUrl)}" target="_blank" rel="noopener noreferrer">Open relationship source ↗</a>${chosen.opportunitiesUrl ? `<p class="pane-link">${escape(chosen.eligibility || 'See the organization’s program page for eligibility and availability.')}</p><a class="text-link pane-link" href="${escape(chosen.opportunitiesUrl)}" target="_blank" rel="noopener noreferrer">Separate funding program ↗</a>` : ''}` : '<h2>Partner evidence</h2><p>Clear a filter to see documented relationships.</p>';
  }

  function renderGlobalContext(view) {
    const recipientRows = view === 'opportunity' ? data.recipients.filings.filter(({ year }) => year <= stateData.year).flatMap(({ rows }) => rows) : currentFiling()?.rows ?? [];
    const statesInView = [...new Set(recipientRows.map(({ state }) => state))].filter(Boolean).sort((first, second) => stateNames[first].localeCompare(stateNames[second]));
    const places = [...new Set(recipientRows.filter(({ state }) => state === scope.state).map(({ city }) => city))].filter(Boolean).sort();
    const usEnabled = scope.country !== 'international';
    options(globalControls.focus, planner.topics.map(([key, label]) => [key, label]), 'All research areas');
    options(globalControls.state, statesInView.map((code) => [code, stateNames[code]]), 'All states and D.C.');
    options(globalControls.city, places.map((place) => [place, place]), scope.state ? 'All cities' : 'Select a state first');
    globalControls.state.disabled = !usEnabled;
    globalControls.city.disabled = !usEnabled || !scope.state;
    const acceptsFocus = ['awards', 'coinvestment', 'opportunity'].includes(view);
    const acceptsPlace = ['overview', 'footprint', 'recipients', 'report', 'opportunity'].includes(view);
    yearSelect.closest('.context-field').hidden = view === 'coinvestment';
    globalControls.focus.closest('.context-field').hidden = !acceptsFocus;
    ['country', 'state', 'city'].forEach((key) => { globalControls[key].closest('.context-field').hidden = !acceptsPlace; });
    for (const [key, select] of Object.entries(globalControls)) {
      const value = scope[key];
      select.value = [...select.options].some((option) => option.value === value) ? value : '';
    }
    const period = view === 'awards' ? `${stateData.awardsYear} award cohort` : view === 'coinvestment' ? 'All documented years' : view === 'sources' ? `FY${stateData.year} highlighted` : `FY${stateData.year} Form 990`;
    const place = [scope.city, stateNames[scope.state], scope.country === 'us' ? 'United States' : scope.country === 'international' ? 'International' : ''].filter(Boolean).join(', ') || 'All locations';
    byId('context-note').textContent = [period, 'Melanoma Research Alliance', acceptsFocus && planner.topicLabel(scope.focus), acceptsPlace && place].filter(Boolean).join(' / ');
    byId('clear-context').hidden = !(acceptsFocus && scope.focus) && !(acceptsPlace && (scope.country || scope.state || scope.city)) && (view === 'coinvestment' || (view === 'awards' ? stateData.awardsYear === awardYears.at(-1) : stateData.year === latestFiling));
  }

  function renderView() {
    const view = stateData.view;
    const isAwards = view === 'awards';
    const availableYears = isAwards ? awardYears : financialYears;
    const label = isAwards ? 'Award year' : view === 'sources' ? 'Highlight year' : view === 'members' ? 'MRA filing year' : 'Year';
    options(yearSelect, [...availableYears].reverse().map((year) => [year, isAwards ? year : `FY${year}`]));
    yearSelect.value = isAwards ? stateData.awardsYear : stateData.year;
    byId('year-label').textContent = label;
    for (const pane of views) pane.hidden = pane.id !== view;
    for (const link of navLinks) {
      if (link.dataset.view === view) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    const row = financials.find(({ year }) => year === stateData.year);
    byId('header-capital').textContent = compact(row.grants);
    byId('header-recipients').textContent = count.format(currentFiling()?.rows.length ?? 0);
    renderGlobalContext(view);
    if (view === 'overview') renderOverview(row);
    if (view === 'awards') renderAwards();
    if (view === 'footprint' || view === 'recipients') renderFootprint(row);
    if (view === 'financials') renderFinancials(row);
    if (view === 'members') renderMember(row);
    if (view === 'report') renderReport(row);
    if (view === 'coinvestment') renderCoInvestment();
    if (view === 'opportunity') planner.render({ ...scope, year: stateData.year });
    if (view === 'sources') renderSources();
  }

  function route() {
    const [hash, query] = window.location.hash.slice(1).split('?');
    if (hash === 'main') {
      renderView();
      return;
    }
    const view = hash === 'opportunity-planner' ? 'opportunity' : hash;
    stateData.view = views.some(({ id }) => id === view) ? view : 'overview';
    if (view === 'opportunity' && query) {
      const params = new URLSearchParams(query);
      const year = Number(params.get('contextYear'));
      if (financialYears.includes(year)) stateData.year = year;
      scope.focus = planner.topics.some(([key]) => key === params.get('contextFocus')) ? params.get('contextFocus') : '';
      scope.country = ['us', 'international'].includes(params.get('contextCountry')) ? params.get('contextCountry') : '';
      scope.state = scope.country !== 'international' && Object.hasOwn(stateNames, params.get('contextState')) ? params.get('contextState') : '';
      scope.city = scope.state ? (params.get('contextCity') || '') : '';
      planner.loadScenario(query);
    }
    renderView();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function csvCell(value) {
    let text = String(value ?? '');
    if (typeof value === 'string' && /^[\s\uFEFF]*[=+@\-\t\r]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  }

  function downloadCSV(name, columns, rows) {
    const contents = [columns.map(([label]) => label), ...rows.map((row) => columns.map(([, key]) => row[key]))].map((row) => row.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF', contents, '\r\n'], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${name}.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  yearSelect.addEventListener('change', () => {
    const key = stateData.view === 'awards' ? 'awardsYear' : 'year';
    stateData[key] = Number(yearSelect.value);
    renderView();
  });
  byId('report-year').addEventListener('change', () => {
    stateData.year = Number(byId('report-year').value);
    renderView();
  });
  for (const id of ['profile-rail', 'open-profile']) byId(id).addEventListener('click', () => {
    showMemberDetail(foundationKey);
    byId('close-profile').focus();
  });
  byId('close-profile').addEventListener('click', () => {
    const previous = openMember;
    showMemberDetail('');
    const previousCard = previous === foundationKey ? byId('open-profile') : [...byId('member-directory-cards').querySelectorAll('button')].find((button) => button.dataset.directoryMember === previous);
    (previousCard && !previousCard.hidden ? previousCard : byId('member-search')).focus({ preventScroll: true });
  });
  byId('member-search').addEventListener('input', renderMemberCards);
  byId('member-type').addEventListener('change', renderMemberCards);
  byId('member-directory-cards').addEventListener('click', (event) => {
    const button = event.target.closest('[data-directory-member]');
    if (!button) return;
    showMemberDetail(button.dataset.directoryMember);
    byId('close-profile').focus({ preventScroll: true });
  });
  for (const button of document.querySelectorAll('[data-member-group]')) button.addEventListener('click', () => {
    memberGroup = button.dataset.memberGroup;
    showMemberDetail('');
    renderMemberCards();
  });
  for (const [key, select] of Object.entries(globalControls)) {
    select.addEventListener('change', () => {
      scope[key] = select.value;
      if (key === 'state' || key === 'country') scope.city = '';
      if (key === 'country') scope.state = '';
      if (key === 'state' && select.value) scope.country = 'us';
      if (key === 'state' || key === 'country') recipientState.value = '';
      renderView();
    });
  }
  byId('clear-context').addEventListener('click', () => {
    Object.assign(scope, { focus: '', country: '', state: '', city: '' });
    stateData.year = latestFiling;
    stateData.awardsYear = awardYears.at(-1);
    recipientState.value = '';
    renderView();
  });
  byId('topic-buttons').addEventListener('click', (event) => {
    const button = event.target.closest('[data-topic]');
    if (!button) return;
    scope.focus = scope.focus === button.dataset.topic ? '' : button.dataset.topic;
    renderView();
    byId('topic-buttons').querySelector(`[data-topic="${button.dataset.topic}"]`).focus({ preventScroll: true });
  });
  byId('clear-issue').addEventListener('click', () => {
    scope.focus = '';
    renderView();
    byId('topic-buttons').querySelector('button')?.focus();
  });
  byId('partner-search').addEventListener('input', renderCoInvestment);
  byId('partner-type').addEventListener('change', renderCoInvestment);
  byId('partner-grid').addEventListener('click', (event) => {
    const button = event.target.closest('[data-partner]');
    if (!button) return;
    selectedPartner = button.dataset.partner;
    renderCoInvestment();
    byId('partner-grid').querySelector(`[data-partner="${selectedPartner}"]`)?.focus({ preventScroll: true });
  });
  for (const button of document.querySelectorAll('[data-source]')) button.addEventListener('click', () => {
    sourceCategory = button.dataset.source;
    renderSources();
  });
  byId('annual-trend').addEventListener('click', (event) => {
    const bar = event.target.closest('[data-chart-year]');
    if (!bar) return;
    stateData.year = Number(bar.dataset.chartYear);
    renderView();
    byId('annual-trend').querySelector(`[data-chart-year="${stateData.year}"]`).focus({ preventScroll: true });
  });
  awardSearch.addEventListener('input', renderAwardResults);
  awardCategory.addEventListener('change', renderAwardResults);
  recipientSearch.addEventListener('input', renderRecipientResults);
  recipientState.addEventListener('change', renderRecipientResults);
  byId('recipient-sort').addEventListener('change', renderRecipientResults);
  byId('reset-recipient-filters').addEventListener('click', () => {
    recipientSearch.value = '';
    recipientState.value = '';
    byId('recipient-sort').value = 'capital';
    renderRecipientResults();
    recipientSearch.focus({ preventScroll: true });
  });
  for (const element of [byId('state-map'), byId('state-rank')]) {
    element.addEventListener('click', (event) => {
      const button = event.target.closest('[data-map-state]');
      if (!button) return;
      const state = button.dataset.mapState;
      recipientState.value = recipientState.value === state ? '' : state;
      renderRecipientResults();
    });
  }
  byId('clear-state').addEventListener('click', () => {
    recipientState.value = '';
    renderRecipientResults();
    recipientState.focus({ preventScroll: true });
  });
  byId('export-awards').addEventListener('click', () => {
    const cohort = awardYear();
    const records = currentAwards().map((row) => ({ ...row, year: cohort.year, sourceUrl: cohort.sourceUrl }));
    downloadCSV(`MRA-Research-Awards-${cohort.year}`, [['Award year', 'year'], ['Project', 'title'], ['Investigator', 'investigator'], ['Institution', 'institution'], ['Award type', 'category'], ['Announcement URL', 'sourceUrl']], records);
  });
  byId('export-recipients').addEventListener('click', () => {
    const filing = currentFiling();
    const records = currentRecipients().map((row) => ({ ...row, year: filing.year, sourceUrl: filing.officialPdfUrl || filing.sourceUrl }));
    downloadCSV(`MRA-Domestic-Grant-Recipients-${filing.year}`, [['Fiscal year', 'year'], ['Recipient', 'name'], ['EIN', 'ein'], ['City', 'city'], ['State', 'state'], ['Purpose', 'purpose'], ['Cash grant (USD)', 'amount'], ['Filing URL', 'sourceUrl']], records);
  });
  byId('export-foreign').addEventListener('click', () => downloadCSV(`MRA-International-Grants-${stateData.year}`, [['Fiscal year', 'year'], ['Region', 'region'], ['Purpose', 'purpose'], ['Grant (USD)', 'amount'], ['Filing URL', 'sourceUrl']], foreignRows()));
  byId('export-financials').addEventListener('click', () => downloadCSV('MRA-Form-990-Financials', [['Fiscal year', 'year'], ...financialFields, ['Filing URL', 'sourceUrl']], financials));
  byId('export-ledger').addEventListener('click', () => downloadCSV('MRA-Grant-Reconciliation', [['Fiscal year', 'year'], ['Named U.S. rows', 'rows'], ['U.S. cash grants (USD)', 'domestic'], ['Foreign grants (USD)', 'foreign'], ['Total grants (USD)', 'total'], ['Matches Part IX', 'reconciled'], ['Filing URL', 'source']], filingCoverage()));
  byId('print').addEventListener('click', () => window.print());
  byId('footer-print').addEventListener('click', () => window.print());
  byId('print-report').addEventListener('click', () => window.print());
  byId('export-insights').addEventListener('click', () => window.print());
  byId('theme-toggle').addEventListener('click', () => {
    const enabled = document.body.classList.toggle('workspace-dark');
    byId('theme-toggle').setAttribute('aria-pressed', String(enabled));
  });
  window.addEventListener('hashchange', route);
  window.addEventListener('load', () => {
    if (window.location.hash === '#main') return;
    window.requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  }, { once: true });
  route();
})();
