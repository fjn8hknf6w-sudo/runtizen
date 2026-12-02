// data/races.json → dist/ 정적 사이트 생성
// 실행: npm run build
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as S from './shared.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'dist');
const DATA_FILE = path.join(ROOT, 'data', 'races.json');
const SITE_NAME = '런티즌';
const SITE = (
  process.env.SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? 'https://' + process.env.VERCEL_PROJECT_PRODUCTION_URL : 'http://localhost:4173')
).replace(/\/+$/, '');

const { esc } = S;

// ---------- 1. 데이터 읽기 + 검사 ----------
let data;
try {
  data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
} catch (e) {
  fail([`data/races.json 을 읽을 수 없습니다: ${e.message}`]);
}
validate(data);
const races = [...data.races].sort((a, b) => a.date.localeCompare(b.date));
const today = S.todayKST();

function fail(errs) {
  console.error('\n✖ 빌드 중단 — 대회 데이터에 문제가 있습니다:\n');
  errs.forEach(e => console.error('  - ' + e));
  console.error('\n(빌드가 실패하면 Vercel은 이전 배포를 그대로 유지합니다.)\n');
  process.exit(1);
}

function validate(d) {
  const errs = [];
  const isDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + 'T00:00:00Z'));
  const isTime = s => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
  const isText = s => typeof s === 'string' && s.trim() !== '';
  const isUrl = s => s === null || (typeof s === 'string' && /^https?:\/\/\S+$/.test(s));
  if (!d || !Array.isArray(d.races)) fail(['최상위에 "races" 배열이 없습니다.']);
  if (d.updated !== undefined && !isDate(d.updated)) errs.push('"updated"는 YYYY-MM-DD 형식이어야 합니다.');
  const ids = new Set();
  d.races.forEach((r, i) => {
    const at = `races[${i}] (${(r && (r.id || r.name)) || '이름 없음'})`;
    const bad = msg => errs.push(`${at}: ${msg}`);
    if (!r || typeof r !== 'object') return bad('대회 항목이 객체가 아닙니다.');
    if (typeof r.id !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(r.id)) bad('id는 영문 소문자·숫자·하이픈만 쓸 수 있습니다 (예: 2027-03-21-hanuri-marathon).');
    else if (ids.has(r.id)) bad(`id "${r.id}"가 중복됩니다.`);
    else ids.add(r.id);
    for (const k of ['name', 'sido', 'city', 'permit', 'area']) if (!isText(r[k])) bad(`"${k}"가 비어 있습니다.`);
    if (!isDate(r.date)) bad('"date"는 YYYY-MM-DD 형식이어야 합니다.');
    if (!r.reg || !isDate(r.reg.start) || !isDate(r.reg.end)) bad('"reg.start"/"reg.end"는 YYYY-MM-DD 형식이어야 합니다.');
    else if (r.reg.start > r.reg.end) bad('접수 시작일이 마감일보다 늦습니다.');
    if (!(r.org in S.ORG)) bad(`"org"는 ${Object.keys(S.ORG).join(' / ')} 중 하나여야 합니다.`);
    if (!(r.ctl in S.CTL)) bad(`"ctl"은 ${Object.keys(S.CTL).join(' / ')} 중 하나여야 합니다.`);
    const noTime = r.ctl === 'unknown' && r.from == null && r.to == null;
    if (!noTime && (!isTime(r.from) || !isTime(r.to))) bad('"from"/"to"는 HH:MM 형식이어야 합니다 (ctl이 unknown일 때만 둘 다 null 가능).');
    else if (!noTime && r.from >= r.to) bad('통제 시작 시각이 종료 시각보다 늦습니다.');
    if (r.status != null && !['scheduled', 'canceled'].includes(r.status)) bad('"status"는 scheduled / canceled 중 하나여야 합니다.');
    if (r.notes != null && !isText(r.notes)) bad('"notes"는 글자 또는 null이어야 합니다.');
    if (r.start_time != null && !isTime(r.start_time)) bad('"start_time"은 HH:MM 형식 또는 null이어야 합니다.');
    if (!Array.isArray(r.events) || !r.events.length) bad('"events"(종목·참가비)가 비어 있습니다.');
    else r.events.forEach((e, j) => {
      if (!isText(e && e.name)) bad(`events[${j}].name이 비어 있습니다.`);
      if (!(e && (e.fee === null || (Number.isInteger(e.fee) && e.fee >= 0)))) bad(`events[${j}].fee는 0 이상의 정수 또는 null이어야 합니다.`);
    });
    if (!Array.isArray(r.segments)) bad('"segments"는 배열이어야 합니다 (통제 없으면 []).');
    else r.segments.forEach((g, j) => {
      if (!g || !['full', 'partial'].includes(g.ctl)) bad(`segments[${j}].ctl은 full / partial 중 하나여야 합니다.`);
      if (!isText(g && g.label) || !isText(g && g.time)) bad(`segments[${j}]의 label·time이 비어 있습니다.`);
    });
    if (!isUrl(r.apply_url ?? null)) bad('"apply_url"은 http(s) 주소 또는 null이어야 합니다.');
    if (!isUrl(r.guide_url ?? null)) bad('"guide_url"은 http(s) 주소 또는 null이어야 합니다.');
    if (!Array.isArray(r.course_images)) bad('"course_images"는 배열이어야 합니다 (없으면 []).');
    else r.course_images.forEach((c, j) => {
      const img = c && c.src;
      if (!isText(c && c.label)) bad(`course_images[${j}].label이 비어 있습니다.`);
      if (typeof img === 'string' && img.startsWith('/')) {
        if (!fs.existsSync(path.join(ROOT, 'public', img))) bad(`코스 이미지 파일 public${img}이 없습니다.`);
      } else if (!img || !isUrl(img)) bad(`course_images[${j}].src는 /로 시작하는 경로 또는 http(s) 주소여야 합니다.`);
      if (c && c.source_url != null && !isUrl(c.source_url)) bad(`course_images[${j}].source_url은 http(s) 주소여야 합니다.`);
    });
    if (!r.source || !isText(r.source.name) || !isDate(r.source.checked) || !isUrl(r.source.url ?? null))
      bad('"source"에 name, checked(YYYY-MM-DD), url(http(s) 또는 null)이 필요합니다.');
  });
  if (errs.length) fail(errs);
}

// ---------- 2. 공통 레이아웃 ----------
const abs = p => (/^https?:\/\//.test(p) ? p : SITE + p);
const jsonScript = (obj, attrs) => `<script ${attrs}>${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;

function page({ title, desc, url, head = '', body, bodyAttrs = '', script = '' }) {
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${data.sample ? '<meta name="robots" content="noindex">\n' : ''}<link rel="canonical" href="${esc(abs(url))}">
<meta property="og:site_name" content="${SITE_NAME}">
<meta property="og:locale" content="ko_KR">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(abs(url))}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Gothic+A1:wght@400;600;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/styles.css">
${head}</head>
<body${bodyAttrs}>
${data.sample ? '<p class="sample-note">시범 운영 중입니다. 일부 대회는 예시 데이터이며, 참가 전 반드시 공식 홈페이지에서 다시 확인하세요.</p>\n' : ''}${body}
<footer class="band">
  <div class="wrap">
    <p>통제 정보는 각 대회 요강, 지자체 공지, 경찰 교통통제 안내를 기준으로 하며 대회마다 확인일을 표시합니다.</p>
    <p>실제 통제 구간과 시간은 현장 사정에 따라 바뀔 수 있습니다.${data.updated ? ` · 데이터 갱신 ${S.full(data.updated)}` : ''}</p>
  </div>
</footer>
${script}</body>
</html>
`;
}

// ---------- 3. 홈 ----------
function homePage() {
  const chips = (key, opts) =>
    opts.map(([v, t]) => `<button type="button" class="chip" data-k="${key}" data-v="${v}" aria-pressed="${S.DEFAULT_FILTER[key] === v}">${esc(t)}</button>`).join('');
  const regions = ['전체', ...new Set(races.map(r => r.sido))];
  const rows = S.filterRaces(races, S.DEFAULT_FILTER, today);
  const lite = races.map(({ id, name, date, start_time, status, sido, city, org, ctl, from, to, events, reg }) =>
    ({ id, name, date, start_time, status, sido, city, org, ctl, from, to, events: events.map(e => ({ name: e.name })), reg }));
  const body = `<header class="band">
  <div class="wrap top">
    <div>
      <h1>이번 주말, 어느 길이 막힐까</h1>
      <p class="lead">전국 마라톤 대회를 주최·허가 주체, 차도 통제 방식, 통제 시간, 지역별로 모았습니다. 달리는 사람에게는 접수 현황을, 시민에게는 통제 정보를 알려드립니다.</p>
    </div>
    <div class="sum" id="sum">${S.summary(races, today)}</div>
  </div>
</header>

<div class="bar band">
  <div class="wrap filters">
    <div class="grp"><span>지역</span><select id="region" aria-label="지역">${regions.map(s => `<option>${esc(s)}</option>`).join('')}</select></div>
    <div class="grp" id="g-ctl"><span>차도 통제</span>${chips('ctl', [['all', '전체'], ['full', '전면'], ['partial', '일부 차로'], ['none', '통제 없음']])}</div>
    <div class="grp" id="g-org"><span>주최</span>${chips('org', [['all', '전체'], ['gov', '지자체'], ['sport', '체육단체'], ['private', '민간']])}</div>
    <div class="grp" id="g-st"><span>접수</span>${chips('st', [['active', '예정·진행'], ['open', '접수 중'], ['soon', '접수 예정'], ['all', '지난 대회 포함']])}</div>
    <div class="grp"><input type="search" id="q" placeholder="대회명·도시 검색" aria-label="검색"><button class="reset" id="reset" type="button">초기화</button></div>
  </div>
</div>

<main class="band">
  <div class="wrap">
    <div class="legend"><span><i style="background:var(--full)"></i>전면 차도 통제</span><span><i style="background:var(--part)"></i>일부 차로 통제</span><span><i style="background:var(--none)"></i>차도 통제 없음(공원·하천로 등)</span><span>막대 = 교통 통제 시간</span></div>
    <p class="count" id="count">${rows.length}개 대회 · 가까운 날짜순</p>
    <div class="list" id="list">${S.listHTML(rows, today)}</div>
  </div>
</main>`;
  return page({
    title: `${SITE_NAME} — 마라톤 대회 접수·교통통제 정보`,
    desc: '전국 마라톤 대회의 접수 기간, 참가비, 차도 통제 구간과 시간을 한곳에서 확인하세요.',
    url: '/',
    body,
    script: jsonScript(lite, 'type="application/json" id="race-data"') + '\n<script type="module" src="/assets/home.js"></script>\n',
  });
}

// ---------- 4. 대회 상세 ----------
function racePage(r) {
  const s = S.status(r, today), n = S.ddays(r.date, today), ctl = S.CTL[r.ctl], ap = S.applyInfo(r, s);
  const url = `/races/${r.id}/`;
  const ctlWord = r.ctl === 'none' ? '행사' : '통제';
  const span = S.hasTime(r) ? `${esc(r.from)}–${esc(r.to)}` : '확인 중';
  const link = (href, text) => `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(text)} ↗</a>`;

  const imgs = r.course_images;
  const course = imgs.length
    ? imgs.map(c => `<figure class="course"><a href="${esc(c.src)}" target="_blank" rel="noopener"><img src="${esc(c.src)}" alt="${esc(r.name)} ${esc(c.label)} 공식 코스도" decoding="async"></a><figcaption>${esc(c.label)} · 공식 코스 이미지${c.source_url ? ` · 출처 <a href="${esc(c.source_url)}" target="_blank" rel="noopener">대회 홈페이지 ↗</a>` : ''}</figcaption></figure>`).join('')
    : `<div class="course"><p class="ph">공식 코스 이미지가 아직 등록되지 않았습니다.</p></div>`;
  const guide = r.guide_url
    ? `<div class="guide"><span>코스·통제 내용의 원문</span>${link(r.guide_url, '대회 요강 원문 보기')}</div>`
    : `<div class="guide"><span>대회 요강 원문 링크를 확인 중입니다.</span></div>`;

  const segs = r.segments.length
    ? r.segments.map((g, i) => `<li><span class="num" style="background:${g.ctl === 'full' ? 'var(--full)' : 'var(--part)'}">${i + 1}</span><div>${esc(g.label)}<small>${S.CTL[g.ctl].t}${g.detail ? ' · ' + esc(g.detail) : ''}</small></div><span class="t">${esc(g.time)}</span></li>`).join('')
    : `<li><span class="num" style="background:var(--none)">–</span><div>${ctl.t}<small>${esc(r.area)}</small></div><span class="t">${span}</span></li>`;

  const source = r.source.url ? link(r.source.url, r.source.name) : esc(r.source.name);

  const body = `<header class="band">
  <div class="wrap">
    <a class="back" href="/">← 대회 목록</a>
    <h1>${esc(r.name)}</h1>
    <div class="dmeta"><span>${S.full(r.date)} (${S.weekday(r.date)})<span id="d-dday">${n > 0 ? ` · D-${n}` : n === 0 ? ' · 오늘' : ''}</span></span><span>${esc(r.sido)} ${esc(r.city)}</span><span>${ctl.t}</span><span class="st ${s}" id="d-st">${S.ST[s]}</span></div>
  </div>
</header>
<main class="band">
  <div class="wrap">
    ${r.status === 'canceled' ? `<p class="notice"><b>이 대회는 취소되었습니다.</b> 주최 측 공지를 기준으로 표시합니다.</p>` : ''}${r.notes ? `<p class="notice">${esc(r.notes)}</p>` : ''}
    <div class="dgrid">
      <section class="mapbox" aria-label="코스">
        ${course}
        ${guide}
      </section>
      <div>
        <section class="panel">
          <h2 class="sec">참가비</h2>
          <table><thead><tr><th>종목</th><th style="text-align:right">참가비</th></tr></thead><tbody>${r.events.map(e => `<tr><td>${esc(e.name)}</td><td class="n">${S.won(e.fee)}</td></tr>`).join('')}</tbody></table>
          <div class="reg"><span>접수 기간</span><b>${S.full(r.reg.start)} – ${S.md(r.reg.end)}</b></div>
          <a class="apply" id="d-apply" role="button"${ap.on ? ` href="${esc(r.apply_url)}" target="_blank" rel="noopener"` : ''} aria-disabled="${!ap.on}">${esc(ap.label)}</a>
          <p class="note">신청 버튼은 접수 기간에만 열리며, 대회 공식 신청 페이지가 새 창으로 열립니다. 신청과 결제는 공식 사이트에서 진행됩니다.</p>
        </section>
      </div>
    </div>
    <div class="below">
      <section>
        <h2 class="sec">교통 통제 구간과 시간</h2>
        <ul class="segs">${segs}</ul>
      </section>
      <section class="panel">
        <h2 class="sec">대회 정보</h2>
        <dl>
          <dt>주최 유형</dt><dd>${S.ORG[r.org]}</dd>
          <dt>허가·관리</dt><dd>${esc(r.permit)}</dd>
          <dt>종목</dt><dd>${esc(S.courses(r).join(', '))}</dd>
${r.start_time ? `          <dt>출발 시각</dt><dd>${esc(r.start_time)}</dd>
` : ''}${r.venue ? `          <dt>출발·도착 장소</dt><dd>${esc(r.venue)}</dd>
` : ''}${r.organizer ? `          <dt>주최</dt><dd>${esc(r.organizer)}</dd>
` : ''}          <dt>전체 ${ctlWord} 시간</dt><dd>${span}</dd>
          <dt>통제 범위</dt><dd>${esc(r.area)}</dd>
          <dt>출처</dt><dd>${source}</dd>
          <dt>확인일</dt><dd>${S.full(r.source.checked)}</dd>
        </dl>
      </section>
    </div>
  </div>
</main>`;

  const desc = `${S.full(r.date)}(${S.weekday(r.date)}) ${r.sido} ${r.city}에서 열리는 ${r.name}. 종목 ${S.courses(r).join('·')}, 접수 ${S.md(r.reg.start)}–${S.md(r.reg.end)}. ${ctl.t}${S.hasTime(r) ? ` ${r.from}–${r.to}` : ''}.`;
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'SportsEvent',
    name: r.name,
    startDate: r.date,
    eventStatus: r.status === 'canceled' ? 'https://schema.org/EventCancelled' : 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    sport: 'Running',
    description: desc,
    url: abs(url),
    location: { '@type': 'Place', name: `${r.sido} ${r.city}`, address: { '@type': 'PostalAddress', addressRegion: r.sido, addressLocality: r.city, addressCountry: 'KR' } },
    ...(imgs.length ? { image: imgs.map(c => abs(c.src)) } : {}),
    ...(r.start_time ? { startDate: `${r.date}T${r.start_time}:00+09:00` } : {}),
    offers: r.events.filter(e => e.fee != null).map(e => ({
      '@type': 'Offer', name: e.name, price: e.fee, priceCurrency: 'KRW', validFrom: r.reg.start,
      ...(r.apply_url ? { url: r.apply_url } : {}),
    })),
  };
  const head = (imgs.length ? `<meta property="og:image" content="${esc(abs(imgs[0].src))}">\n` : '') +
    '<meta property="og:type" content="article">\n' + jsonScript(ld, 'type="application/ld+json"') + '\n';
  const bodyAttrs = ` data-date="${r.date}"${r.status ? ` data-status="${r.status}"` : ''} data-reg-start="${r.reg.start}" data-reg-end="${r.reg.end}"${r.apply_url ? ` data-apply="${esc(r.apply_url)}"` : ''}`;
  return page({
    title: `${r.name} (${S.full(r.date)}) 접수·교통통제 | ${SITE_NAME}`,
    desc, url, head, body, bodyAttrs,
    script: '<script type="module" src="/assets/race.js"></script>\n',
  });
}

function notFound() {
  return page({
    title: `페이지를 찾을 수 없습니다 | ${SITE_NAME}`,
    desc: '요청한 페이지가 없습니다.',
    url: '/404.html',
    body: `<main class="band"><div class="wrap"><h1>페이지를 찾을 수 없습니다</h1><p>대회가 끝나 목록에서 빠졌거나 주소가 바뀌었을 수 있습니다.</p><p><a href="/">← 대회 목록으로</a></p></div></main>`,
  });
}

// ---------- 5. 파일 쓰기 ----------
const write = (rel, content) => {
  const f = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, content);
};

fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(path.join(ROOT, 'public'), OUT, { recursive: true });
fs.mkdirSync(path.join(OUT, 'assets'), { recursive: true });
for (const f of ['styles.css', 'shared.js', 'home.js', 'race.js']) fs.copyFileSync(path.join(ROOT, 'src', f), path.join(OUT, 'assets', f));

write('index.html', homePage());
races.forEach(r => write(`races/${r.id}/index.html`, racePage(r)));
write('404.html', notFound());

const lastmod = r => (r.source.checked > (data.updated || '') ? r.source.checked : data.updated || r.source.checked);
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${SITE}/</loc>${data.updated ? `<lastmod>${data.updated}</lastmod>` : ''}</url>
${races.map(r => `  <url><loc>${SITE}/races/${r.id}/</loc><lastmod>${lastmod(r)}</lastmod></url>`).join('\n')}
</urlset>
`);
write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);

console.log(`✔ ${races.length}개 대회 페이지 생성 → dist/  (사이트 주소: ${SITE}${data.sample ? ', 예시 데이터라 검색 노출 차단(noindex)' : ''})`);
