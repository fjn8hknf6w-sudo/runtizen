// 홈 화면: 필터·검색·카드 목록. 접수 상태와 D-day는 방문 시점(한국 날짜) 기준으로 다시 계산합니다.
import { DEFAULT_FILTER, filterRaces, listHTML, summary, todayKST } from './shared.js';

const races = JSON.parse(document.getElementById('race-data').textContent);
const today = todayKST();
const st = { ...DEFAULT_FILTER };
const sel = document.getElementById('region');
const q = document.getElementById('q');

function render() {
  const rows = filterRaces(races, st, today);
  document.getElementById('count').textContent = `${rows.length}개 대회 · 가까운 날짜순`;
  document.getElementById('list').innerHTML = listHTML(rows, today);
  document.querySelectorAll('.chip').forEach(b => b.setAttribute('aria-pressed', String(st[b.dataset.k] === b.dataset.v)));
  sel.value = st.region;
}

document.querySelector('.filters').addEventListener('click', e => {
  const b = e.target.closest('.chip');
  if (!b) return;
  st[b.dataset.k] = b.dataset.v;
  render();
});
sel.addEventListener('change', () => { st.region = sel.value; render(); });
q.addEventListener('input', () => { st.q = q.value; render(); });
document.getElementById('reset').addEventListener('click', () => { Object.assign(st, DEFAULT_FILTER); q.value = ''; render(); });
document.getElementById('list').addEventListener('click', e => {
  if (e.target.closest('a')) return;
  const a = e.target.closest('.race');
  if (a) location.href = a.dataset.href;
});

document.getElementById('sum').innerHTML = summary(races, today);
render();
