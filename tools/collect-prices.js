// 여러 쇼핑몰에서 품목별 100g당 최저가 후보를 모아 prices.json 으로 저장한다.
//   다나와 가격비교(G마켓·옥션·11번가 등 여러 몰 통합), 마켓컬리, 롯데온
// 실행: node tools/collect-prices.js   (Node 18 이상, 외부 패키지 없음)
// 쿠팡·SSG·G마켓 본 사이트는 자동 접속을 차단(403)하므로 직접 수집하지 않는다.
const fs = require('fs');
const path = require('path');

// key: 앱의 품목 키. q: 검색어들(첫 번째는 모든 쇼핑몰, 나머지는 다나와만). inc: 상품명에 모두 있어야 하는 패턴.
// exc: 있으면 제외. min/max: 100g당 가격의 정상 범위(엉뚱한 상품 걸러내기). div: 환산 계수(마른 쌀→밥 등).
const ITEMS = [
  { key: 'chicken:easy', q: ['닭가슴살 100g', '닭가슴살 100g 30팩', '닭가슴살 스팀 100g 30팩'], inc: [/닭가슴살/], exc: /볶음밥|만두|소시지|비엔나|큐브|칩|육포|꼬치|핫도그|볼|곤약|껍질|생 닭|생닭|IQF|가라아게|너겟|텐더|김밥|샐러드|도시락|브리또|핫바|강정|스낵|쉐이크|주먹밥|덮밥|파스타|죽|1kg|2kg|한입|냉장 생/, min: 900, max: 2600 },
  { key: 'chicken:cook', q: ['냉동 닭가슴살', '냉동 닭가슴살 IQF 2kg', '냉동 생 닭가슴살 2kg'], inc: [/닭가슴살|닭 가슴살/, /냉동|IQF|생닭|냉장/], exc: /스팀|훈제|소스|가라아게|볶음밥|껍질|큐브|그릴|수비드|만두|100g|스테이크|너겟|텐더|슬라이스 햄|소시지|오븐|구이|[5-9]kg|\d{2}kg/, min: 500, max: 1600 },
  { key: 'pork', q: ['돼지 뒷다리살', '돼지 뒷다리살 1kg', '한돈 뒷다리 수육용'], inc: [/뒷다리/], exc: /양념|족|햄|사골|육포|간장|제육|불백|소시지|장조림|[3-9]kg|\d{2}kg/, min: 600, max: 2500 },
  { key: 'beef', q: ['소고기 우둔살', '호주산 홍두깨살 1kg', '소고기 설도 1kg'], inc: [/우둔|홍두깨|설도/], exc: /육포|장조림|사골|양념|1\+\+|이유식|다짐|다진|육회|[3-9]kg|\d{2}kg/, min: 1500, max: 7000 },
  { key: 'fish', q: ['동태포', '틸라피아 필렛', '냉동 흰살생선 순살'], inc: [/틸라피아|동태|대구|흰살|명태|팡가시우스|가자미/, /필렛|포|순살/], exc: /까스|튀김|전 |어묵|너겟|스틱|북어|황태|채|10kg|20kg|이유식|큐브|[3-9]kg|\d{2}kg/, min: 700, max: 3800 },
  { key: 'salmon', q: ['냉동 연어 필렛', '연어 스테이크 냉동'], inc: [/연어/], exc: /훈제|통조림|캔|회|초밥|샐러드|후레이크|플레이크|간식|사료|오일|장|이유식|큐브|[3-9]kg|\d{2}kg/, min: 1800, max: 7000 },
  { key: 'mackerel', q: ['순살 고등어', '손질 고등어 1kg'], inc: [/고등어/], exc: /통조림|캔|조림|김치|양념|훈제|간식|사료|[3-9]kg|\d{2}kg/, min: 700, max: 3800 },
  { key: 'shrimp', q: ['냉동 새우살', '칵테일새우 1kg'], inc: [/새우/], exc: /튀김|까스|볶음밥|만두|젓|건새우|과자|버거|완자|깡|칩|스낵|장|라면|교자|감바스|밀키트|필라프|딤섬|[3-9]kg|\d{2}kg/, min: 1000, max: 5000 },
  { key: 'squid', q: ['손질 오징어 냉동', '냉동 오징어 1kg'], inc: [/오징어/], exc: /튀김|까스|젓|건|마른|채|진미|땅콩|버터|볶음|순대|무침|라면|짬뽕|링|구이|[3-9]kg|\d{2}kg/, min: 700, max: 4000 },
  { key: 'tuna', q: ['참치캔 살코기', '동원참치 라이트스탠다드'], inc: [/참치/, /라이트|살코기|스탠다드/], exc: /고추|야채|짜장|마요|김치|죽|펫|고양이|강아지|볶음/, min: 600, max: 2500 },
  { key: 'tofu', q: ['두부 300g', '풀무원 두부 부침용'], inc: [/두부/], exc: /면|크로켓|프라이드|텐더|바 |과자|연두부|순두부|유부|스낵|비지|김치|브리또|라구|너겟|봉|큐브|칩|푸딩|스테이크|볼|튀긴|조림|소시지/, min: 250, max: 1100 },
  { key: 'sundubu', q: ['순두부'], inc: [/순두부/], exc: /찌개|양념|소스|라면|밀키트|탕|열라면/, min: 150, max: 900 },
  { key: 'natto', q: ['낫또', '국산콩 낫또'], inc: [/낫또|나또|낫토/], exc: /분말|가루|환|키나제|캡슐|과자/, min: 700, max: 4000 },
  { key: 'egg:easy', q: ['구운란 30구'], inc: [/구운|훈제|군계란|맥반석/, /30구/], exc: /메추리/, min: 400, max: 1300 },
  { key: 'egg:cook', q: ['계란 30구', '무항생제 계란 30구', '신선란 대란 30구'], inc: [/계란|달걀|란/, /30구/], exc: /구운|훈제|군계란|맥반석|메추리|반숙|액란|감동란/, min: 350, max: 1100 },
  { key: 'yogurt', q: ['그릭요거트 무가당', '그릭요거트 플레인 대용량'], inc: [/그릭/, /무가당|플레인/], exc: /드링크|파우더|메이커|가루|스타터|유산균|락토프리 80/, min: 500, max: 1800 },
  { key: 'milk', q: ['저지방 우유 900ml'], inc: [/우유/, /저지방|무지방/], exc: /분유|가공|초코|딸기|바나나|커피|125ml|180ml|190ml|200ml/, min: 150, max: 500 },
  { key: 'soymilk', q: ['무가당 두유 950ml', '매일두유 99.9 950ml'], inc: [/두유/, /무가당|99\.9|무첨가/], exc: /분말|메이커|제조기/, min: 150, max: 500 },
  { key: 'whey', q: ['WPC 프로틴 1kg', '유청단백질 WPC'], inc: [/WPC|웨이|유청/], exc: /게이너|산양|스틱|하이뮨|셀렉스|초유/, min: 2000, max: 6000 },
  { key: 'rice:easy', q: ['현미밥 210g', '현미밥 210g 24개', '햇반 발아현미 210g'], inc: [/현미/, /밥|햇반/], exc: /곤약|도시락|볶음|주먹/, min: 400, max: 950 },
  { key: 'rice:cook', q: ['현미 4kg', '현미 10kg'], inc: [/현미/], exc: /밥|가루|차 |과자|떡|누룽지|찹쌀|찰현미|흑미|쌀눈|효소|현미유|식초|뻥|칩|스낵|국수|면|티백|시리얼/, min: 200, max: 650, div: 2.3 },
  { key: 'sweet', q: ['고구마 3kg', '꿀고구마 5kg'], inc: [/고구마/], exc: /말랭이|칩|군고구마|냉동|스틱|빵|라떼|가루|전분|순|줄기|아이스|맛탕|당면|무스|페이스트|스낵|케이크|샐러드|큐브|만주|피자|치즈/, min: 150, max: 800 },
  { key: 'potato', q: ['감자 3kg', '수미감자 5kg'], inc: [/감자/], exc: /칩|튀김|전분|가루|샐러드|떡|수제비|탕|핫도그|조림|고구마|해쉬|웨지|냉동|깐|옹심이|스낵|빵|만두|전 /, min: 150, max: 700 },
  { key: 'pumpkin', q: ['미니 단호박', '단호박 5kg'], inc: [/단호박/], exc: /가루|분말|죽|스프|샐러드|냉동|칩|즙|식혜|떡|씨|퓨레|라떼|빵|케이크|샌드/, min: 150, max: 900 },
  { key: 'oat', q: ['퀵오트밀 1kg', '오트밀 1kg'], inc: [/오트/], exc: /음료|우유|쿠키|그래놀라|시나몬|컵|바 |드링크|밀크|쉐이크|라떼|죽 /, min: 300, max: 1200 },
  { key: 'bread', q: ['통밀식빵'], inc: [/통밀|로만밀/, /식빵/], exc: /믹스|가루/, min: 300, max: 1800 },
  { key: 'tortilla', q: ['통밀 또띠아'], inc: [/통밀/, /또띠아|토르티야|또르띠아/], exc: /칩|피자/, min: 500, max: 3000 },
  { key: 'ricepaper', q: ['라이스페이퍼'], inc: [/라이스\s?페이퍼/], exc: /밀키트|세트|떡볶이|튀김|과자|칩/, min: 400, max: 2500 },
  { key: 'soba', q: ['메밀면', '메밀국수 건면'], inc: [/메밀/, /면|국수|소바/], exc: /컵|냉면|육수|비빔|세트|쯔유|막국수 양념/, min: 300, max: 1600 },
  { key: 'pasta', q: ['통밀 스파게티', '통밀 파스타'], inc: [/통밀|인테그랄레/, /파스타|스파게티|펜네|링귀니|푸실리/], exc: /소스|컵|밀키트/, min: 400, max: 1600 },
  { key: 'chickpea', q: ['병아리콩 통조림', '삶은 병아리콩'], inc: [/병아리콩/, /통조림|캔|삶은|400g|425g/], exc: /가루|분말|과자|칩|후무스|스낵|볶은/, min: 250, max: 1500 },
  { key: 'banana', q: ['바나나', '바나나 1송이', '바나나 2kg'], inc: [/바나나/], exc: /칩|냉동|우유|맛|건조|믹스|과자|세트|막대|킥|파우더|주스|스무디|라떼|빵/, min: 150, max: 800 },
  { key: 'apple', q: ['사과 3kg', '부사 사과 5kg'], inc: [/사과/], exc: /즙|주스|칩|식초|잼|말랭이|퓨레|향|농축|젤리|음료|파이|청/, min: 250, max: 1500 },
  { key: 'blueberry', q: ['냉동 블루베리 1kg'], inc: [/블루베리/, /냉동/], exc: /트리플|믹스|농축|잼|다이스/, min: 400, max: 1800 },
  { key: 'cabbage', q: ['양배추', '양배추 1통'], inc: [/양배추/], exc: /즙|환|진액|분말|가루|미니|방울|적양|빨간|적채|컷팅|다진|채 |샐러드|김치|브로콜리|절임|쌈|주스|차 /, min: 100, max: 500 },
  { key: 'broccoli', q: ['냉동 브로콜리 1kg'], inc: [/브로콜리|브로컬리/, /냉동/], exc: /분말|가루|스프|만두|믹스|라이스/, min: 250, max: 900 },
  { key: 'spinach', q: ['냉동 시금치 1kg', '시금치'], inc: [/시금치/], exc: /분말|가루|무침|된장국|페스토|파스타|즙|이유식|큐브/, min: 200, max: 1500 },
  { key: 'beansprout', q: ['콩나물'], inc: [/콩나물/], exc: /국|밥|무침|라면|해장|찜|불고기|소스|밀키트|황태/, min: 100, max: 800 },
  { key: 'tomato', q: ['방울토마토 1kg', '대추방울토마토 2kg'], inc: [/방울토마토/], exc: /스테비아|토망고|향|건조|주스|즙|절임|마토 |단마토|샤인/, min: 400, max: 1500 },
  { key: 'salad', q: ['샐러드 채소', '양상추 샐러드 500g', '샐러드 믹스 1kg'], inc: [/샐러드|양상추|어린잎/], exc: /드레싱|에그|불고기|닭|파스타|소스|크래미|감자|단호박|볼|용기|포켓|씨앗|치킨|리코타|마요|새우|연어|두부|도시락|토핑|큐브|키트|빵|샌드|훈제|콥|시저/, min: 400, max: 2500 },
  { key: 'mushroom', q: ['새송이버섯', '미니 새송이버섯 2kg'], inc: [/새송이/], exc: /병|다진|건조|분말|장조림|슬라이스 건|[4-9]kg|10kg/, min: 250, max: 1000 },
  { key: 'onion', q: ['양파 3kg'], inc: [/양파/], exc: /즙|가루|분말|링|칩|절임|장아찌|자색|깐|다진|후레이크|껍질|드레싱|소스|잼/, min: 80, max: 500 },
  { key: 'carrot', q: ['당근 1kg', '흙당근 3kg'], inc: [/당근/], exc: /즙|주스|가루|분말|라페|케이크|칩|다진|큐브|이유식|베이비|미니/, min: 120, max: 800 },
  { key: 'paprika', q: ['파프리카 1kg', '파프리카'], inc: [/파프리카/], exc: /가루|분말|파우더|시즈닝|훈제|소스|칩|건조/, min: 350, max: 1800 },
  { key: 'kimchi', q: ['포기김치 1kg', '배추김치 1kg'], inc: [/김치/], exc: /볶음|찌개|만두|전 |라면|소스|참치|시즈닝|가루|양념|속|주먹밥|덮밥|찜|우동|국수|갓|열무|파김치|깍두기|총각|백김치/, min: 350, max: 1500 },
  { key: 'curry', q: ['카레가루', '순카레 분말'], inc: [/카레/, /가루|분말|순카레|파우더/], exc: /즉석|3분|레토르트|컵|라면|우동|덮밥/, min: 500, max: 4000 },
  { key: 'pb', q: ['무가당 땅콩버터', '100% 땅콩버터'], inc: [/땅콩\s?버터|피넛\s?버터/], exc: /과자|쿠키|빵|샌드|초코|세트|파우더|분말|스틱|디스펜서|강아지|펫/, min: 700, max: 4000 },
  { key: 'cheese', q: ['모짜렐라 치즈 1kg'], inc: [/모짜렐라|모차렐라/], exc: /스틱|볼|핫도그|돈까스|피자 |떡|소시지|스트링/, min: 700, max: 3000 },
  { key: 'sesame', q: ['참기름 300ml'], inc: [/참기름/], exc: /세트|선물|김|공병|오일병|참기름병|빈 ?병|용기|디스펜서|스프레이/, min: 1200, max: 8000, div: 0.92 },
  { key: 'olive', q: ['엑스트라버진 올리브유 1L'], inc: [/엑스트라\s?버진/], exc: /스프레이|트러플|세트/, min: 900, max: 2500, div: 0.91 },
  { key: 'almond', q: ['구운 아몬드 1kg'], inc: [/아몬드/, /구운|볶은/], exc: /허니|버터|초코|슬라이스|가루|분태|브리즈|믹스|와사비|시즈닝/, min: 1000, max: 2600 },
];

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
const HEAD = { 'User-Agent': UA, 'Accept-Language': 'ko-KR,ko;q=0.9' };
const num = s => parseInt(String(s).replace(/,/g, ''), 10);
const strip = s => s.replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ').replace(/\s+/g, ' ').trim();
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(url, asJson) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), 15000);
  try {
    const res = await fetch(url, { headers: HEAD, signal: c.signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return asJson ? await res.json() : await res.text();
  } finally { clearTimeout(t); }
}

// 상품명에서 총 무게(g)를 읽는다. "100g (1/4/10개입)" 같은 선택형 표기는 가장 작은 단위(1개)로 본다.
function gramsFromName(name) {
  const n = name.replace(/\([^)]*\/[^)]*\)/g, ' ').replace(/\[[^\]]*\]/g, ' ');
  const egg = n.match(/(\d+)\s*구/);
  const w = n.match(/(\d+(?:\.\d+)?)\s*(kg|g|ml|L)(?![a-z])/i);
  if (!w) return egg ? num(egg[1]) * 50 : 0;
  const u = w[2].toLowerCase();
  let g = parseFloat(w[1]) * (u === 'kg' || u === 'l' ? 1000 : 1);
  const rest = n.slice(w.index + w[0].length);
  const c = rest.match(/^\s*(?:[xX×*]\s*(\d+)|,?\s*(\d+)\s*(?:개입|개|팩|입|봉|캔|통|병|매))/);
  if (c) { const k = num(c[1] || c[2]); if (k >= 2 && k <= 60) g *= k; }
  return g;
}

// ── 다나와: 가격비교 묶음 상품. 단위가격(원/100g)이 표기돼 있다.
async function danawa(q) {
  const html = await get('https://search.danawa.com/dsearch.php?query=' + encodeURIComponent(q) + '&sort=saveDESC&limit=40');
  return html.split(/<li[^>]*data-product-seq="/).slice(1).map(p => {
    const seq = p.slice(0, p.indexOf('"'));
    const nm = p.match(/<p[^>]*>\s*<a[^>]*>([\s\S]*?)<\/a>/);
    const name = nm ? strip(nm[1].replace(/<[^>]*>/g, '')) : '';
    const text = strip(p);
    const units = [];
    const re = /([\d,]+)원\/(100g|10g|1kg|100ml|1구)/g; let m;
    while ((m = re.exec(text))) { const v = num(m[1]); units.push({ '100g': v, '10g': v * 10, '1kg': v / 10, '100ml': v, '1구': v * 2 }[m[2]]); }
    if (!units.length) { const g = gramsFromName(name), pr = text.match(/([\d,]{4,})원/); if (g >= 200 && pr) units.push(num(pr[1]) / g * 100); }
    return { src: '다나와', name, units, url: 'https://prod.danawa.com/info/?pcode=' + seq };
  }).filter(x => x.name);
}
// ── 마켓컬리: 검색 API. 가격은 가장 작은 판매 단위 기준.
async function kurly(q) {
  const j = await get('https://api.kurly.com/search/v4/sites/market/normal-search?keyword=' + encodeURIComponent(q) + '&page=1&per_page=40', true);
  const list = (j.data && j.data.listSections && j.data.listSections[0] && j.data.listSections[0].data.items) || [];
  return list.filter(p => !p.isSoldOut).map(p => {
    const price = p.discountedPrice || p.salesPrice, g = gramsFromName(p.name);
    return { src: '마켓컬리', name: p.name, units: g >= 80 && price ? [price / g * 100] : [], url: 'https://www.kurly.com/goods/' + p.no };
  });
}
// ── 롯데온: 검색 페이지에 들어 있는 상품 정보.
async function lotteon(q) {
  const html = await get('https://www.lotteon.com/csearch/search/search?render=search&platform=pc&q=' + encodeURIComponent(q));
  const out = []; const re = /"spdNm"\s*:\s*"([^"]+)"\s*,\s*"spdNo"\s*:\s*"([^"]+)"[\s\S]{0,400}?"price"\s*:\s*(\d+)\s*,\s*"discountPrice"\s*:\s*(\d+)/g; let m;
  while ((m = re.exec(html))) {
    const name = m[1], price = num(m[4]) || num(m[3]), g = gramsFromName(name);
    out.push({ src: '롯데온', name, units: g >= 80 && price ? [price / g * 100] : [], url: 'https://www.lotteon.com/p/product/' + m[2] });
  }
  return out;
}
const SOURCES = [['다나와', danawa], ['마켓컬리', kurly], ['롯데온', lotteon]];

(async () => {
  const outPath = path.join(__dirname, '..', 'prices.json');
  const items = {}, okBySrc = {}, errBySrc = {};
  for (const it of ITEMS) {
    const cands = new Map();
    for (let qi = 0; qi < it.q.length; qi++) {
      for (const [sname, fn] of SOURCES) {
        if (qi > 0 && sname !== '다나와') continue;
        try {
          for (const p of await fn(it.q[qi])) {
            if (!it.inc.every(r => r.test(p.name)) || (it.exc && it.exc.test(p.name))) continue;
            for (let u of p.units) {
              u = Math.round(u / (it.div || 1));
              if (u < it.min || u > it.max) continue;
              const k = p.src + '|' + p.name, old = cands.get(k);
              if (!old || u < old.price) cands.set(k, { price: u, src: p.src, name: p.name.slice(0, 60), url: p.url });
            }
          }
          okBySrc[sname] = (okBySrc[sname] || 0) + 1;
        } catch (e) { errBySrc[sname] = (errBySrc[sname] || 0) + 1; }
        await sleep(350);
      }
    }
    // 같은 쇼핑몰에 같은 값으로 여러 번 올라온 상품은 하나만 남긴다
    const seen = new Set();
    const list = [...cands.values()].sort((a, b) => a.price - b.price).filter(c => !seen.has(c.src + c.price) && seen.add(c.src + c.price));
    if (!list.length) { console.log(it.key.padEnd(14), '후보 없음 (앱은 기본값 사용)'); continue; }
    // 가장 싼 3개 + 거기에 없는 쇼핑몰의 최저가 하나씩. 기준가는 가장 싼 3개의 가운데 값(미끼 상품 방지).
    const top = list.slice(0, 3);
    for (const [sname] of SOURCES) if (!top.some(t => t.src === sname)) { const b = list.find(c => c.src === sname); if (b) top.push(b); }
    const n = {}; for (const c of list) n[c.src] = (n[c.src] || 0) + 1;
    items[it.key] = { price: list[Math.min(1, list.length - 1)].price, low: list[0].price, n: list.length, by: n, top };
    console.log(it.key.padEnd(14), String(items[it.key].price).padStart(5), '원/100g |', top.map(t => t.src + ' ' + t.price).join(', '), '|', top[0].name.slice(0, 30));
  }
  console.log('요청 성공', okBySrc, '실패', errBySrc);
  // 접속이 막히거나 페이지 구조가 바뀌어 거의 못 받았으면, 지난 파일을 덮어쓰지 않고 실패로 끝낸다.
  if (Object.keys(items).length < 20) { console.error('수집된 품목이 너무 적어 저장하지 않습니다.'); process.exit(1); }
  // 다나와가 통째로 빠진 결과로, 다나와가 들어 있는 최근(48시간 이내) 자료를 덮어쓰지 않는다.
  // GitHub 서버에서는 다나와가 수집되지 않아, PC에서 올린 자료를 지키기 위한 장치다.
  if (!okBySrc['다나와']) {
    try {
      const old = JSON.parse(fs.readFileSync(outPath, 'utf8'));
      const ageH = (Date.now() - new Date(old.updated).getTime()) / 36e5;
      if ((old.sources || []).includes('다나와') && ageH < 48) {
        console.log(`다나와 수집 실패. 다나와가 포함된 ${ageH.toFixed(1)}시간 전 자료를 그대로 둡니다.`);
        return;
      }
    } catch (e) { /* 기존 파일이 없거나 깨졌으면 그냥 저장 */ }
  }
  fs.writeFileSync(outPath, JSON.stringify({ updated: new Date().toISOString(), sources: Object.keys(okBySrc), items }, null, 1));
  console.log('저장:', outPath, Object.keys(items).length + '/' + ITEMS.length);
})();
