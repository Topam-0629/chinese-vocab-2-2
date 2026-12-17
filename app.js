(() => {
'use strict';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = a => a[Math.random() * a.length | 0];

// ---------- 데이터 ----------
const CH = window.VOCAB.chapters;
const ALL = [];
CH.forEach(c => c.words.forEach((w, i) => { w.c = c.id; w.id = c.id + ':' + w.h; w.cc = c.color; w.i = i; ALL.push(w); }));
const byId = Object.fromEntries(ALL.map(w => [w.id, w]));
const chOf = id => CH.find(c => c.id === id);
const plain = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ü/g, 'v').replace(/[\s'·-]/g, '').toLowerCase();
ALL.forEach(w => { w.key = (w.h + ' ' + plain(w.p) + ' ' + (w.p || '').toLowerCase() + ' ' + w.m).toLowerCase(); });

// ---------- 프로필 ----------
const COLORS = ['#d4ff3a', '#ff7a59', '#4fd1ff', '#c38bff', '#ffd23f', '#ff5fa2', '#3cffb4'];
let store; try { store = window.localStorage; store.getItem('x'); } catch { const m = {}; store = { getItem: k => k in m ? m[k] : null, setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; } }; }
const LS = { get: (k, d) => { try { return JSON.parse(store.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => { try { store.setItem(k, JSON.stringify(v)); } catch {} } };
let profiles = LS.get('dc_profiles', []);
let me = null, D = null;
const blank = () => ({ known: {}, star: {}, py: {}, wrong: {}, hist: [], num: { right: 0, total: 0 } });
const save = () => { if (me) LS.set('dc_data_' + me.id, D); };
const avatar = p => {
  const init = esc((p.name || '?').trim().slice(0, 1).toUpperCase());
  const img = p.gh ? `<img src="https://github.com/${encodeURIComponent(p.gh)}.png?size=160" alt="" onerror="this.remove()">` : '';
  return `<span class="avatar" style="--pc:${p.color}">${init}${img}</span>`;
};
const avatarFix = () => $$('.avatar img').forEach(i => { i.style.position = 'absolute'; i.parentElement.style.position = 'relative'; i.style.inset = 0; });

function renderGate() {
  const g = $('#profileGrid');
  g.innerHTML = profiles.map(p => {
    const d = LS.get('dc_data_' + p.id, blank());
    const k = Object.keys(d.known).filter(id => byId[id]).length;
    return `<button class="pcard" data-id="${p.id}" style="--pc:${p.color}"><span class="del" data-del="${p.id}" title="삭제">×</span>${avatar(p)}<span class="pname">${esc(p.name)}</span><span class="pmeta">${k} / ${ALL.length} 외움${p.gh ? ' · @' + esc(p.gh) : ''}</span></button>`;
  }).join('') + `<button class="pcard add" id="addProfile"><span class="avatar">+</span><span class="pname">새 프로필</span><span class="pmeta">닉네임만 있으면 돼요</span></button>`;
  avatarFix();
}
$('#profileGrid').addEventListener('click', e => {
  const del = e.target.closest('[data-del]');
  if (del) {
    e.stopPropagation();
    const p = profiles.find(x => x.id === del.dataset.del);
    if (p && confirm(`'${p.name}' 프로필과 기록을 지울까요?`)) {
      profiles = profiles.filter(x => x !== p); LS.set('dc_profiles', profiles); store.removeItem('dc_data_' + p.id); renderGate();
    }
    return;
  }
  if (e.target.closest('#addProfile')) return openProfileDlg();
  const c = e.target.closest('.pcard'); if (c) login(c.dataset.id);
});
let pickColor = COLORS[0];
function openProfileDlg() {
  pickColor = COLORS[profiles.length % COLORS.length];
  $('#swatches').innerHTML = COLORS.map(c => `<button type="button" data-c="${c}" style="background:${c}" class="${c === pickColor ? 'on' : ''}"></button>`).join('');
  $('#profileForm').reset(); $('#profileDlg').showModal();
}
$('#swatches').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; pickColor = b.dataset.c; $$('#swatches button').forEach(x => x.classList.toggle('on', x === b)); });
$('#profileCancel').onclick = () => $('#profileDlg').close();
$('#profileForm').addEventListener('submit', e => {
  const f = new FormData(e.target);
  const name = String(f.get('name')).trim(); if (!name) return;
  const gh = String(f.get('gh') || '').trim().replace(/^@/, '').replace(/[^A-Za-z0-9-]/g, '');
  const p = { id: Date.now().toString(36), name, gh, color: pickColor };
  profiles.push(p); LS.set('dc_profiles', profiles); login(p.id);
});
function login(id) {
  me = profiles.find(p => p.id === id); if (!me) return;
  D = Object.assign(blank(), LS.get('dc_data_' + id, {}));
  // 중복 정리로 사라진 단어의 기록을 남은 단어로 옮기기
  const AL = window.VOCAB.alias || {};
  ['known', 'star', 'py', 'wrong'].forEach(k => Object.keys(D[k] || {}).forEach(old => { const nw = AL[old]; if (!nw) return; if (k === 'wrong') D.wrong[nw] = (D.wrong[nw] || 0) + D.wrong[old]; else D[k][nw] = 1; delete D[k][old]; }));
  Object.values(D.cyc || {}).forEach(S => ['base', 'ids', 'ok', 'no'].forEach(k => { if (S[k]) S[k] = [...new Set(S[k].map(x => AL[x] || x))]; }));
  LS.set('dc_last', id);
  $('#gate').hidden = true; $('#app').hidden = false;
  $('#meChip').innerHTML = avatar(me) + `<span class="nm">${esc(me.name)}</span>`; avatarFix();
  go('list');
}
function logout() { me = null; $('#app').hidden = true; $('#gate').hidden = false; renderGate(); }
$('#meChip').onclick = () => go('me');
$('#switchProfile').onclick = logout;
$('#logoHome').onclick = e => { e.preventDefault(); go('list'); };

// ---------- 공통 ----------
let toastT;
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 1600); };
let zhVoice = null;
const loadVoice = () => { zhVoice = speechSynthesis.getVoices().find(v => /zh[-_]CN/i.test(v.lang)) || speechSynthesis.getVoices().find(v => /^zh/i.test(v.lang)) || null; };
if ('speechSynthesis' in window) { loadVoice(); speechSynthesis.onvoiceschanged = loadVoice; }
const say = t => { if (!('speechSynthesis' in window)) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t.replace(/[…\.]{2,}|…/g, ' ')); u.lang = 'zh-CN'; u.rate = .85; if (zhVoice) u.voice = zhVoice; speechSynthesis.speak(u); };
const setSeg = (sel, v) => $$(sel + ' button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
const segVal = sel => $(sel + ' button.on')?.dataset.v;
$$('.seg').forEach(s => s.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; s.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); s.dispatchEvent(new Event('change')); }));

function chipsHTML(sel) {
  const all = `<button class="chip ${sel === 'all' ? 'on' : ''}" data-c="all">전체 <i>${ALL.length}</i></button>`;
  return all + CH.map(c => `<button class="chip ${sel === c.id ? 'on' : ''}" data-c="${c.id}" style="--cc:${c.color}">${esc(c.name)} <i>${c.words.length}</i></button>`).join('');
}
function bindChips(el, get, set) {
  el.innerHTML = chipsHTML(get());
  el.onclick = e => { const b = e.target.closest('.chip'); if (!b) return; set(b.dataset.c); el.innerHTML = chipsHTML(get()); };
}
const inScope = (w, sc) => sc === 'all' || w.c === sc;

// ---------- 라우팅 ----------
function go(v) {
  $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.view === v));
  $$('.view').forEach(s => s.hidden = s.id !== 'view-' + v);
  ({ list: renderList, cards: initCards, quiz: initQuiz, num: initNum, me: renderMe })[v]();
  window.scrollTo({ top: 0 });
}
$('#tabs').onclick = e => { const b = e.target.closest('button'); if (b) go(b.dataset.view); };

// ---------- 단어장 ----------
let listScope = 'all';
function renderList() {
  bindChips($('#chapterChips'), () => listScope, v => { listScope = v; renderList(); });
  const q = $('#search').value.trim().toLowerCase(), qp = plain(q);
  const type = segVal('#typeSeg'), st = segVal('#statusSeg'), hide = segVal('#hideSeg');
  const ws = ALL.filter(w => inScope(w, listScope)
    && (type === 'all' || (type === 'core') === !!w.core)
    && (st === 'all' || (st === 'known' && D.known[w.id]) || (st === 'todo' && !D.known[w.id]) || (st === 'star' && D.star[w.id]) || (st === 'py' && D.py[w.id]))
    && (!q || w.key.includes(q) || (qp && w.key.includes(qp))));
  const scopeW = ALL.filter(w => inScope(w, listScope));
  const k = scopeW.filter(w => D.known[w.id]).length, pct = scopeW.length ? Math.round(k / scopeW.length * 100) : 0;
  const c = chOf(listScope);
  $('#heroEyebrow').textContent = c ? `${c.name} · ${c.title}` : '2과 · 4과 · 6과 · 취미활동 · 숫자읽기 프린트';
  $('#heroTitle').innerHTML = c ? `<span class="zh">${esc(c.title)}</span>` : '전체 단어';
  $('#ringFg').style.strokeDasharray = `${pct} 100`; $('#ringFg').style.stroke = c ? c.color : 'var(--acc)';
  $('#ringLabel').textContent = pct + '%';
  $('#count').textContent = `${ws.length}개 표시 · 이 범위 ${k}/${scopeW.length} 외움 · 拼 = 병음만 해도 되는 단어로 체크`;
  const cov = f => hide === f ? ' cover' : '';
  let html = '', last = '';
  ws.forEach(w => {
    if (listScope === 'all' && w.c !== last) { const cc = chOf(w.c); html += `<div class="group-h" style="--cc:${cc.color}"><b>${esc(cc.name)}</b><span class="zh">${esc(cc.title)}</span></div>`; last = w.c; }
    html += wordCard(w, cov);
  });
  $('#list').innerHTML = html || `<div class="empty">조건에 맞는 단어가 없어요</div>`;
}
function wordCard(w, cov = () => '') {
  const meta = [w.pg ? `${w.pg}쪽` : '', w.sec, w.pos].filter(Boolean).map(x => `<span>${esc(x)}</span>`).join('') + (w.core ? '' : '<span class="base">문장 속 필수어</span>') + (D.py[w.id] ? '<span class="pytag">병음만</span>' : '');
  return `<div class="w ${D.known[w.id] ? 'known' : ''}" data-id="${esc(w.id)}" style="--cc:${w.cc}">
    <div class="h zh${cov('h')}">${esc(w.h)}</div>
    <div class="acts"><button class="ic say" title="발음 듣기">♪</button><button class="ic star ${D.star[w.id] ? 'on' : ''}" title="별표">★</button><button class="ic pyonly ${D.py[w.id] ? 'on' : ''}" title="병음만 해도 됨 (퀴즈·카드에서 한자 대신 병음)">拼</button><button class="ic known ${D.known[w.id] ? 'on' : ''}" title="외움">✓</button></div>
    <div class="p${cov('p')}">${esc(w.p)}</div>
    <div class="m${cov('m')}">${esc(w.m)}</div>
    <div class="meta">${meta}</div></div>`;
}
document.addEventListener('click', e => {
  const card = e.target.closest('.w'); if (!card) return;
  const w = byId[card.dataset.id]; if (!w) return;
  const cv = e.target.closest('.cover'); if (cv) { cv.classList.remove('cover'); return; }
  if (e.target.closest('.say')) return say(w.h);
  if (e.target.closest('.pyonly')) { D.py[w.id] ? delete D.py[w.id] : D.py[w.id] = 1; save(); toast(D.py[w.id] ? `${w.h} → 병음만 해도 됨` : `${w.h} → 한자도 외우기`); if (!$('#view-list').hidden) renderList(); else renderMe(); return; }
  if (e.target.closest('.star')) { D.star[w.id] ? delete D.star[w.id] : D.star[w.id] = 1; save(); e.target.closest('.star').classList.toggle('on'); return; }
  if (e.target.closest('.known')) { D.known[w.id] ? delete D.known[w.id] : D.known[w.id] = 1; save(); if (!$('#view-list').hidden) renderList(); else renderMe(); return; }
});
$('#search').addEventListener('input', () => renderList());
['#typeSeg', '#statusSeg', '#hideSeg'].forEach(s => $(s).addEventListener('change', renderList));

// ---------- 카드 (사이클) ----------
let cScope = 'all', S = null;
const cur = () => S && S.i < S.ids.length ? byId[S.ids[S.i]] : null;
function initCards() {
  bindChips($('#cardChips'), () => cScope, v => { cScope = v; loadSess(); });
  setSeg('#cycleNextSeg', D.cycNext || 'no');
  loadSess();
}
function poolIds() {
  const pool = segVal('#cardPoolSeg');
  return shuffle(ALL.filter(w => inScope(w, cScope) && (pool === 'all' || (pool === 'todo' && !D.known[w.id]) || (pool === 'star' && D.star[w.id]) || (pool === 'py' && D.py[w.id])))).map(w => w.id);
}
function loadSess() {
  D.cyc = D.cyc || {};
  S = D.cyc[cScope];
  if (!S) return newSess();
  ['base', 'ids', 'ok', 'no'].forEach(k => S[k] = (S[k] || []).filter(id => byId[id]));
  if (S.pool) setSeg('#cardPoolSeg', S.pool);
  showCard();
}
function newSess() {
  const ids = poolIds();
  S = D.cyc[cScope] = { n: 1, base: ids, ids, i: 0, ok: [], no: [], mode: 'first', pool: segVal('#cardPoolSeg') };
  save(); showCard();
}
function nextCycle(kind) {
  let ids = kind === 'no' ? S.no.slice() : S.base.slice();
  if (!ids.length) { if (kind === 'no') { toast('모르는 카드가 없어서 전체로 돌려요'); ids = S.base.slice(); kind = 'all'; } if (!ids.length) return newSess(); }
  S = D.cyc[cScope] = { n: S.n + 1, base: S.base, ids: shuffle(ids), i: 0, ok: [], no: [], mode: kind, pool: S.pool };
  save(); showCard(); toast(`${S.n}사이클 시작 · ${kind === 'no' ? '모르는 것만' : '전체'} ${S.ids.length}장`);
}
const MODE_TXT = { first: '처음', all: '전체', no: '모르는 것만' };
function showCard(keepFlip) {
  const card = $('#card'); if (!keepFlip) card.classList.remove('flipped');
  const len = S.ids.length;
  $('#cycleInfo').innerHTML = `<b>${S.n}사이클</b> · ${MODE_TXT[S.mode] || ''} · <span class="ok">알아요 ${S.ok.length}</span> · <span class="ng">몰라요 ${S.no.length}</span>`;
  $('#cycleBar').style.width = (len ? S.i / len * 100 : 0) + '%';
  const w = cur();
  if (!w) {
    card.style.setProperty('--cc', 'var(--acc)'); $('#pyBtn').hidden = true;
    const pref = D.cycNext || 'no';
    $('#cardFront').innerHTML = !len ? `<div class="cm">카드가 없어요</div><div class="muted">범위나 1사이클 조건을 바꿔 보세요</div>` :
      `<div class="end-n">${S.n}사이클 끝</div><div class="end-s"><span class="ok">알아요 ${S.ok.length}</span> · <span class="ng">몰라요 ${S.no.length}</span></div>
       <div class="end-btns">${S.no.length ? `<button class="btn ${pref === 'no' ? 'solid' : 'ghost'}" data-cyc="no">모르는 것만 다시 (${S.no.length})</button>` : '<div class="muted">전부 알아요! 🎉</div>'}
       <button class="btn ${pref === 'all' || !S.no.length ? 'solid' : 'ghost'}" data-cyc="all">전체 다시 (${S.base.length})</button></div>`;
    $('#cardBack').innerHTML = ''; $('#cardProgress').textContent = len ? 'Enter: 설정한 다음 사이클 시작' : ''; return;
  }
  let front = segVal('#cardFrontSeg'); if (D.py[w.id] && front === 'h') front = 'p';
  card.style.setProperty('--cc', w.cc);
  $('#pyBtn').hidden = false; $('#pyBtn').classList.toggle('on', !!D.py[w.id]);
  const top = `<span class="tag">${esc(chOf(w.c).name)} · ${w.pg ? w.pg + '쪽 · ' : ''}${esc(w.sec || '')}</span>`;
  const H = `<div class="ch">${esc(w.h)}</div>`, P = `<div class="cp">${esc(w.p)}</div>`, M = `<div class="cm">${esc(w.m)}</div>`;
  const F = { h: H, p: P, m: M };
  $('#cardFront').innerHTML = top + (front === 'p' ? `<div class="cp big">${esc(w.p)}</div>` : F[front]);
  $('#cardBack').innerHTML = top + ['h', 'p', 'm'].filter(f => f !== front).map(f => F[f]).join('');
  $('#cardProgress').textContent = `${S.i + 1} / ${len}`;
}
const flip = () => { if (!cur()) return; $('#card').classList.toggle('flipped'); if ($('#card').classList.contains('flipped')) say(cur().h); };
const answer = ok => {
  const w = cur(); if (!w) return;
  (S.undo = S.undo || []).push({ id: w.id, ok, k: !!D.known[w.id], wr: D.wrong[w.id] || 0 });
  if (ok) D.known[w.id] = 1; else { delete D.known[w.id]; D.wrong[w.id] = (D.wrong[w.id] || 0) + 1; }
  (ok ? S.ok : S.no).push(w.id); S.i++;
  if (S.i >= S.ids.length) { D.cycHist = D.cycHist || []; D.cycHist.unshift({ d: Date.now(), scope: cScope, n: S.n, mode: S.mode, ok: S.ok.length, no: S.no.length }); D.cycHist = D.cycHist.slice(0, 50); }
  save(); showCard();
};
$('#card').addEventListener('click', e => {
  const c = e.target.closest('[data-cyc]'); if (c) nextCycle(c.dataset.cyc);
});
$('#pyBtn').onclick = () => { const w = cur(); if (!w) return; D.py[w.id] ? delete D.py[w.id] : D.py[w.id] = 1; save(); toast(D.py[w.id] ? `${w.h} → 병음만 해도 됨` : `${w.h} → 한자도 외우기`); showCard(true); };
function undo() {
  const u = S && S.undo && S.undo.pop();
  if (!u) return toast('되돌릴 카드가 없어요');
  if (S.i >= S.ids.length && D.cycHist && D.cycHist[0] && D.cycHist[0].n === S.n) D.cycHist.shift();
  const arr = u.ok ? S.ok : S.no; const at = arr.lastIndexOf(u.id); if (at >= 0) arr.splice(at, 1);
  if (u.k) D.known[u.id] = 1; else delete D.known[u.id];
  if (u.wr) D.wrong[u.id] = u.wr; else delete D.wrong[u.id];
  S.i = Math.max(0, S.i - 1); save(); showCard(); toast(`되돌림 · ${byId[u.id].h}`);
}
$('#cardUndo').onclick = undo;
$('#cardFlip').onclick = flip;
$('#cardYes').onclick = () => answer(true); $('#cardNo').onclick = () => answer(false);
$('#shuffleBtn').onclick = () => { if (S && S.i > 0 && S.i < S.ids.length && !confirm('지금 사이클 진행 상황을 버리고 1사이클부터 새로 시작할까요?')) return; newSess(); toast('1사이클 새로 시작'); };
$('#cardFrontSeg').addEventListener('change', () => showCard());
$('#cardPoolSeg').addEventListener('change', () => { if (S && S.i > 0 && S.i < S.ids.length && !confirm('1사이클 조건을 바꾸면 새로 시작해요. 진행 중인 사이클을 버릴까요?')) { setSeg('#cardPoolSeg', S.pool); return; } newSess(); });
$('#cycleNextSeg').addEventListener('change', () => { D.cycNext = segVal('#cycleNextSeg'); save(); if (!cur()) showCard(); });
// 스와이프: 오른쪽 = 알아요, 왼쪽 = 몰라요, 탭 = 뒤집기
(() => {
  const card = $('#card'), stage = $('.card-stage');
  const badge = document.createElement('div'); badge.className = 'swipe-badge'; stage.appendChild(badge);
  let sx = 0, sy = 0, dx = 0, drag = false, moved = false, busy = false;
  const base = () => card.classList.contains('flipped') ? ' rotateY(180deg)' : '';
  const paint = () => {
    card.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)` + base();
    const k = Math.min(Math.abs(dx) / 110, 1);
    badge.textContent = dx > 0 ? '알아요' : '몰라요'; badge.className = 'swipe-badge ' + (dx > 0 ? 'yes' : 'no'); badge.style.opacity = moved ? k : 0; $('#pyBtn').style.opacity = moved ? 0 : '';
  };
  card.addEventListener('pointerdown', e => { if (busy || !cur() || e.target.closest('button')) return; drag = true; moved = false; sx = e.clientX; sy = e.clientY; dx = 0; card.setPointerCapture(e.pointerId); card.style.transition = 'none'; });
  card.addEventListener('pointermove', e => { if (!drag) return; dx = e.clientX - sx; if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - sy)) moved = true; if (moved) paint(); });
  const end = () => {
    if (!drag) return; drag = false; card.style.transition = '';
    if (!moved) { card.style.transform = ''; badge.style.opacity = 0; flip(); return; }
    if (Math.abs(dx) > 90) {
      busy = true; const ok = dx > 0;
      card.style.transition = 'transform .25s ease-out'; card.style.transform = `translateX(${ok ? 700 : -700}px) rotate(${ok ? 30 : -30}deg)` + base();
      setTimeout(() => { card.style.transition = 'none'; card.style.transform = ''; badge.style.opacity = 0; answer(ok); requestAnimationFrame(() => { card.style.transition = ''; busy = false; }); }, 230);
    } else { card.style.transform = ''; badge.style.opacity = 0; }
  };
  card.addEventListener('pointerup', e => { end(e); $('#pyBtn').style.opacity = ''; }); card.addEventListener('pointercancel', end);
})();

// ---------- 퀴즈 ----------
let qScope = 'all', Q = null;
function initQuiz() {
  bindChips($('#quizChips'), () => qScope, v => qScope = v);
  if (!Q) { $('#quizSetup').hidden = false; $('#quizRun').hidden = true; $('#quizDone').hidden = true; }
}
const FN = { h: '한자', p: '병음', m: '뜻', pm: '병음+뜻', x: '무작위' };
const MODE_NAME = new Proxy({}, { get: (_, k) => { const [a, b] = String(k).split('2'); return b ? `${FN[a] || a} → ${FN[b] || b}` : (k === 'mix' ? '섞어서' : ''); } });
const val = (w, f) => f === 'pm' ? (w.p ? w.p + ' · ' : '') + w.m : w[f];
const overlaps = (a, b) => a === b || (b === 'pm' && (a === 'p' || a === 'm'));
function resolve(ask, ans, w) { // 무작위·겹침 처리
  for (let t = 0; t < 30; t++) {
    const a = ask === 'x' ? pick(['h', 'p', 'm']) : ask;
    const b = ans === 'x' ? pick(['h', 'p', 'm', 'pm']) : ans;
    if (overlaps(a, b)) { if (ask !== 'x' && ans !== 'x') return [a, a === 'h' ? 'm' : 'h']; continue; }
    if (!w.p && (a === 'p' || b === 'p')) continue;
    return [a, b];
  }
  return ['h', 'm'];
}
const modeNote = () => { const a = segVal('#quizAskSeg'), b = segVal('#quizAnsSeg'); $('#quizModeNote').textContent = (a !== 'x' && b !== 'x' && overlaps(a, b)) ? `같은 것끼리는 고를 수 없어 '${FN[a]} → ${FN[a === 'h' ? 'm' : 'h']}'로 진행해요` : `${FN[a]} 보고 → ${FN[b]} 맞히기`; };
$('#quizAskSeg').addEventListener('change', modeNote); $('#quizAnsSeg').addEventListener('change', modeNote); modeNote();
$('#quizStart').onclick = () => {
  const pool = ALL.filter(w => inScope(w, qScope));
  const n = +segVal('#quizLenSeg'), ask = segVal('#quizAskSeg'), ans = segVal('#quizAnsSeg');
  // 자주 틀린/안 외운 단어 우선
  const sorted = shuffle(pool).sort((a, b) => (D.known[a.id] ? 1 : 0) - (D.known[b.id] ? 1 : 0) || (D.wrong[b.id] || 0) - (D.wrong[a.id] || 0));
  const items = shuffle(n ? sorted.slice(0, n) : sorted).map(w => { let [a, b] = resolve(ask, ans, w); if (D.py[w.id] && w.p) { if (a === 'h') a = 'p'; if (b === 'h') b = 'p'; if (a === 'p' && (b === 'p' || b === 'pm')) b = 'm'; if (a === b) a = 'p'; } return { w, a, b, m: a + '2' + b }; });
  Q = { items, i: 0, right: 0, mode: ask + '2' + ans, scope: qScope, wrongs: [] };
  $('#quizSetup').hidden = true; $('#quizDone').hidden = true; $('#quizRun').hidden = false; showQ();
};
function options(w, field, ask) {
  const same = ALL.filter(x => x.c === w.c && x !== w), other = ALL.filter(x => x !== w);
  const seen = new Set([val(w, field)]), opts = [w];
  for (const x of shuffle(same).concat(shuffle(other))) { if (opts.length >= 4) break; const v = val(x, field); if (!v || seen.has(v) || (field.includes('p') && !x.p) || val(x, ask) === val(w, ask) || x.h === w.h) continue; seen.add(v); opts.push(x); }
  return shuffle(opts);
}
function showQ() {
  const it = Q.items[Q.i]; if (!it) return finishQ();
  const { w, a, b } = it; const opts = options(w, b, a); it.opts = opts; it.done = false;
  $('#quizBarFill').style.width = (Q.i / Q.items.length * 100) + '%';
  $('#quizMeta').innerHTML = `<span>${Q.i + 1} / ${Q.items.length} · ${MODE_NAME[it.m]}</span><span>맞힘 ${Q.right}</span>`;
  const qa = a === 'h' ? `<div class="qh zh">${esc(w.h)}</div>` : a === 'm' ? `<div class="qm">${esc(w.m)}</div>` : `<div class="qp">${esc(w.p)}</div>`;
  $('#quizQ').innerHTML = qa + `<div class="qs">${esc(chOf(w.c).name)}${w.pg ? ' · ' + w.pg + '쪽' : ''} · ${FN[b]} 고르기</div>`;
  const show = o => b === 'pm' ? `<span><span class="op">${esc(o.p)}</span><br>${esc(o.m)}</span>` : `<span class="${b === 'h' ? 'zh' : b === 'p' ? 'op' : ''}">${esc(o[b])}</span>`;
  $('#quizOpts').innerHTML = opts.map((o, i) => `<button class="opt" data-i="${i}"><kbd>${i + 1}</kbd>${show(o)}</button>`).join('');
}
$('#quizOpts').onclick = e => { const b = e.target.closest('.opt'); if (b) choose(+b.dataset.i); };
function choose(i) {
  const it = Q.items[Q.i]; if (!it || it.done) return; it.done = true;
  const ok = it.opts[i] === it.w;
  $$('#quizOpts .opt').forEach((b, j) => { if (it.opts[j] === it.w) b.classList.add('right'); else if (j === i) b.classList.add('wrong'); });
  if (ok) { Q.right++; } else { D.wrong[it.w.id] = (D.wrong[it.w.id] || 0) + 1; delete D.known[it.w.id]; Q.wrongs.push(it.w); }
  save(); say(it.w.h);
  setTimeout(() => { Q.i++; showQ(); }, ok ? 650 : 1500);
}
function finishQ() {
  const total = Q.items.length, pct = total ? Math.round(Q.right / total * 100) : 0;
  D.hist.unshift({ d: Date.now(), mode: Q.mode, scope: Q.scope, right: Q.right, total }); D.hist = D.hist.slice(0, 50); save();
  $('#quizRun').hidden = true; $('#quizDone').hidden = false;
  const msg = pct === 100 ? '완벽해요. 만점!' : pct >= 85 ? '거의 다 왔어요' : pct >= 60 ? '조금만 더!' : '틀린 단어부터 다시 보자';
  $('#quizDone').innerHTML = `<p class="eyebrow">${esc(MODE_NAME[Q.mode])} · ${Q.scope === 'all' ? '전체' : esc(chOf(Q.scope).name)}</p>
    <div class="score">${pct}<small>점</small></div><h3>${Q.right} / ${total} · ${msg}</h3>
    ${Q.wrongs.length ? `<h3 class="sub">틀린 단어</h3><div class="list compact">${Q.wrongs.map(w => wordCard(w)).join('')}</div>` : ''}
    <div class="card-actions"><button class="btn solid big" id="qAgain">다시 하기</button><button class="btn ghost big" id="qBack">설정으로</button></div>`;
  $('#qAgain').onclick = () => $('#quizStart').click();
  $('#qBack').onclick = () => { Q = null; initQuiz(); };
  Q = null;
}
$('#quizQuit').onclick = () => { Q = null; initQuiz(); };

// ---------- 숫자읽기 ----------
const DG = '零一二三四五六七八九', UN = ['', '十', '百', '千'];
function sec(n) { // 0 < n < 10000
  const ds = String(n).padStart(4, '0').split('').map(Number);
  let s = '', zero = false;
  ds.forEach((d, i) => { const u = UN[3 - i]; if (d === 0) { if (s) zero = true; } else { if (zero) { s += '零'; zero = false; } s += DG[d] + u; } });
  return s;
}
function toZh(n) {
  if (n === 0) return '零';
  let s;
  if (n < 10000) s = sec(n);
  else { const hi = Math.floor(n / 10000), lo = n % 10000; s = sec(hi) + '万'; if (lo) s += (lo < 1000 ? '零' : '') + sec(lo); }
  if (/^一十/.test(s)) s = s.slice(1); // 10~19, 10万대: 十 단독은 一 없이
  return s;
}
function wrongs(n, right) {
  const c = new Set();
  if (/零/.test(right)) { c.add(right.replace(/零/g, '')); c.add(right.replace('零', '零零')); }
  if (/.一十/.test(right)) c.add(right.replace(/(.)一十/, '$1十'));
  if (/^十/.test(right)) c.add('一' + right);
  if (/^一[百千万]/.test(right)) c.add(right.slice(1));
  if (/十$/.test(right) && !/零/.test(right) && right.length > 3) c.add(right.slice(0, -1).replace(/一$/, '') + '零');
  if (/^[一二三四五六七八九]+[百千]零/.test(right)) c.add(right.replace(/^(.[百千])零(.)$/, '$1$2'));
  const mag = String(n).length;
  while (c.size < 8) { const m = Math.floor(10 ** (mag - 1) + Math.random() * 9 * 10 ** (mag - 1)); if (m !== n) c.add(toZh(m)); }
  c.delete(right);
  // 맞는 생략형(150→一百五)은 오답에서 제거
  const ok = shortForm(n); if (ok) c.delete(ok);
  return shuffle([...c]).slice(0, 3);
}
function shortForm(n) { const r = toZh(n); if (/零/.test(r) || n < 100) return null; return /[十百千]$/.test(r) && /[一二三四五六七八九][百千万][一二三四五六七八九][十百千]$/.test(r) ? r.slice(0, -1) : null; }
const PRACTICE = [[1005], [3010], [1050], [3100, '一千五百처럼 끝 단위 생략 가능 → 三千一'], [1500, '一千五 도 가능'], [3001], [105, '零이 있으면 끝 단위 생략 불가'], [310, '三百一 도 가능 (三百十 ×)'], [150, '一百五 도 가능 (끝 단위 생략)'], [301]];
let numN = 0;
function initNum() {
  const nums = [['零', 'líng', 0], ['一', 'yī', 1], ['二', 'èr', 2], ['三', 'sān', 3], ['四', 'sì', 4], ['五', 'wǔ', 5], ['六', 'liù', 6], ['七', 'qī', 7], ['八', 'bā', 8], ['九', 'jiǔ', 9], ['十', 'shí', 10], ['百', 'bǎi', 100], ['千', 'qiān', 1000], ['万', 'wàn', 10000]];
  $('#digits').innerHTML = nums.map(([h, p, n]) => `<button class="dg" data-say="${h}"><span class="zh">${h}</span><span class="p">${p}</span><br><span class="n">${n.toLocaleString()}</span></button>`).join('');
  $('#practice').innerHTML = PRACTICE.map(([n, note], i) => `<div class="pr" data-n="${n}"><div class="n">${i + 1}. ${n}</div><div class="a cover">${toZh(n)}</div><div class="note">${note ? esc(note) : '&nbsp;'}</div></div>`).join('');
  nextNum();
}
$('#digits').onclick = e => { const b = e.target.closest('[data-say]'); if (b) say(b.dataset.say); };
$('#practice').onclick = e => { const p = e.target.closest('.pr'); if (!p) return; p.querySelector('.a').classList.remove('cover'); say(toZh(+p.dataset.n)); };
function nextNum() {
  const r = Math.random();
  numN = r < .35 ? 100 + (Math.random() * 900 | 0) : r < .75 ? 1000 + (Math.random() * 9000 | 0) : r < .9 ? 10000 + (Math.random() * 90000 | 0) : 10 + (Math.random() * 90 | 0);
  if (Math.random() < .6) { const s = String(numN).split(''); for (let i = 1; i < s.length; i++) if (Math.random() < .45) s[i] = '0'; numN = +s.join(''); }
  if (numN >= 1000 && String(numN)[0] === '2') numN += 10 ** (String(numN).length - 1); // 两千/两万 표현은 프린트 범위 밖이라 제외
  const right = toZh(numN), opts = shuffle([right, ...wrongs(numN, right)]);
  $('#numQ').textContent = numN.toLocaleString();
  $('#numOpts').innerHTML = opts.map((o, i) => `<button class="opt" data-ok="${o === right ? 1 : 0}"><kbd>${i + 1}</kbd><span class="zh">${o}</span></button>`).join('');
  $('#numScore').textContent = D.num.total ? `누적 ${D.num.right} / ${D.num.total} 정답` : '보기에서 올바른 중국어 읽기를 고르세요';
}
let numLock = false;
$('#numOpts').onclick = e => {
  const b = e.target.closest('.opt'); if (!b || numLock) return; numLock = true;
  const ok = b.dataset.ok === '1'; D.num.total++; if (ok) D.num.right++; save();
  $$('#numOpts .opt').forEach(x => { if (x.dataset.ok === '1') x.classList.add('right'); else if (x === b) x.classList.add('wrong'); });
  say(toZh(numN));
  setTimeout(() => { numLock = false; nextNum(); }, ok ? 700 : 1700);
};

// ---------- 내 기록 ----------
function renderMe() {
  const k = ALL.filter(w => D.known[w.id]).length;
  $('#meHead').innerHTML = avatar(me) + `<div><p class="eyebrow">${me.gh ? '@' + esc(me.gh) : '로컬 프로필'}</p><h2>${esc(me.name)}</h2></div>`; avatarFix();
  const stat = (lab, a, b, cc) => `<div class="stat" style="--cc:${cc}"><div class="lab">${lab}</div><div class="val">${a}<small> / ${b}</small></div><div class="bar"><i style="width:${b ? a / b * 100 : 0}%"></i></div></div>`;
  $('#statGrid').innerHTML = stat('전체 외움', k, ALL.length, 'var(--acc)') + CH.map(c => stat(c.name, c.words.filter(w => D.known[w.id]).length, c.words.length, c.color)).join('') + stat('숫자 퀴즈 정답', D.num.right, D.num.total, 'var(--num)');
  $('#history').innerHTML = D.hist.length ? D.hist.slice(0, 12).map(h => `<div class="hrow"><b>${h.right}/${h.total} · ${Math.round(h.right / h.total * 100)}점</b><span>${esc(MODE_NAME[h.mode] || '')} · ${h.scope === 'all' ? '전체' : esc(chOf(h.scope)?.name || '')} · ${new Date(h.d).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span></div>`).join('') : '<p class="muted">아직 퀴즈 기록이 없어요</p>';
  const ch = D.cycHist || [];
  $('#cycHistory').innerHTML = ch.length ? ch.slice(0, 12).map(h => `<div class="hrow"><b>${h.n}사이클 · 알아요 ${h.ok} / 몰라요 ${h.no}</b><span>${h.scope === 'all' ? '전체' : esc(chOf(h.scope)?.name || '')} · ${MODE_TXT[h.mode] || ''} · ${new Date(h.d).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span></div>`).join('') : '<p class="muted">아직 끝낸 카드 사이클이 없어요</p>';
  const wr = Object.entries(D.wrong).filter(([id]) => byId[id]).sort((a, b) => b[1] - a[1]).slice(0, 24).map(([id]) => byId[id]);
  $('#wrongList').innerHTML = wr.length ? wr.map(w => wordCard(w)).join('') : '<div class="empty">틀린 단어가 없어요</div>';
}
$('#resetBtn').onclick = () => { if (confirm('이 프로필의 외움·별표·퀴즈 기록을 모두 지울까요?')) { D = blank(); save(); renderMe(); toast('초기화했어요'); } };
$('#exportBtn').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ profile: me, data: D })], { type: 'application/json' })); a.download = `단어장-${me.name}.json`; a.click(); };
$('#importBtn').onclick = () => $('#importFile').click();
$('#importFile').onchange = async e => { try { const j = JSON.parse(await e.target.files[0].text()); D = Object.assign(blank(), j.data || j); save(); renderMe(); toast('기록을 불러왔어요'); } catch { toast('파일을 읽지 못했어요'); } e.target.value = ''; };

// ---------- 키보드 ----------
document.addEventListener('keydown', e => {
  if (e.target.matches('input,textarea') || $('#app').hidden) return;
  if (!$('#view-cards').hidden) {
    if (e.key === ' ') { e.preventDefault(); flip(); } else if (e.key === 'ArrowRight') answer(true); else if (e.key === 'ArrowLeft') answer(false); else if (e.key === 'Backspace' || e.key === 'z' || e.key === 'ArrowUp') { e.preventDefault(); undo(); } else if (e.key === 'Enter' && !cur() && S && S.ids.length) nextCycle(D.cycNext || 'no');
  } else if (!$('#view-quiz').hidden && Q && /^[1-4]$/.test(e.key)) choose(+e.key - 1);
  else if (!$('#view-num').hidden && /^[1-4]$/.test(e.key)) $$('#numOpts .opt')[+e.key - 1]?.click();
});

// ---------- 시작 ----------
renderGate();
const last = LS.get('dc_last', null);
if (last && profiles.some(p => p.id === last)) login(last);
})();
