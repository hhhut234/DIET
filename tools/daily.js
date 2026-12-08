// 이 PC에서 매일 한 번: 가격을 모아 prices.json 이 바뀌었으면 GitHub 에 올린다.
// 작업 스케줄러 "DIET_prices_daily" 가 실행한다. 손으로 돌릴 때: node tools/daily.js
// GitHub 서버에서는 다나와가 수집되지 않아, 다나와 가격은 이 스크립트가 맡는다.
const { spawnSync } = require('child_process');
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), logPath = path.join(__dirname, 'daily.log');
const env = { ...process.env, GIT_TERMINAL_PROMPT: '0' };

function log(msg) {
  const line = new Date().toLocaleString('sv-SE') + ' ' + msg + '\n';
  process.stdout.write(line);
  let old = '';
  try { old = fs.readFileSync(logPath, 'utf8'); } catch (e) { /* 첫 실행 */ }
  fs.writeFileSync(logPath, (old + line).split('\n').slice(-200).join('\n')); // 최근 200줄만 남긴다
}
function run(cmd, args) {
  const r = spawnSync(cmd, args, { cwd: root, env, encoding: 'utf8', windowsHide: true, timeout: 15 * 60 * 1000 });
  return { code: r.status === null ? -1 : r.status, out: ((r.stdout || '') + (r.stderr || '')).trim() };
}
function git(...args) { return run('git', args); }
function die(msg) { log('실패: ' + msg); process.exit(1); }

let r = git('pull', '-q', '--rebase', '--autostash', 'origin', 'main');
if (r.code) die('git pull ' + r.out.slice(-300));

r = run(process.execPath, [path.join(__dirname, 'collect-prices.js')]);
const tail = r.out.split('\n').slice(-3).join(' / ');
if (r.code) die('수집 ' + tail);

let p;
try { p = JSON.parse(fs.readFileSync(path.join(root, 'prices.json'), 'utf8')); } catch (e) { die('prices.json 읽기 ' + e.message); }
const summary = `${Object.keys(p.items).length}개 품목, ${p.sources.join('·')}`;
if (!p.sources.includes('다나와')) { git('checkout', '--', 'prices.json'); die('다나와가 빠져 올리지 않음 (' + tail + ')'); }

if (!git('status', '--porcelain', '--', 'prices.json').out) { log('변동 없음 (' + summary + ')'); process.exit(0); }
r = git('commit', '-q', '-m', '가격 갱신 (PC)', '--', 'prices.json');
if (r.code) die('git commit ' + r.out.slice(-300));
r = git('push', '-q', 'origin', 'main');
if (r.code) die('git push ' + r.out.slice(-300));
log('올림 (' + summary + ')');
