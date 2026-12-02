// 빌드(Node)와 브라우저가 함께 쓰는 함수들. DOM에 의존하지 않습니다.

export const CTL = {
  full: { t: '전면 차도 통제', c: 'var(--full)' },
  partial: { t: '일부 차로 통제', c: 'var(--part)' },
  none: { t: '차도 통제 없음', c: 'var(--none)' },
  unknown: { t: '통제 정보 확인 중', c: 'var(--mut)' },
};
export const hasTime = r => !!(r.from && r.to);
export const ORG = { gov: '지자체 주최', sport: '체육단체 주최', private: '민간 주최' };
export const ST = { soon: '접수 예정', open: '접수 중', closed: '접수 마감', done: '대회 종료', canceled: '대회 취소' };
export const DAY = ['일', '월', '화', '수', '목', '금', '토'];

export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// 서버(UTC)와 방문자 기기 시간대와 상관없이 '한국 날짜' 기준으로 계산합니다.
export const todayKST = (now = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
const dnum = s => Date.parse(s + 'T00:00:00Z') / 864e5;
export const ddays = (s, today) => Math.round(dnum(s) - dnum(today));
export const weekday = s => DAY[new Date(s + 'T00:00:00Z').getUTCDay()];
export const md = s => `${+s.slice(5, 7)}.${s.slice(8, 10)}`;
export const full = s => `${s.slice(0, 4)}.${md(s)}`;
export const won = n => (n == null ? '미정' : n.toLocaleString('ko-KR') + '원');
export const courses = r => r.events.map(e => e.name);

export function status(r, today) {
  if (r.status === 'canceled') return 'canceled';
  if (r.date < today) return 'done';
  if (today < r.reg.start) return 'soon';
  if (today <= r.reg.end) return 'open';
  return 'closed';
}

export function applyInfo(r, s) {
  if (s === 'open' && r.apply_url) return { on: true, label: '참가 신청 사이트로 이동 ↗' };
  if (s === 'open') return { on: false, label: '신청 링크 확인 중' };
  if (s === 'canceled') return { on: false, label: '대회가 취소되었습니다' };
  if (s === 'soon') return { on: false, label: `${md(r.reg.start)} 접수 시작` };
  return { on: false, label: '접수가 끝났습니다' };
}

const H0 = 5, H1 = 21;
export const pct = t => {
  const [h, m] = t.split(':').map(Number);
  return Math.min(100, Math.max(0, ((h + m / 60 - H0) / (H1 - H0)) * 100));
};

export const DEFAULT_FILTER = { region: '전체', ctl: 'all', org: 'all', st: 'active', q: '' };

export function filterRaces(races, f, today) {
  const q = f.q.trim().toLowerCase();
  return races
    .filter(r => {
      const s = status(r, today);
      if (f.region !== '전체' && r.sido !== f.region) return false;
      if (f.ctl !== 'all' && r.ctl !== f.ctl) return false;
      if (f.org !== 'all' && r.org !== f.org) return false;
      if (f.st === 'active' && (s === 'done' || (s === 'canceled' && r.date < today))) return false;
      if ((f.st === 'open' || f.st === 'soon') && s !== f.st) return false;
      if (q && !(r.name + r.sido + r.city).toLowerCase().includes(q)) return false;
      return true;
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function summary(races, today) {
  const fut = races.filter(r => { const n = ddays(r.date, today); return r.status !== 'canceled' && n >= 0 && n <= 31; });
  const road = fut.filter(r => r.ctl === 'full' || r.ctl === 'partial').length;
  const open = races.filter(r => status(r, today) === 'open').length;
  return `<div><b>${fut.length}</b><span>한 달 안에 열리는 대회</span></div><div><b>${road}</b><span>그중 차도를 막는 대회</span></div><div><b>${open}</b><span>지금 접수 중</span></div>`;
}

export function card(r, today) {
  const s = status(r, today), c = CTL[r.ctl], n = ddays(r.date, today);
  const ticks = [6, 9, 12, 15, 18].map(h => `<span class="tick" style="left:${pct(h + ':00').toFixed(2)}%">${h}시</span>`).join('');
  const dl = n >= 0 ? (n === 0 ? '오늘' : `D-${n}`) : '';
  const href = `/races/${r.id}/`;
  const l = hasTime(r) ? pct(r.from) : 0, w = hasTime(r) ? pct(r.to) - l : 0;
  return `<article class="race${s === 'done' || s === 'canceled' ? ' done' : ''}" style="--c:${c.c}" data-href="${href}">
  <div class="date"><b>${md(r.date)}</b><span>${weekday(r.date)}요일 ${dl}</span></div>
  <div>
    <h2 class="name"><a href="${href}">${esc(r.name)}</a></h2>
    <p class="meta">${esc(r.sido)} ${esc(r.city)} · ${esc(courses(r).join(' / '))}</p>
    <div class="tags"><span class="tag ctl">${c.t}</span><span class="tag">${ORG[r.org]}</span></div>
    <div class="ruler" aria-hidden="true"><div class="track"></div>${hasTime(r) ? `<div class="win" style="left:${l.toFixed(2)}%;width:${w.toFixed(2)}%"></div>` : ''}${ticks}</div>
    <p class="wl">${hasTime(r) ? `${r.ctl === 'none' ? '행사 시간' : '통제 시간'} <b>${esc(r.from)}–${esc(r.to)}</b>` : `통제 시간 <b>확인 중</b>`}${r.start_time ? ` · 출발 <b>${esc(r.start_time)}</b>` : ''}</p>
  </div>
  <div class="side"><span class="st ${s}">${ST[s]}</span><small>접수 ${md(r.reg.start)}–${md(r.reg.end)}</small><a class="more" href="${href}">참가비·코스 지도 →</a></div>
</article>`;
}

export function listHTML(rows, today) {
  return rows.length
    ? rows.map(r => card(r, today)).join('')
    : '<div class="empty">조건에 맞는 대회가 없습니다. 필터를 조정해 보세요.</div>';
}
