/*
 * 차부기 웹 체험판 · 화면
 * 계산은 모두 core.js(앱 CarlogCore 에서 옮긴 규칙)를 부릅니다. 이 파일은 화면 · 합성 자료 · 미리 담은 사진 결과만 둡니다.
 * 저장하지 않습니다(브라우저 저장소 · 쿠키 · 서버 없음). 새로 고치면 처음 상태로 돌아갑니다.
 */
(function () {
  'use strict';
  const C = window.ChabugiCore;
  const { ChargeForm, ChargeCost, kst, parts, grouped } = C;
  const $ = (id) => document.getElementById(id);

  // 체험판 기준 시각: 합성 기록과 함께 고정합니다(보는 날짜와 상관없이 같은 결과).
  const NOW = kst(2026, 12, 10, 20, 0);
  const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

  // ───────── 합성 충전 기록(가상 충전소 · 가상 금액) ─────────
  // 총액은 앱 규칙 그대로 단가 × 충전량을 반올림해 만듭니다(ChargeCost.amount).
  const SEED = [
    [kst(2026, 11, 5, 22, 10), '집 충전기', '210', '30.00', 20150],
    [kst(2026, 11, 9, 14, 25), '가나충전 하늘점', '340', '41.50', 20420],
    [kst(2026, 11, 13, 23, 5), '집 충전기', '210', '25.00', null],
    [kst(2026, 11, 17, 21, 40), '집 충전기', '210', '35.20', 20880],
    [kst(2026, 11, 21, 11, 15), '다라차지 별빛점', '320', '38.00', 21130],
    [kst(2026, 11, 25, 22, 30), '집 충전기', '210', '32.40', 21370],
    [kst(2026, 11, 28, 23, 0), '집 충전기', '210', '20.00', null],
    [kst(2026, 12, 1, 8, 50), '가나충전 하늘점', '340', '45.00', 21760],
    [kst(2026, 12, 3, 22, 20), '집 충전기', '210', '28.50', 21990],
    [kst(2026, 12, 5, 23, 10), '집 충전기', '210', '22.00', null],
    [kst(2026, 12, 7, 16, 35), '다라차지 별빛점', '320', '40.10', 22370],
    [kst(2026, 12, 9, 22, 45), '집 충전기', '210', '26.00', 22560],
  ];
  const records = SEED.map(([at, place, price, kwh, odometer]) => {
    const r = C.charge(at, { odometer, energy: C.parseDecimal(kwh), amount: ChargeCost.amount(C.parseDecimal(price), C.parseDecimal(kwh)) });
    r.place = place; r.priceText = price; r.added = false;
    return r;
  });

  // ───────── 합성 결제 화면 세 장과 미리 담은 결과 ─────────
  // 결과는 앱의 표시 규칙(SPEC 3-2-2 2 · 4)에 맞춰 미리 정한 값입니다. 체험판은 그림을 읽지 않습니다.
  // source: 'rule' = 글자 인식 + 규칙(1단계), 'ai' = 기기 안 AI(2단계, 규칙이 비운 칸만)
  const SHOTS = [
    {
      id: 's1', title: '충전 앱 화면', brand: '가나충전',
      note: '단가 · 충전량 · 총액이 모두 적혀 있고 총액 = 충전량 × 단가 가 맞아, 규칙이 네 칸을 모두 읽은 예입니다.',
      when: kst(2026, 12, 10, 18, 42),
      lines: [
        { t: '가나충전', y: 64, size: 22, weight: 700 },
        { t: '충전 완료', y: 104, size: 17 },
        { t: '2026.12.10 18:42', y: 150, size: 15, field: 'when' },
        { t: '충전량', y: 210, size: 14, dim: true }, { t: '32.15kWh', y: 238, size: 24, weight: 700, field: 'energy' },
        { t: '단가', y: 290, size: 14, dim: true }, { t: '340원/kWh', y: 316, size: 18, field: 'price' },
        { t: '결제금액', y: 372, size: 14, dim: true }, { t: '10,931원', y: 404, size: 26, weight: 700, field: 'amount' },
        { t: '하늘점 · 급속 2번', y: 470, size: 13, dim: true },
      ],
      plan: {
        money: { kind: 'fixed', price: '340', priceComputed: false, energy: '32.15', amount: '10,931', entered: 'amount' },
        lockPrice: true,
        marks: { when: 'photo', price: 'photo', energy: 'photo', amount: 'photo' },
        sources: { when: 'rule', price: 'rule', energy: 'rule', amount: 'rule' },
      },
    },
    {
      id: 's2', title: '충전기 화면', brand: '다라차지',
      note: 'kWh 숫자가 두 곳에 있어 규칙이 충전량 칸을 비웠다고 가정한 예입니다. AI 가 고른 27.84 는 화면에 그대로 있고 총액 ≈ 충전량 × 단가 대조를 통과해 들어갑니다. 31.02 는 대조에서 떨어집니다.',
      when: kst(2026, 12, 8, 7, 15),
      lines: [
        { t: '다라차지 급속 03', y: 64, size: 20, weight: 700 },
        { t: '충전이 끝났습니다', y: 102, size: 16 },
        { t: '27.84kWh', y: 170, size: 34, weight: 700, field: 'energy' },
        { t: '배터리 82%', y: 206, size: 15, dim: true },
        { t: '지난 충전 31.02kWh', y: 250, size: 14, dim: true },
        { t: '적용 단가 320원/kWh', y: 306, size: 16, field: 'price' },
        { t: '결제 금액 8,909원', y: 364, size: 20, weight: 700, field: 'amount' },
        { t: '2026.12.08 07:15', y: 418, size: 15, field: 'when' },
        { t: '별빛점', y: 470, size: 13, dim: true },
      ],
      plan: {
        money: { kind: 'fixed', price: '320', priceComputed: false, energy: '27.84', amount: '8,909', entered: 'amount' },
        lockPrice: true,
        // AI 값이 들어간 산술은 규칙 값의 표시를 「사진」으로 올리지 않습니다(SPEC 3-2-2 3-2 5).
        marks: { when: 'photo', price: 'check', energy: 'check', amount: 'check' },
        sources: { when: 'rule', price: 'rule', energy: 'ai', amount: 'rule' },
      },
    },
    {
      id: 's3', title: '결제 알림', brand: '가나충전',
      note: '총액과 일시만 적힌 알림입니다. 충전량 · 단가는 화면에 없어 규칙도 AI 도 채우지 않습니다. 충전량을 넣으면 단가가 계산됩니다.',
      when: kst(2026, 12, 6, 13, 5),
      lines: [
        { t: '알림', y: 60, size: 13, dim: true },
        { t: '[가나충전] 결제 완료', y: 100, size: 18, weight: 700 },
        { t: '결제금액 9,800원', y: 146, size: 18, field: 'amount' },
        { t: '2026.12.06 13:05', y: 186, size: 15, field: 'when' },
        { t: '하늘점 이용 감사', y: 226, size: 14, dim: true },
      ],
      plan: {
        money: { kind: 'edits', edits: [{ field: 'amount', text: '9,800' }] },
        lockPrice: false,
        // 규칙이 읽었지만 산술로 확인하지 못한 돈 칸은 「확인」(SPEC 3-2-2 2)
        marks: { when: 'photo', amount: 'check' },
        sources: { when: 'rule', amount: 'rule' },
      },
    },
  ];

  // ───────── 입력 칸 상태 ─────────
  let form = new ChargeForm();
  let when = NOW;
  let whenMark = null;   // { mark, source } — 일시 칸의 사진 표시
  let picked = null;

  const fieldEls = { price: $('f-price'), energy: $('f-energy'), amount: $('f-amount') };

  function fmtWhenInput(ms) {
    const p = parts(ms), z = (n) => String(n).padStart(2, '0');
    return `${p.y}-${z(p.m)}-${z(p.d)}T${z(p.h)}:${z(p.min)}`;
  }
  function parseWhenInput(v) {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(v);
    return m ? kst(+m[1], +m[2], +m[3], +m[4], +m[5]) : null;
  }
  function fmtDay(ms) {
    const p = parts(ms), z = (n) => String(n).padStart(2, '0');
    const wd = WEEK[new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay()];
    return `${p.m}월 ${p.d}일 ${wd} ${z(p.h)}:${z(p.min)}`;
  }

  function tagHTML(f) {
    const mark = f === 'when' ? whenMark && whenMark.mark : form.photoMarks[f];
    const src = f === 'when' ? whenMark && whenMark.source : form.photoSource[f];
    if (mark) {
      const who = src === 'ai' ? 'AI' : '규칙';
      return `<span class="tag src-${src}" title="${who}가 읽은 칸">${who}</span><span class="tag mark-${mark}">${mark === 'photo' ? '사진' : '확인'}</span>`;
    }
    if (f !== 'when' && form.computed === f) return '<span class="tag auto">자동</span>';
    return '';
  }

  function renderForm(skip) {
    for (const f of ['price', 'energy', 'amount']) {
      const el = fieldEls[f];
      const text = f === 'price' ? form.priceText : f === 'energy' ? form.energyText : form.amountText;
      if (f !== skip && el.value !== text) el.value = text;
      el.classList.toggle('is-auto', form.computed === f);
      const row = el.closest('.field');
      row.dataset.src = form.photoSource[f] || '';
      $('tag-' + f).innerHTML = tagHTML(f);
    }
    fieldEls.amount.disabled = form.free;
    $('f-free').checked = form.free;
    $('f-when').value = fmtWhenInput(when);
    $('f-when').closest('.field').dataset.src = whenMark ? whenMark.source : '';
    $('tag-when').innerHTML = tagHTML('when');
    const amt = form.amount;
    const btn = $('add');
    btn.disabled = amt === null;
    btn.textContent = amt === null ? '총액 입력 필요' : `${grouped(String(amt))}원 추가`;
  }

  for (const f of ['price', 'energy', 'amount']) {
    fieldEls[f].addEventListener('input', (ev) => { form.edit(f, ev.target.value); renderForm(f); });
  }
  fieldEls.amount.addEventListener('focus', () => { form.amountFocusChanged(true); renderForm(); });
  fieldEls.amount.addEventListener('blur', () => { form.amountFocusChanged(false); renderForm(); });
  $('f-free').addEventListener('change', () => { form.toggleFree(); renderForm(); });
  $('f-when').addEventListener('change', (ev) => {
    const v = parseWhenInput(ev.target.value);
    if (v !== null) { when = v; whenMark = null; }
    renderForm();
  });
  $('f-odo').addEventListener('input', (ev) => { form.odometerText = ev.target.value; });

  function resetForm() {
    form = new ChargeForm();
    when = NOW; whenMark = null;
    $('f-odo').value = '';
    renderForm();
  }
  $('clear').addEventListener('click', () => { resetForm(); pickShot(null); });

  // ───────── 사진 시연 ─────────
  function shotSVG(s, applied) {
    const W = 300, H = 520;
    const rows = s.lines.map((l) => {
      const src = applied && l.field ? s.plan.sources[l.field] : null;
      const w = Math.min(W - 40, Math.round(l.t.length * l.size * 0.62 + 16));
      const box = src ? `<rect class="hl hl-${src}" x="${(W - w) / 2}" y="${l.y - l.size - 4}" width="${w}" height="${l.size + 14}" rx="6"/>` +
        `<text class="hl-label hl-label-${src}" x="${(W + w) / 2 - 2}" y="${l.y - l.size - 8}" text-anchor="end">${src === 'ai' ? 'AI' : '규칙'}</text>` : '';
      return `${box}<text x="${W / 2}" y="${l.y}" text-anchor="middle" font-size="${l.size}" font-weight="${l.weight || 400}" class="${l.dim ? 'dim' : ''}">${l.t}</text>`;
    }).join('');
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="합성 결제 화면: ${s.brand} ${s.title}" class="shot-svg">
      <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="22" class="phone"/>
      <rect x="110" y="14" width="80" height="6" rx="3" class="notch"/>${rows}
      <text x="${W / 2}" y="${H - 18}" text-anchor="middle" font-size="11" class="dim">합성 그림 · 가상 사업자 · 가상 금액</text></svg>`;
  }

  function renderThumbs() {
    $('thumbs').innerHTML = SHOTS.map((s) =>
      `<button type="button" class="thumb${picked === s.id ? ' on' : ''}" data-id="${s.id}" aria-pressed="${picked === s.id}">
         ${shotSVG(s, false)}<span>${s.title}</span></button>`).join('');
    for (const b of $('thumbs').querySelectorAll('.thumb')) b.addEventListener('click', () => pickShot(b.dataset.id));
  }

  function pickShot(id) {
    picked = id;
    renderThumbs();
    const s = SHOTS.find((x) => x.id === id);
    if (!s) { $('shot').hidden = true; $('photo-status').textContent = ''; return; }
    // 체험판은 사진을 고를 때마다 빈 칸에서 시작합니다(앱은 사용자가 먼저 넣은 값을 덮지 않음).
    form = new ChargeForm();
    $('f-odo').value = '';
    when = s.when;
    whenMark = { mark: s.plan.marks.when, source: s.plan.sources.when };
    form.applyPhoto(s.plan);
    $('shot-svg').innerHTML = shotSVG(s, true);
    $('shot-note').textContent = s.note;
    $('shot').hidden = false;
    const filled = Object.keys(s.plan.marks).length;
    const checks = Object.values(s.plan.marks).filter((m) => m === 'check').length;
    // 알림 문구: SPEC 3-2-2 1-5 「3칸 입력 · 확인 2칸」
    $('photo-status').textContent = checks ? `${filled}칸 입력 · 확인 ${checks}칸` : `${filled}칸 입력`;
    renderForm();
  }

  // ───────── 목록에 추가 ─────────
  $('add').addEventListener('click', () => {
    const amount = form.amount;
    if (amount === null) return;
    const r = C.charge(when, { odometer: form.odometer, energy: form.energy, amount });
    r.place = '체험 입력'; r.priceText = form.priceText; r.added = true;
    records.push(r);
    $('banner').textContent = `${grouped(String(amount))}원 기록 추가 · 요약 다시 계산`;
    resetForm(); pickShot(null);
    renderDashboard();
    document.getElementById('summary').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  // ───────── 이번 달 요약(홈 대시보드와 같은 지표) ─────────
  let reasonFor = null;
  function renderDashboard() {
    const d = C.dashboard(records, NOW);
    $('d-title').textContent = `${d.month}월에 쓴 돈`;
    $('d-total').textContent = `${grouped(String(d.total))}원`;
    $('d-compare').textContent = C.Text.compare(d.compare);
    const stats = [
      ['perKm', '원/km', d.perKm, (v) => C.Text.perKm(v)],
      ['recent', '전비 30일', d.recent, (v) => C.Text.efficiency(v)],
      ['overall', '전비 전체', d.overall, (v) => C.Text.efficiency(v)],
    ];
    $('d-stats').innerHTML = stats.map(([k, label, r]) => {
      const val = r.value ? stats.find((s) => s[0] === k)[3](r.value) : '계산 불가';
      return `<button type="button" class="stat${r.value ? '' : ' na'}" data-k="${k}"><span class="stat-l">${label}</span><span class="stat-v">${val}</span></button>`;
    }).join('');
    for (const b of $('d-stats').querySelectorAll('.stat')) {
      b.addEventListener('click', () => { reasonFor = reasonFor === b.dataset.k ? null : b.dataset.k; renderDashboard(); });
    }
    // 칸을 누르면: 계산 불가면 까닭, 전비 칸이면 뜻 한 줄(HomeView.swift 246~257줄)
    let lines = [];
    if (reasonFor) {
      const [, label, r] = stats.find((s) => s[0] === reasonFor);
      if (!r.value) lines.push(`${label} · ${C.Text.reason(r.unavailable, reasonFor)}`);
      if (reasonFor !== 'perKm') lines.push('전비 = 1kWh 로 달린 거리');
    }
    $('d-reason').textContent = lines.join('\n');
    $('d-reason').hidden = !lines.length;

    const sorted = records.slice().sort((a, b) => b.at - a.at);
    $('list').innerHTML = sorted.map((r) => `
      <li class="${r.added ? 'added' : ''}">
        <div class="li-main"><span class="li-when">${fmtDay(r.at)}</span><span class="li-amt">${grouped(String(r.amount))}원</span></div>
        <div class="li-sub">${r.added ? '<span class="tag added-tag">추가</span>' : ''}${r.place} · ${r.energy ? C.kwhText(r.energy) + 'kWh' : '충전량 없음'}${r.priceText ? ' · ' + r.priceText + '원/kWh' : ''}${r.odometer != null ? ' · ' + grouped(String(r.odometer)) + 'km' : ''}</div>
      </li>`).join('');
    $('list-count').textContent = `${records.length}건`;
  }

  $('now-label').textContent = fmtDay(NOW);
  renderThumbs();
  renderForm();
  renderDashboard();
})();
