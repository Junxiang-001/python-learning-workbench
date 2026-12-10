/* 错题 → 复习卡 桥接测试：node tools/wrongbook-bridge.test.js
 * 覆盖：错题卡生成、幂等、队列合并、评「熟了」后毕业。
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const context = { window: {}, document: { readyState: 'complete', getElementById: () => null }, console };
context.globalThis = context;
vm.createContext(context);
for (const f of ['pyexec.js', 'exercises-bank.js', 'exercises.js', 'data-review.js', 'review.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), context, { filename: f });
}
const R = context.window.PythonReview;
const api = context.window.PythonExercises;
const REVIEWS = vm.runInContext('CODE_REVIEWS', context);

assert.ok(R.buildWrongCards, 'review.js 应当导出 buildWrongCards');
assert.ok(R.mergeWrongIntoQueue, 'review.js 应当导出 mergeWrongIntoQueue');

const exercises = api.exercises;
const hello = exercises.find(e => e.id === 'hello');
assert.ok(hello, '题库里有 hello');

// --- 错题本为空：不生成任何卡 ---
assert.equal(R.buildWrongCards(exercises, {}, {}, {}).length, 0, '没有错题时不该生成卡');
assert.equal(R.buildWrongCards(exercises, null, {}, {}).length, 0, 'progress 为 null 时不该崩');

// --- 一道错题 → 一张卡 ---
const prog = { hello: { inWrongBook: true, wrongCount: 3, passed: false } };
const cards = R.buildWrongCards(exercises, prog, {}, {});
assert.equal(cards.length, 1, '一道错题生成一张卡');
const c = cards[0];
assert.equal(c.id, 'ex-hello', '卡 id 带 ex- 前缀，避免和普通卡撞');
assert.equal(c.fromExercise, 'hello');
assert.equal(c.wrongCount, 3);
assert.ok(c.front.includes('打印第一句话'), '正面要含题目标题');
assert.ok(c.front.includes('做错过 3 次'), '正面要写明错了几次');
assert.ok(c.back.includes(hello.solution), '背面要含参考答案');
assert.equal(c.ch, 'ch01', '章节号取自题目');
assert.ok(c.topic.startsWith('错题'), 'topic 标成错题');

// --- 幂等：重复生成不产生第二张 ---
assert.equal(R.buildWrongCards(exercises, prog, {}, {}).length, 1, '重复生成不产生第二张');

// --- 已经做对的题不进错题本 ---
const prog2 = { hello: { inWrongBook: false, wrongCount: 3, passed: true } };
assert.equal(R.buildWrongCards(exercises, prog2, {}, {}).length, 0, '已做对的不生成卡');

// --- 题库被删过的 id：跳过而不是崩 ---
const prog3 = { 'no-such-exercise': { inWrongBook: true, wrongCount: 1 } };
assert.equal(R.buildWrongCards(exercises, prog3, {}, {}).length, 0, '题库里没有的 id 要跳过');

// --- 带代码评审的题：背面补上「为什么这样写」 ---
const withReview = exercises.find(e => REVIEWS.some(r => r.id === e.id));
const rev = REVIEWS.find(r => r.id === withReview.id);
const rc = R.buildWrongCards([withReview], { [withReview.id]: { inWrongBook: true, wrongCount: 1 } }, { [withReview.id]: rev }, {});
assert.equal(rc.length, 1);
assert.ok(rc[0].back.includes(rev.point), '有评审时背面要带上评审结论');

// --- 队列合并：错题卡排在普通卡前面 ---
const base = R.buildQueue(R.CARDS, {}, '2026-11-06', { newLimit: 3 });
const merged = R.mergeWrongIntoQueue(base, cards, {}, '2026-11-06');
assert.equal(merged.wrongDue, 1, '错题卡算进 wrongDue');
assert.equal(merged.queue[0].id, 'ex-hello', '错题卡排在最前面');
assert.equal(merged.queue.length, base.length + 1, '不丢普通卡');
assert.equal(new Set(merged.queue.map(x => x.id)).size, merged.queue.length, '队列里没有重复卡');

// --- 合并去重：错题卡已经在 base 里时不重复 ---
const baseWithWrong = [{ id: 'ex-hello', ch: 'ch01', front: 'x', back: 'y' }].concat(base);
const m2 = R.mergeWrongIntoQueue(baseWithWrong, cards, {}, '2026-11-06');
assert.equal(m2.queue.filter(x => x.id === 'ex-hello').length, 1, '同一张卡不排两次');

// --- 已复习过、还没到期的错题卡今天不来 ---
const future = { 'ex-hello': { due: '2026-12-31', interval: 15, reps: 3 } };
const m3 = R.mergeWrongIntoQueue(base, cards, future, '2026-11-06');
assert.equal(m3.wrongDue, 0, '没到期的错题卡今天不排');
assert.equal(m3.queue.length, base.length, '队列里没有它');

// --- 到期的错题卡要排进来 ---
const past = { 'ex-hello': { due: '2026-11-01', interval: 3, reps: 1 } };
const m4 = R.mergeWrongIntoQueue(base, cards, past, '2026-11-06');
assert.equal(m4.wrongDue, 1, '到期的错题卡要排进来');
assert.equal(m4.queue[0].id, 'ex-hello', '仍然排在最前面');

// --- 错题卡评「熟了」之后的排期：和普通卡同一套算法 ---
const s0 = R.nextState(null, 'good', '2026-11-06');
assert.equal(s0.due, '2026-11-09', '错题卡第一次熟了也是 3 天后');
const s1 = R.nextState(s0, 'again', '2026-11-09');
assert.equal(s1.due, '2026-11-09', '忘了就当天再来');
assert.equal(s1.lapses, 1);

console.log(`错题→复习卡桥接测试通过：${cards.length} 张卡生成正确、幂等、队列合并与排期全部符合预期`);
