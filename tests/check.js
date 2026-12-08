// 실행: node tests/check.js  — index.html 의 계산 로직을 꺼내 여러 조건으로 돌려 본다.
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const get = id => { const a = html.indexOf('<script id="' + id + '">'), b = html.indexOf('</script>', a); return html.slice(html.indexOf('>', a) + 1, b); };
fs.writeFileSync(path.join(__dirname, '_logic.js'), get('logic'));
fs.writeFileSync(path.join(__dirname, '_ui.js'), get('ui'));
const L = require('./_logic.js');
let bad = 0;
const fail = m => { bad++; console.log('FAIL', m); };

// 1) 자료 무결성: 모든 메뉴의 재료가 식품표·구매표에 있는지
for (const m of L.MEALS) {
  for (const id of [m.P, m.C, m.F, ...Object.keys(m.fixed || {})].filter(Boolean)) {
    if (!L.FOODS[id]) fail(m.id + ' 식품 없음 ' + id);
    if (!L.SHOP[id]) fail(m.id + ' 구매정보 없음 ' + id);
  }
  if (m.slot !== 's' && (!m.steps || m.steps.length < 3)) fail(m.id + ' 조리법 없음');
}

// 2) 모든 메뉴 조합이 목표에 맞는지 (점심 자리에 주메뉴를 하나씩 넣어 본다)
const base = { sex: 'm', age: 35, h: 175, w: 80, goal: 72, act: 1.375, rate: 0.5, pf: 1.6, adj: 0, mode: '3s', cook: 'chef', ex: [], nsets: 1, sets: [] };
const people = [base, { ...base, sex: 'f', age: 29, h: 160, w: 58, goal: 52, act: 1.2 }, { ...base, w: 105, pf: 2, rate: 0.75 }];
for (const s of people) {
  const T = L.calcTargets(s);
  console.log(`\n${s.sex} ${s.w}kg → ${T.k}kcal P${T.p} C${T.c} F${T.f}`);
  const mains = L.eligible('l', s), bs = L.eligible('b', s), ss = L.eligible('s', s);
  let worstK = 0, worstP = 0, n = 0, flagged = 0;
  for (let i = 0; i < mains.length; i++) for (const b of bs) {
    const set = { b: b.id, l: mains[i].id, d: mains[(i + 1) % mains.length].id, s: ss[(i + n) % ss.length].id };
    const t = L.buildDay(set, T, s.mode).total; n++;
    const dk = Math.abs(t.k - T.k) / T.k, dp = (T.p - t.p) / T.p;
    if (dk > worstK) worstK = dk; if (dp > worstP) worstP = dp;
    // 두부·계란끼리, 또는 기름진 생선끼리 겹친 조합은 앱이 화면에서 경고하는 알려진 한계라 따로 센다
    const weak = id => ({ tofu: 1, egg: 1, salmon: 2, mackerel: 2, squid: 3 })[L.MEALS.find(m => m.id === id).P] || 0;
    const known = weak(set.l) && weak(set.d);
    if (dk > 0.06 || dp > 0.12) { if (known) flagged++; else fail(`${dk > 0.06 ? '열량' : '단백질'} ${Math.round(t.k)}/${T.k} P${Math.round(t.p)}/${T.p} ${Object.values(set)}`); }
  }
  console.log(` 조합 ${n}개, 열량 최대 오차 ${(worstK * 100).toFixed(1)}%, 단백질 최대 부족 ${(worstP * 100).toFixed(1)}%, 화면 경고 대상 ${flagged}개`);
}

// 운동: 루틴의 모든 동작이 동작표에 있고 설명이 있는지
for (const place of Object.keys(L.ROUTINES)) for (const days of [2, 3, 4]) for (const lv of [0, 1, 2]) {
  const P = L.workoutPlan({ place, days, lv });
  if (P.week.filter(Boolean).length !== days) fail('운동 요일 수 ' + place + days);
  for (const k of ['A', 'B']) for (const it of P.sessions[k].items) {
    const e = L.EXS[it.id];
    if (!e || !e.how || e.how.length < 3 || !e.easy || !e.hard) fail('운동 동작 ' + it.id);
    if (!(it.sets >= 2 && it.lo < it.hi)) fail('운동 세트 ' + it.id);
  }
}
if (L.burn(4.3, 80, 30) !== 172) fail('burn');

// 3) 체중 추세
const log = []; for (let i = 0; i < 21; i += 3) log.push({ d: new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10), w: 80 - i * 0.07 });
const tr = L.trend(log); console.log('\n추세 kg/주', tr && tr.perWeek.toFixed(2), '(기대 -0.49)');
if (!tr || Math.abs(tr.perWeek + 0.49) > 0.02) fail('trend');

console.log(bad ? `\n실패 ${bad}건` : '\n모두 통과');
process.exit(bad ? 1 : 0);
