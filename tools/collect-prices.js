// 다나와 가격비교 검색 결과에서 품목별 100g당 최저가 후보를 모아 prices.json 으로 저장한다.
// 실행: node tools/collect-prices.js   (Node 18 이상, 외부 패키지 없음)
const fs = require('fs');
const path = require('path');

// key: 앱의 품목 키. q: 검색어들. inc: 상품명에 모두 있어야 하는 패턴. exc: 있으면 제외.
// min/max: 100g당 가격의 정상 범위(엉뚱한 상품 걸러내기). div: 환산 계수(마른 쌀→밥 등).
const ITEMS = [
  { key: 'chicken:easy', q: ['닭가슴살 100g 30팩', '닭가슴살 스팀 100g 30팩'], inc: [/닭가슴살/], exc: /볶음밥|만두|소시지|비엔나|큐브|칩|육포|꼬치|핫도그|볼|곤약|껍질|생 닭|IQF|가라아게|너겟|텐더/, min: 900, max: 2500 },
  { key: 'chicken:cook', q: ['냉동 닭가슴살 IQF 2kg', '냉동 생 닭가슴살 2kg', '곰곰 냉동 닭가슴살'], inc: [/닭가슴살|닭 가슴살/, /냉동|IQF/], exc: /스팀|훈제|소스|가라아게|볶음밥|껍질|큐브|그릴|수비드|만두|100g|스테이크|너겟|텐더|슬라이스 햄/, min: 500, max: 1500 },
  { key: 'pork', q: ['돼지 뒷다리살 1kg', '한돈 뒷다리 수육용'], inc: [/뒷다리/], exc: /양념|족|햄|사골|육포|간장|제육|불백/, min: 700, max: 2500 },
  { key: 'fish', q: ['틸라피아 필렛', '동태포 1kg', '냉동 흰살생선 순살'], inc: [/틸라피아|동태|대구|흰살|명태|팡가시우스/, /필렛|포|순살/], exc: /까스|튀김|전 |어묵|너겟|스틱|북어|황태|채|10kg|20kg/, min: 700, max: 3500 },
  { key: 'tofu', q: ['두부 300g', '풀무원 두부 부침용'], inc: [/두부/], exc: /면|크로켓|프라이드|텐더|바 |과자|연두부|순두부|유부|스낵|비지|김치|브리또|라구|너겟|봉|큐브|칩|푸딩/, min: 250, max: 1000 },
  { key: 'egg:easy', q: ['구운란 30구'], inc: [/구운|훈제|군계란|맥반석/, /30구/], exc: /메추리/, min: 400, max: 1300 },
  { key: 'egg:cook', q: ['계란 30구 대란', '무항생제 계란 30구', '신선란 대란 30구'], inc: [/계란|달걀|란/, /30구/], exc: /구운|훈제|군계란|맥반석|메추리|반숙|액란|감동란/, min: 350, max: 1100 },
  { key: 'yogurt', q: ['그릭요거트 무가당', '그릭요거트 플레인 대용량'], inc: [/그릭/, /무가당|플레인/], exc: /드링크|파우더|메이커|가루|스타터|유산균|락토프리 80/, min: 500, max: 1600 },
  { key: 'whey', q: ['WPC 프로틴 1kg', '유청단백질 WPC'], inc: [/WPC|웨이|유청/], exc: /게이너|산양|스틱|하이뮨|셀렉스|초유/, min: 2000, max: 6000 },
  { key: 'rice:easy', q: ['현미밥 210g 24개', '햇반 발아현미 210g'], inc: [/현미/, /밥|햇반/], exc: /곤약|도시락|볶음|주먹/, min: 400, max: 900 },
  { key: 'rice:cook', q: ['현미 10kg', '현미 4kg'], inc: [/현미/], exc: /밥|가루|차 |과자|떡|누룽지|찹쌀|찰현미|흑미|쌀눈|효소|현미유|식초|뻥/, min: 200, max: 600, div: 2.3 },
  { key: 'sweet', q: ['고구마 3kg', '꿀고구마 5kg'], inc: [/고구마/], exc: /말랭이|칩|군고구마|냉동|스틱|빵|라떼|가루|전분|순|줄기|아이스|맛탕|당면|무스|페이스트/, min: 150, max: 700 },
  { key: 'oat', q: ['퀵오트밀 1kg', '오트밀 1kg'], inc: [/오트/], exc: /음료|우유|쿠키|그래놀라|시나몬|컵|바 |드링크|밀크|쉐이크/, min: 300, max: 1200 },
  { key: 'banana', q: ['바나나 1송이', '바나나 2kg'], inc: [/바나나/], exc: /칩|냉동|우유|맛|건조|믹스|과자|세트|막대|킥|파우더/, min: 150, max: 800 },
  { key: 'blueberry', q: ['냉동 블루베리 1kg'], inc: [/블루베리/, /냉동/], exc: /트리플|믹스|농축|잼|다이스/, min: 400, max: 1600 },
  { key: 'cabbage', q: ['양배추 1통', '양배추'], inc: [/양배추/], exc: /즙|환|진액|분말|가루|미니|방울|적양|빨간|적채|컷팅|다진|채 |샐러드|김치|브로콜리|절임|쌈/, min: 100, max: 500 },
  { key: 'broccoli', q: ['냉동 브로콜리 1kg'], inc: [/브로콜리|브로컬리/, /냉동/], exc: /분말|가루|스프|만두|믹스|라이스/, min: 250, max: 900 },
  { key: 'tomato', q: ['방울토마토 1kg', '대추방울토마토 2kg'], inc: [/방울토마토/], exc: /스테비아|토망고|향|건조|주스|즙|절임|마토 /, min: 400, max: 1500 },
  { key: 'salad', q: ['양상추 샐러드 500g', '샐러드 채소 500g', '샐러드 믹스 1kg'], inc: [/샐러드|양상추|어린잎/], exc: /드레싱|에그|불고기|닭|파스타|소스|크래미|감자|단호박|볼|용기|포켓|씨앗|치킨|리코타|마요/, min: 400, max: 2500 },
  { key: 'mushroom', q: ['새송이버섯', '미니 새송이버섯 2kg'], inc: [/새송이/], exc: /병|다진|건조|분말|장조림|슬라이스 건|[4-9]kg|10kg/, min: 250, max: 1000 },
  { key: 'olive', q: ['엑스트라버진 올리브유 1L'], inc: [/엑스트라\s?버진/], exc: /스프레이|트러플|세트/, min: 900, max: 2500, div: 0.91 },
  { key: 'almond', q: ['구운 아몬드 1kg'], inc: [/아몬드/, /구운|볶은/], exc: /허니|버터|초코|슬라이스|가루|분태|브리즈|믹스|와사비|시즈닝/, min: 1000, max: 2500 },
  { key: 'shrimp', q: ['냉동 새우살 1kg', '칵테일새우 1kg'], inc: [/새우/], exc: /튀김|까스|볶음밥|만두|젓|건새우|과자|버거|완자|깡|칩|스낵|장|라면|교자/, min: 1000, max: 4500 },
  { key: 'tuna', q: ['동원참치 라이트스탠다드', '참치캔 살코기'], inc: [/참치/, /라이트|살코기|스탠다드/], exc: /고추|야채|짜장|마요|김치|죽|펫|고양이|강아지|볶음/, min: 600, max: 2500 },
  { key: 'beef', q: ['소고기 우둔 1kg', '호주산 홍두깨살 1kg', '소고기 설도 1kg'], inc: [/우둔|홍두깨|설도/], exc: /육포|장조림|사골|양념|불고기 양념|1\+\+/, min: 1500, max: 6000 },
  { key: 'bread', q: ['통밀식빵'], inc: [/통밀|로만밀/, /식빵/], exc: /믹스|가루/, min: 300, max: 1500 },
  { key: 'tortilla', q: ['통밀 또띠아'], inc: [/통밀/, /또띠아|토르티야|또르띠아/], exc: /칩|피자/, min: 500, max: 3000 },
  { key: 'soba', q: ['메밀면', '메밀국수 건면'], inc: [/메밀/, /면|국수|소바/], exc: /컵|냉면|육수|비빔|세트|쯔유|막국수 양념/, min: 300, max: 1600 },
  { key: 'pasta', q: ['통밀 파스타', '통밀 스파게티 500g'], inc: [/통밀|인테그랄레/], exc: /소스|컵|밀키트/, min: 400, max: 1500 },
  { key: 'potato', q: ['감자 3kg', '수미감자 5kg'], inc: [/감자/], exc: /칩|튀김|전분|가루|샐러드|떡|수제비|탕|핫도그|조림|고구마|해쉬|웨지|냉동|깐/, min: 150, max: 700 },
  { key: 'pumpkin', q: ['미니 단호박 3kg', '단호박 5kg'], inc: [/단호박/], exc: /가루|분말|죽|스프|샐러드|냉동|칩|즙|식혜|떡|씨|퓨레/, min: 150, max: 900 },
  { key: 'soymilk', q: ['매일두유 99.9 950ml', '무가당 두유 950ml'], inc: [/두유/, /무가당|99\.9|무첨가/], exc: /분말|메이커|제조기/, min: 150, max: 500 },
  { key: 'apple', q: ['사과 3kg 가정용', '부사 사과 5kg'], inc: [/사과/], exc: /즙|주스|칩|식초|잼|말랭이|퓨레|향|농축|젤리|음료/, min: 250, max: 1500 },
  { key: 'onion', q: ['양파 3kg'], inc: [/양파/], exc: /즙|가루|분말|링|칩|절임|장아찌|자색|깐|다진|후레이크|껍질/, min: 80, max: 500 },
];

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
const num = s => parseInt(String(s).replace(/,/g, ''), 10);
const strip = s => s.replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ').replace(/\s+/g, ' ').trim();
const sleep = ms => new Promise(r => setTimeout(r, ms));

// 한 상품 블록에서 100g당 가격 후보들을 뽑는다.
function unitPrices(text, name) {
  const out = [];
  const re = /([\d,]+)원\/(100g|10g|1kg|100ml|1구)/g;
  let m;
  while ((m = re.exec(text))) {
    const v = num(m[1]);
    const per100 = { '100g': v, '10g': v * 10, '1kg': v / 10, '100ml': v, '1구': v * 2 }[m[2]];
    out.push(per100);
  }
  if (!out.length) {
    // 단위가격 표기가 없으면 상품명 무게와 첫 가격으로 계산
    const w = name.match(/(\d+(?:\.\d+)?)\s*(kg|g)\b/i);
    const p = text.match(/([\d,]{4,})원/);
    if (w && p) {
      const grams = parseFloat(w[1]) * (w[2].toLowerCase() === 'kg' ? 1000 : 1);
      if (grams >= 200) out.push(num(p[1]) / grams * 100);
    }
  }
  return out;
}

async function search(q) {
  const url = 'https://search.danawa.com/dsearch.php?query=' + encodeURIComponent(q) + '&sort=saveDESC&limit=40';
  const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'ko-KR,ko;q=0.9' } });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const html = await res.text();
  const parts = html.split(/<li[^>]*data-product-seq="/).slice(1);
  return parts.map(p => {
    const seq = p.slice(0, p.indexOf('"'));
    const block = p.slice(0, p.indexOf('</li>') > 0 ? p.lastIndexOf('</li>') : p.length);
    const nm = block.match(/<p[^>]*>\s*<a[^>]*>([\s\S]*?)<\/a>/);
    const name = nm ? strip(nm[1].replace(/<[^>]*>/g, '')) : '';
    return { seq, name, text: strip(block) };
  }).filter(x => x.name);
}

(async () => {
  const outPath = path.join(__dirname, '..', 'prices.json');
  let prev = {};
  try { prev = JSON.parse(fs.readFileSync(outPath, 'utf8')).items || {}; } catch (e) {}
  const items = {};
  for (const it of ITEMS) {
    const cands = new Map();
    for (const q of it.q) {
      try {
        for (const p of await search(q)) {
          if (!it.inc.every(r => r.test(p.name)) || (it.exc && it.exc.test(p.name))) continue;
          for (let u of unitPrices(p.text, p.name)) {
            u = Math.round(u / (it.div || 1));
            if (u < it.min || u > it.max) continue;
            const old = cands.get(p.seq);
            if (!old || u < old.price) cands.set(p.seq, { price: u, name: p.name.slice(0, 60), url: 'https://prod.danawa.com/info/?pcode=' + p.seq });
          }
        }
      } catch (e) { console.error(it.key, q, e.message); }
      await sleep(500);
    }
    const seen = new Set();
    const list = [...cands.values()].sort((a, b) => a.price - b.price).filter(c => !seen.has(c.name) && seen.add(c.name));
    if (list.length) {
      // 최저가 하나는 미끼 상품일 수 있어, 가장 싼 3개의 가운데 값을 기준가로 쓴다.
      const top = list.slice(0, 3);
      items[it.key] = { price: top[Math.min(1, top.length - 1)].price, low: top[0].price, n: list.length, top };
      console.log(it.key.padEnd(14), String(items[it.key].price).padStart(5), '원/100g  최저', top[0].price, '|', top[0].name);
    } else console.log(it.key.padEnd(14), '후보 없음 (앱은 기본값 사용)');
  }
  // 접속이 막히거나 페이지 구조가 바뀌어 거의 못 받았으면, 지난 파일을 덮어쓰지 않고 실패로 끝낸다.
  if (Object.keys(items).length < 15) { console.error('수집된 품목이 너무 적어 저장하지 않습니다.'); process.exit(1); }
  fs.writeFileSync(outPath, JSON.stringify({ updated: new Date().toISOString(), source: '다나와 가격비교', items }, null, 1));
  console.log('저장:', outPath, Object.keys(items).length + '/' + ITEMS.length);
})();
