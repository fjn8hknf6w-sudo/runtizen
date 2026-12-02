// 대회 상세: 페이지는 빌드 때 만들어지므로, 접수 상태·D-day·신청 버튼만 방문 시점 기준으로 갱신합니다.
import { ST, applyInfo, ddays, status, todayKST } from './shared.js';

const b = document.body.dataset;
const r = { date: b.date, status: b.status, reg: { start: b.regStart, end: b.regEnd }, apply_url: b.apply || null };
const today = todayKST();
const s = status(r, today);

const badge = document.getElementById('d-st');
badge.className = 'st ' + s;
badge.textContent = ST[s];

const n = ddays(r.date, today);
document.getElementById('d-dday').textContent = n > 0 ? ` · D-${n}` : n === 0 ? ' · 오늘' : '';

const ap = document.getElementById('d-apply');
const info = applyInfo(r, s);
ap.textContent = info.label;
ap.setAttribute('aria-disabled', String(!info.on));
if (info.on) {
  ap.href = r.apply_url;
  ap.target = '_blank';
  ap.rel = 'noopener';
} else {
  ap.removeAttribute('href');
}
