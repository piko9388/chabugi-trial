/*
 * 차부기 웹 체험판 · 계산 규칙(앱 CarlogCore 에서 옮김)
 *
 * 근거 저장소: carlog (차부기 iOS 앱), 2026-12-07 에 읽은 판.
 * 경로는 모두 carlog 저장소 기준입니다. 「CC/」 = Packages/CarlogCore/Sources/CarlogCore/
 *
 * 이 파일은 원화(KRW) · km · km/kWh · 서울 시간대(Asia/Seoul)만 옮깁니다.
 * 앱은 기기 달력의 시간대로 달을 나누고(Calendar.current), 체험판은 서울 시간대로 고정합니다.
 * 금액 · 충전량 · 단가 계산은 Double 을 거치지 않도록 BigInt 분수로 합니다(앱은 Foundation Decimal).
 */
(function (root) {
  'use strict';

  // ───────────────────────── 분수(BigInt) ─────────────────────────
  // 앱은 Foundation Decimal(10진 38자리)로 계산합니다. 체험판은 정확한 분수로 계산하고
  // 반올림하는 자리에서만 자릿수를 정하므로, 반올림 결과는 Decimal 과 같습니다.
  const B = (x) => BigInt(x);
  const absB = (x) => (x < 0n ? -x : x);
  function gcd(a, b) { a = absB(a); b = absB(b); while (b) { [a, b] = [b, a % b]; } return a || 1n; }
  function rat(n, d = 1n) {
    n = B(n); d = B(d);
    if (d === 0n) throw new Error('0 으로 나눔');
    if (d < 0n) { n = -n; d = -d; }
    const g = gcd(n, d);
    return { n: n / g, d: d / g };
  }
  const R = {
    of: (n, d = 1n) => rat(n, d),
    add: (a, b) => rat(a.n * b.d + b.n * a.d, a.d * b.d),
    sub: (a, b) => rat(a.n * b.d - b.n * a.d, a.d * b.d),
    mul: (a, b) => rat(a.n * b.n, a.d * b.d),
    div: (a, b) => rat(a.n * b.d, a.d * b.n),
    cmp: (a, b) => { const l = a.n * b.d, r = b.n * a.d; return l < r ? -1 : l > r ? 1 : 0; },
    eq: (a, b) => a.n === b.n && a.d === b.d,
    isZero: (a) => a.n === 0n,
    sign: (a) => (a.n < 0n ? -1 : a.n > 0n ? 1 : 0),
  };

  // CC/DecimalRounding.swift 5~10줄 `roundedHalfUp(scale:)`: NSDecimalRound(.plain).
  // .plain 은 반 올림이며, 음수는 0 에서 먼 쪽(-2.5 → -3)으로 갑니다.
  function roundHalfUp(a, scale) {
    const p = 10n ** B(scale);
    const num = absB(a.n) * p * 2n + a.d;          // (|x|·10^s + 1/2) 의 내림
    const q = num / (2n * a.d);
    return rat(a.n < 0n ? -q : q, p);
  }

  // CC/DecimalRounding.swift 14~18줄 `wonRounded`: 정수로 반올림, Int(64비트) 범위를 넘으면 nil.
  const INT_MAX = 9223372036854775807n, INT_MIN = -9223372036854775808n;
  function wonRounded(a) {
    const r = roundHalfUp(a, 0);
    const v = r.n / r.d;
    if (v > INT_MAX || v < INT_MIN) return null;
    return Number(v);
  }

  // 분수 → 10진 글자. 분모가 10 의 거듭제곱(반올림 결과 · 입력값)일 때 정확합니다.
  function decString(a, fixedScale /* 없으면 끝의 0 을 뗌 */) {
    let scale = 0, p = 1n;
    if (fixedScale !== undefined) { scale = fixedScale; p = 10n ** B(scale); }
    else { while ((a.n * p) % a.d !== 0n && scale < 40) { scale++; p *= 10n; } }
    const scaled = (a.n * p) / a.d;
    const neg = scaled < 0n;
    let s = absB(scaled).toString().padStart(scale + 1, '0');
    if (scale > 0) s = s.slice(0, -scale) + '.' + s.slice(-scale);
    if (fixedScale === undefined && s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
    return (neg ? '-' : '') + s;
  }

  // ───────────────────────── 입력 칸 글자 읽기 ─────────────────────────
  // CC/ChargeForm.swift 330~334줄 `ChargeForm.decimal`: 앞뒤 공백을 떼고 Decimal(string:, en_US_POSIX)로 읽으며 음수는 nil.
  // Decimal(string:) 은 글 앞쪽의 숫자만 읽습니다(「280,5」 → 280, 같은 파일 85줄 주석 「2026-11-23 소유자 결정 64」).
  function parseDecimal(text) {
    const t = String(text).replace(/^[ \t]+|[ \t]+$/g, '');
    if (t === '') return null;
    const m = /^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?/.exec(t);
    if (!m || (m[2] === '' && (m[3] === undefined || m[3] === ''))) return null;
    const intPart = m[2] || '0', frac = m[3] || '';
    let v = rat(B(intPart + frac), 10n ** B(frac.length));
    if (m[4] !== undefined && (m[2] !== '' || frac !== '')) {
      const e = Number(m[4]);
      v = e >= 0 ? R.mul(v, rat(10n ** B(e))) : R.div(v, rat(10n ** B(-e)));
    }
    if (m[1] === '-') v = rat(-v.n, v.d);
    if (R.sign(v) < 0) return null;   // v >= 0 이 아니면 nil
    return v;
  }

  // CC/NumberInput.swift 7~11줄 `NumberInput.integer`: 앞뒤 공백 · 쉼표만 떼고 Int(_:)로 읽음. 소수점 · 다른 글자가 섞이면 nil.
  function parseInteger(text) {
    const t = String(text).replace(/^[ \t]+|[ \t]+$/g, '').replace(/,/g, '');
    if (t === '' || !/^[+-]?\d+$/.test(t)) return null;
    const v = B(t);
    if (v > INT_MAX || v < INT_MIN) return null;   // Int 범위를 넘으면 nil
    return Number(v);
  }

  // CC/NumberInput.swift 17~28줄 `NumberInput.grouped`: 숫자만 있으면 세 자리 쉼표, 아니면 그대로.
  function grouped(text) {
    const digits = String(text).replace(/,/g, '');
    if (digits === '' || !/^[0-9]+$/.test(digits)) return text;
    let out = '';
    for (let i = 0; i < digits.length; i++) {
      if (i > 0 && (digits.length - i) % 3 === 0) out += ',';
      out += digits[i];
    }
    return out;
  }
  // CC/NumberInput.swift 33~35줄 `NumberInput.ungrouped`
  const ungrouped = (text) => String(text).replace(/,/g, '');

  // CC/NumberInput.swift 41~43줄 `NumberInput.decimalText`: 자르지 않고 끝의 0 만 정리(50.00 → 「50」, 333.3 → 「333.3」).
  const decimalText = (v) => decString(v);

  // CC/ChargeForm.swift 337~341줄 `ChargeForm.kwhText`: 소수 둘째 자리 글자(「46.67」). 값은 이미 둘째 자리로 반올림된 것입니다.
  const kwhText = (v) => decString(roundHalfUp(v, 2), 2);

  // ───────────────────────── 충전 금액 (SPEC 5-1) ─────────────────────────
  // CC/ChargeCost.swift 78~81줄 `validPrice`: 단가는 0 보다 클 때만 계산합니다.
  const validPrice = (p) => (p && R.sign(p) > 0 ? p : null);

  const ChargeCost = {
    // CC/ChargeCost.swift 32~35줄 `amount`: 총액 = 반올림(단가 × 충전량), 원 단위 정수. 단가가 0 · 빈칸 · 음수이거나 충전량이 음수면 nil.
    amount(unitPrice, energyKWh) {
      const price = validPrice(unitPrice);
      if (!price || R.sign(energyKWh) < 0) return null;
      return wonRounded(R.mul(price, energyKWh));
    },
    // CC/ChargeCost.swift 39~42줄 `energy`: 충전량 = 총액 ÷ 단가, 소수 둘째 자리 반올림. 총액이 음수면 nil.
    energy(unitPrice, amountWon) {
      const price = validPrice(unitPrice);
      if (!price || amountWon < 0) return null;
      return roundHalfUp(R.div(rat(B(amountWon)), price), 2);
    },
    // CC/ChargeCost.swift 46~50줄 `unitPrice`: 단가 = 총액 ÷ 충전량, 원은 소수 첫째 자리 반올림. 충전량 0 이하 · 총액 음수면 nil.
    unitPrice(energyKWh, amountWon) {
      if (R.sign(energyKWh) <= 0 || amountWon < 0) return null;
      return roundHalfUp(R.div(rat(B(amountWon)), energyKWh), 1);
    },
    // CC/ChargeCost.swift 28줄 `freeAmountMinor`
    freeAmount: 0,
  };

  // ───────────────────────── 충전 입력 칸 상태 (SPEC 3-2 · 5-1) ─────────────────────────
  // CC/ChargeForm.swift 의 `ChargeForm` 가운데 단가 · 충전량 · 총액 · 무료 칸만 옮깁니다(KRW · ko_KR).
  // 규칙: 단가가 있으면(앱이 계산한 단가가 아니면) 충전량 · 총액 중 「마지막에 넣은 칸」이 입력이고 다른 칸을 계산합니다.
  //       단가가 비었거나 앱이 계산한 단가이면 충전량 + 총액으로 단가를 구합니다. 세 칸이 모두 차도 이 규칙 그대로입니다.
  class ChargeForm {
    constructor() {
      this.priceText = '';
      this.energyText = '';
      this.amountText = '';
      this.odometerText = '';
      this.free = false;            // 「무료」(총액 0원)
      this.priceEdited = false;     // 사용자가 이번 기록의 단가를 직접 고쳤는지
      this.lastEdited = 'energy';   // 충전량 · 총액 가운데 마지막에 넣은 칸(CC/ChargeForm.swift 45줄 기본값 .energy)
      this.computed = null;         // 앱이 계산해 채운 칸(「자동」 표시)
      this.amountEditing = false;   // 총액 칸에 초점이 있는지
      this.userEdited = new Set();  // 사용자가 직접 넣은 칸
      this.photoMarks = {};         // 사진에서 읽은 칸의 표시 { price|energy|amount|when: 'photo'|'check' }
      this.photoSource = {};        // 체험판 전용: 그 칸을 누가 읽었는지 { field: 'rule'|'ai' } (앱에는 없는 값, 화면 색 구분용)
    }
    // CC/ChargeForm.swift 87~96줄: 값 읽기
    get price() { return parseDecimal(this.priceText); }
    get energy() { return parseDecimal(this.energyText); }
    get amount() { return parseInteger(this.amountText); }
    get odometer() { return parseInteger(this.odometerText); }
    get canSave() { return this.amount !== null; }   // CC/ChargeForm.swift 96줄

    // CC/ChargeForm.swift 102~116줄 `edit(_:_:byUser:)`
    edit(field, text, byUser = true) {
      if (field === 'price') { this.priceText = text; this.priceEdited = true; }
      else if (field === 'energy') { this.energyText = text; this.lastEdited = 'energy'; }
      else if (field === 'amount') {
        if (this.free) return;
        this.amountText = text; this.lastEdited = 'amount';
      }
      if (byUser) this.userEdited.add(field); else this.userEdited.delete(field);
      delete this.photoMarks[field]; delete this.photoSource[field];
      if (this.computed === field) this.computed = null;
      this.recompute();
    }

    // CC/ChargeForm.swift 180~187줄 `applyChargerPrice`: 충전기 단가(사용자가 단가를 고쳤으면 덮지 않음)
    applyChargerPrice(p) {
      if (this.priceEdited) return;
      const text = p ? decimalText(p) : '';
      if (text !== this.priceText) { delete this.photoMarks.price; delete this.photoSource.price; }
      this.priceText = text;
      if (this.computed === 'price') this.computed = null;
      this.recompute();
    }

    // CC/ChargeForm.swift 198~202줄 `amountFocusChanged`: 초점이 들어오면 쉼표를 떼고, 떠나면 넣음
    amountFocusChanged(focused) {
      this.amountEditing = focused;
      const t = this.amountShown(this.amountText);
      if (t !== this.amountText) this.amountText = t;
    }
    // CC/ChargeForm.swift 206~209줄 `amountShown`(KRW: 자릿수 0)
    amountShown(text) { return this.amountEditing ? ungrouped(text) : grouped(text); }

    // CC/ChargeForm.swift 232~238줄 `toggleFree`
    toggleFree() {
      this.free = !this.free;
      delete this.photoMarks.amount; delete this.photoSource.amount;
      this.userEdited.delete('amount');
      if (this.free) { this.amountText = '0'; if (this.computed === 'amount') this.computed = null; }
      else { this.amountText = ''; this.lastEdited = 'energy'; this.recompute(); }
    }

    // CC/ChargeForm.swift 240~261줄 `recompute`
    recompute() {
      if (this.free) return;
      const price = this.price;
      // 앱이 계산해 넣은 단가는 입력으로 보지 않습니다.
      if (this.computed !== 'price' && price && R.sign(price) > 0) {
        if (this.lastEdited === 'energy') {
          const kwh = this.energy;
          if (!kwh) return;
          const won = ChargeCost.amount(price, kwh);
          if (won !== null) this.setComputed('amount', this.amountShown(grouped(String(won))));
        } else {
          const won = this.amount;
          if (won === null) return;
          const kwh = ChargeCost.energy(price, won);
          if (kwh) this.setComputed('energy', kwhText(kwh));
        }
      } else if (this.priceText === '' || this.computed === 'price') {
        const kwh = this.energy, won = this.amount;
        if (!kwh || won === null) return;
        const p = ChargeCost.unitPrice(kwh, won);
        if (p) this.setComputed('price', decimalText(p));
      }
    }

    // CC/ChargeForm.swift 265~275줄 `setComputed`: 값이 바뀔 때만 그 칸의 사진 표시를 지움
    setComputed(f, text) {
      const old = f === 'price' ? this.priceText : f === 'energy' ? this.energyText : this.amountText;
      if (f === 'price') this.priceText = text;
      else if (f === 'energy') this.energyText = text;
      else this.amountText = text;
      if (grouped(old) !== grouped(text)) { delete this.photoMarks[f]; delete this.photoSource[f]; }
      this.computed = f;
      this.userEdited.delete(f);
    }

    // CC/ChargeForm.swift 287~328줄 `applyPhoto` 를 체험판에 필요한 만큼 옮김.
    // plan.money: { kind: 'none' } | { kind: 'edits', edits: [{field, text}] } | { kind: 'fixed', price, priceComputed, energy, amount, entered }
    // 체험판의 plan 은 미리 정해 둔 값입니다(앱은 ReceiptFormPlanner 가 사진에서 읽은 값으로 만듦).
    applyPhoto(plan) {
      this.photoMarks = {}; this.photoSource = {};
      const money = plan.money || { kind: 'none' };
      if (money.kind === 'edits') {
        // 친 것처럼 넣습니다(마지막 칸이 입력값, 남은 칸은 자동 계산). 사용자 값으로는 세지 않습니다.
        for (const e of money.edits) this.edit(e.field, e.text, false);
      } else if (money.kind === 'fixed') {
        // 세 칸을 한꺼번에: 자동 계산을 돌리지 않습니다(사진 값이 계산값으로 덮이지 않게).
        this.priceText = money.price;
        this.energyText = money.energy;
        this.amountText = this.amountShown(money.amount);
        this.computed = money.priceComputed ? 'price' : null;
        this.lastEdited = money.entered === 'energy' ? 'energy' : 'amount';
      }
      if (plan.lockPrice) this.priceEdited = true;
      for (const [f, m] of Object.entries(plan.marks || {})) this.photoMarks[f] = m;
      for (const [f, s] of Object.entries(plan.sources || {})) this.photoSource[f] = s;
      if (this.computed && plan.computedMark) this.photoMarks[this.computed] = plan.computedMark;
    }
  }

  // ───────────────────────── 달력(서울 시간대) ─────────────────────────
  const KST = 9 * 3600 * 1000, DAY = 86400 * 1000;
  // 서울 시각 → 밀리초(테스트의 kst(y, m, d, h = 12, min = 0) 와 같은 기본값)
  const kst = (y, m, d, h = 12, min = 0) => Date.UTC(y, m - 1, d, h, min) - KST;
  function parts(ms) {
    const t = new Date(ms + KST);
    return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), h: t.getUTCHours(), min: t.getUTCMinutes() };
  }
  // calendar.dateInterval(of: .month, for:) — 시작 포함 · 끝 제외
  function monthInterval(ms) {
    const p = parts(ms);
    return { start: Date.UTC(p.y, p.m - 1, 1) - KST, end: Date.UTC(p.y, p.m, 1) - KST };
  }
  // CC/Spending.swift 139~141줄 `inMonth`: 시작 포함 · 끝 제외
  const inMonth = (at, mi) => !(at < mi.start) && at < mi.end;

  // ───────────────────────── 기록 ─────────────────────────
  // CC/Records.swift `CalcRecord`: { kind, at, odometer, amount, currency, energy, missedPrevious }
  function charge(at, { odometer = null, energy = null, amount, currency = 'KRW', missedPrevious = false }) {
    return { kind: 'charge', at, odometer, amount, currency, energy, missedPrevious };
  }
  // CC/Records.swift 66~69줄 `sameCurrency`
  function sameCurrency(records, code) {
    const kept = records.filter((r) => String(r.currency || 'KRW').toUpperCase() === code.toUpperCase());
    return { kept, otherCount: records.length - kept.length };
  }

  // ───────────────────────── 구간 (SPEC 5-2) ─────────────────────────
  // CC/DriveSegments.swift 44~64줄 `ordered`, 68~88줄 `build`, 90~97줄 `segment`
  function ordered(records, baseline) {
    const charges = records.map((record, index) => ({ index, record }))
      .filter((c) => c.record.kind === 'charge')
      .sort((a, b) => (a.record.at !== b.record.at ? a.record.at - b.record.at : (a.record.odometer ?? 0) - (b.record.odometer ?? 0)));
    const anchors = charges.map((_, i) => i).filter((i) => charges[i].record.odometer !== null && charges[i].record.odometer !== undefined);
    let usable = null;
    if (baseline && anchors.length) {
      const first = charges[anchors[0]].record;
      const precedes = baseline.at == null ? true : !(first.at < baseline.at);
      if (precedes && baseline.odometer < first.odometer) usable = baseline;
    }
    return { charges, anchors, baseline: usable };
  }
  function segment(chs, distance) {
    const known = chs.every((c) => c.energy !== null && c.energy !== undefined && R.sign(c.energy) >= 0);
    return {
      distance,
      energy: known ? chs.reduce((s, c) => R.add(s, c.energy), rat(0)) : null,
      cost: chs.reduce((s, c) => s + c.amount, 0),
      missedPrevious: chs.some((c) => c.missedPrevious),
    };
  }
  function buildSegments(records, baseline = null) {
    const o = ordered(records, baseline);
    const ch = o.charges.map((c) => c.record);
    if (o.anchors.length + (o.baseline ? 1 : 0) < 2) return { unavailable: 'notEnoughRecords' };
    for (let i = 1; i < o.anchors.length; i++) {
      if (ch[o.anchors[i]].odometer < ch[o.anchors[i - 1]].odometer) return { unavailable: 'odometerDecreased' };
    }
    const segs = [];
    if (o.baseline && o.anchors.length) {
      const b = o.baseline, first = o.anchors[0];
      const inside = ch.slice(0, first + 1).filter((c) => (b.at == null ? true : !(c.at < b.at)));
      segs.push(segment(inside, ch[first].odometer - b.odometer));
    }
    for (let i = 1; i < o.anchors.length; i++) {
      const p = o.anchors[i - 1], n = o.anchors[i];
      // 앞 기준점의 충전은 그 전 주행분이므로 뺍니다.
      segs.push(segment(ch.slice(p + 1, n + 1), ch[n].odometer - ch[p].odometer));
    }
    return { segments: segs };
  }

  // ───────────────────────── 전비 (SPEC 5-2) ─────────────────────────
  const Efficiency = {
    // CC/Efficiency.swift 40~59줄 `overall`: 구간 거리 합 ÷ 구간 충전량 합(누락 · 충전량 빈 구간 제외)
    overall(records, baseline = null) {
      const b = buildSegments(records, baseline);
      if (b.unavailable) return { unavailable: b.unavailable };
      let energy = rat(0), distance = 0, used = 0;
      for (const s of b.segments) {
        if (s.missedPrevious || !s.energy) continue;
        energy = R.add(energy, s.energy); distance += s.distance; used++;
      }
      if (used === 0) return { unavailable: 'segmentsExcluded' };
      if (R.sign(energy) <= 0) return { unavailable: 'noEnergy' };
      if (!(distance > 0)) return { unavailable: 'noDistance' };
      return { value: R.div(rat(B(distance)), energy) };
    },
    // CC/Efficiency.swift 61~76줄 `recent`: [now − days 일, now] 양 끝 포함
    recent(records, days, now, baseline = null) {
      if (!(days > 0)) return { unavailable: 'notEnoughRecords' };
      const start = now - days * DAY;   // 서울은 일광 절약 시간이 없어 하루 = 24시간
      const inWindow = records.filter((r) => !(r.at < start) && !(r.at > now));
      const b = baseline && baseline.at != null && !(baseline.at < start) && !(baseline.at > now) ? baseline : null;
      return Efficiency.overall(inWindow, b);
    },
  };

  // ───────────────────────── 쓴 돈 · 원/km · 지난달 비교 (SPEC 5-2 · 3-1) ─────────────────────────
  const Spending = {
    // CC/Spending.swift 20~29줄 `monthTotal`: 그 달 같은 통화 기록의 낸 돈 합계(모든 종류, 주행거리 없는 기록 포함)
    monthTotal(records, monthOf, currency = 'KRW') {
      const mi = monthInterval(monthOf);
      const s = sameCurrency(records.filter((r) => inMonth(r.at, mi)), currency);
      return { won: s.kept.reduce((a, r) => a + r.amount, 0), otherCurrencyCount: s.otherCount };
    },
    // CC/Spending.swift 49~71줄 `perDistanceResult`: 그 달 구간의 충전비 ÷ 그 거리(첫 기준점 충전비 · 마지막 기준점 뒤 충전비 제외)
    perDistance(records, monthOf, currency = 'KRW', baseline = null) {
      const mi = monthInterval(monthOf);
      const inside = records.filter((r) => inMonth(r.at, mi));
      if (sameCurrency(inside, currency).otherCount !== 0) return { unavailable: 'mixedCurrency' };
      const b = baseline && baseline.at != null && inMonth(baseline.at, mi) ? baseline : null;
      const built = buildSegments(inside, b);
      if (built.unavailable) return { unavailable: built.unavailable };
      const used = built.segments.filter((s) => !s.missedPrevious);
      if (!used.length) return { unavailable: 'segmentsExcluded' };
      const distance = used.reduce((a, s) => a + s.distance, 0);
      if (!(distance > 0)) return { unavailable: 'noDistance' };
      return { value: rat(B(used.reduce((a, s) => a + s.cost, 0)), B(distance)) };
    },
    // CC/Spending.swift 94~110줄 `lastMonthTotalThroughSameDay`: 지난달 1일 0시 ~ 오늘과 같은 날짜의 끝(지난달이 짧으면 말일)
    lastMonthTotalThroughSameDay(records, now, currency = 'KRW') {
      const thisMonth = monthInterval(now);
      const last = monthInterval(thisMonth.start - 1);
      const inLast = sameCurrency(records, currency).kept.filter((r) => inMonth(r.at, last));
      if (!inLast.length) return null;
      const cut = last.start + parts(now).d * DAY;
      return inLast.filter((r) => r.at < cut).reduce((a, r) => a + r.amount, 0);
    },
    // CC/Spending.swift 113~123줄 `monthTotalThrough`: 이번 달 1일 0시 ~ now(그 시각 포함)
    monthTotalThrough(records, now, currency = 'KRW') {
      const mi = monthInterval(now);
      return sameCurrency(records, currency).kept
        .filter((r) => inMonth(r.at, mi) && !(r.at > now))
        .reduce((a, r) => a + r.amount, 0);
    },
    // CC/Spending.swift 127~135줄 `compareToLastMonth`
    compareToLastMonth(records, now, currency = 'KRW') {
      const last = Spending.lastMonthTotalThroughSameDay(records, now, currency);
      if (last === null) return { noLastMonth: true };
      return { difference: Spending.monthTotalThrough(records, now, currency) - last };
    },
  };

  // ───────────────────────── 화면 글자 (Carlog/HomeView.swift) ─────────────────────────
  const won = (v) => grouped(String(Math.abs(v)));   // Fmt.won(ko_KR) = 세 자리 쉼표(CC/Fmt.swift 6~9줄)
  const Text = {
    // HomeView.swift 281~294줄 `compareText`
    compare(c) {
      if (c.noLastMonth) return '지난달 기록 없음';
      if (c.difference === 0) return '지난달 같은 날과 같음';
      return c.difference > 0 ? `지난달 같은 날보다 ${won(c.difference)}원 증가` : `지난달 같은 날보다 ${won(c.difference)}원 감소`;
    },
    // HomeView.swift 346 · 349~352줄: 원/km = 정수로 반올림한 「47원」
    perKm(v) { return `${grouped(String(wonRounded(v)))}원`; },
    // HomeView.swift 360~367줄: 전비 = 소수 한 자리 「6.0km/kWh」
    efficiency(v) { return `${decString(roundHalfUp(v, 1), 1)}km/kWh`; },
    // HomeView.swift 297~312줄 `reasonText`
    reason(why, stat) {
      switch (why) {
        case 'notEnoughRecords':
          return stat === 'perKm' ? '이번 달 주행거리가 든 기록 2건 필요' : stat === 'recent' ? '최근 30일 주행거리가 든 기록 2건 필요' : '주행거리가 든 기록 2건 필요';
        case 'odometerDecreased': return '주행거리 순서가 어긋난 기록 있음';
        case 'segmentsExcluded': return stat === 'perKm' ? '이전 충전 누락 구간뿐' : '이전 충전 누락 · 충전량 없는 구간뿐';
        case 'noEnergy': return '충전량 합계 0';
        case 'noDistance': return '주행거리 차이 0';
        case 'mixedCurrency': return '다른 통화 기록 포함';
        default: return '';
      }
    },
  };

  // 홈 대시보드 한 벌(HomeView.swift 182~244줄과 같은 지표): 이번 달 쓴 돈 · 지난달 같은 날 비교 · 원/km · 전비 30일 · 전비 전체
  function dashboard(records, now) {
    return {
      month: parts(now).m,
      total: Spending.monthTotal(records, now).won,
      compare: Spending.compareToLastMonth(records, now),
      perKm: Spending.perDistance(records, now),
      recent: Efficiency.recent(records, 30, now),
      overall: Efficiency.overall(records),
    };
  }

  const api = {
    R, rat, roundHalfUp, wonRounded, decString,
    parseDecimal, parseInteger, grouped, ungrouped, decimalText, kwhText,
    ChargeCost, ChargeForm, Efficiency, Spending, Text, dashboard,
    buildSegments, kst, parts, monthInterval, charge,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ChabugiCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
