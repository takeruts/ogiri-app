'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const code = fs.readFileSync(path.join(__dirname, '../api/rankings.js'), 'utf8');
const mark = '【あるある採点】';
const a = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const b = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const c = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const score = (id, points, extra = {}) => ({
  id: String(id).padStart(5, '0'), topic: '今日のお題', answer: '一言' + id, score: points,
  user_id: a, nickname_id: 'n1', created_at: '2026-12-22T12:00:00Z',
  comment: mark + 'コメント', answer_time: 10, ...extra,
});

// Supabase の絞り込み・並び順・ページ範囲を再現し、実データには接続しない。
function fixture(history = [], failTable) {
  const calls = [];
  const db = {
    from(table) {
      const call = { table };
      calls.push(call);
      let result = table === 'game_history' ? [...history] : [
        { id: 'n1', nickname: '笑子', device_id: 'PRIVATE' },
      ];
      return {
        select(fields, options) { call.fields = fields.split(','); call.count = options?.count; return this; },
        like(key, pattern) {
          call.like = [key, pattern];
          result = result.filter(row => row[key]?.startsWith(pattern.slice(0, -1)));
          return this;
        },
        order(field) { (call.order ||= []).push(field); return this; },
        range(from, to) { call.range = [from, to]; return this; },
        in(key, values) { result = result.filter(row => values.includes(row[key])); return this; },
        then(resolve) {
          if (table === failTable) return resolve({ data: null, error: { message: 'PRIVATE' } });
          if (call.order) {
            result.sort((x, y) => x.created_at.localeCompare(y.created_at) || x.id.localeCompare(y.id));
          }
          const count = call.count ? result.length : null;
          if (call.range) result = result.slice(call.range[0], call.range[1] + 1);
          const data = result.map(row => Object.fromEntries(call.fields.map(k => [k, row[k]])));
          resolve({ data, count, error: null });
        },
      };
    },
  };
  const mod = {};
  vm.runInNewContext(code, {
    module: mod, process: { env: {} },
    require(name) {
      assert.equal(name, '@supabase/supabase-js');
      return { createClient: () => db };
    },
  });
  async function get(userId, method = 'GET') {
    const res = {
      headers: {},
      setHeader(key, value) { this.headers[key] = value; },
      status(value) { this.code = value; return this; },
      json(value) { this.body = JSON.parse(JSON.stringify(value)); },
    };
    await mod.exports({ method, query: { userId } }, res);
    return res;
  }
  return { calls, get };
}

test('新基準の記録がなければ0件。旧記録・文中の印・nullは除外し、旧ビューを使わない', async () => {
  const { get, calls } = fixture([score(1, 99, { comment: '旧採点' }),
    score(2, 100, { comment: '旧' + mark }), score(3, 100, { comment: null })]);
  const res = await get(a);
  assert.equal(res.code, 200);
  assert.deepEqual(res.body, { topScores: [], popularTopics: [], nationalRank: null, totalUsers: 0 });
  assert.deepEqual(calls.map(q => q.table), ['game_history']);
  assert.deepEqual(calls[0].like, ['comment', mark + '%']);
  assert.match(res.headers['Cache-Control'], /no-store/);
});

test('新基準のみを通算。ゲストの一言も採用し、全国順位は会員の平均で同率を認める', async () => {
  const { get } = fixture([
    score(1, 70, { created_at: '2025-06-15T00:00:00Z', answer_time: 0 }),
    score(2, 90, { answer_time: null }),
    score(3, 80, { user_id: b, topic: '別のお題' }),
    score(4, 89, { user_id: c, topic: '別のお題' }),
    score(5, 90, { user_id: null, nickname_id: null, answer_time: 1 }),
    score(6, 100, { user_id: null, comment: '以前の評価' }),
  ]);
  const { body } = await get(a.toUpperCase());
  assert.equal(body.nationalRank, 2);
  assert.equal(body.totalUsers, 3);
  assert.equal((await get(b)).body.nationalRank, 2);
  assert.equal((await get(c)).body.nationalRank, 1);
  assert.equal((await get()).body.nationalRank, null);
  assert.equal((await get('dddddddd-dddd-4ddd-8ddd-dddddddddddd')).body.nationalRank, null);
  assert.deepEqual(body.topScores.map(s => s.answer), ['一言5', '一言2', '一言4', '一言3', '一言1']);
  assert.equal(body.topScores[0].nickname, '匿名ユーザー');
  assert.equal(body.topScores[1].nickname, '笑子');
  assert.doesNotMatch(JSON.stringify(body), /user_id|nickname_id|device_id|PRIVATE|comment|aaaaaaa/);
  assert.deepEqual(body.popularTopics[0], {
    topic: '今日のお題', challenge_count: 3, average_score: 83.3, best_score: 90, fastest_time: 0,
  });
});

test('複数ページから上位100件を取得。旧記録が何件あっても新基準の順位・平均を維持', async () => {
  const oldRows = Array.from({ length: 800 }, (_, i) => score(i, 100, { comment: '旧基準' }));
  const entries = Array.from({ length: 1040 }, (_, i) =>
    score(1000 + i, 70, { answer_time: 1040 - i, topic: 'お題' + (i % 200) }));
  entries.push(score(2100, 99, { user_id: b, topic: 'お題88' }));
  const { get, calls } = fixture([...oldRows, ...entries]);
  const { body, code } = await get(a);
  assert.equal(code, 200);
  assert.equal(body.topScores.length, 100);
  assert.equal(body.popularTopics.length, 100);
  assert.equal(body.topScores[0].score, 99);
  assert.equal(body.topScores[99].answer_time, 99);
  assert.equal(body.totalUsers, 2);
  assert.equal(body.nationalRank, 2);
  const pages = calls.filter(q => q.range);
  assert.ok(pages.length > 1);
  assert.ok(pages.every(q => !q.fields.includes('answer') && !q.fields.includes('comment')));
  for (const query of calls.filter(q => q.table === 'game_history')) {
    assert.deepEqual(query.like, ['comment', mark + '%']);
  }
});

test('失敗時は503。旧ランキングにも空結果にも変換しない', async () => {
  for (const table of ['game_history', 'nicknames']) {
    const res = await fixture([score(1, 50)], table).get();
    assert.equal(res.code, 503);
    assert.doesNotMatch(JSON.stringify(res.body), /PRIVATE|topScores/);
  }
});

test('UUIDでない指定やGET以外のアクセスはDB取得前に拒否', async () => {
  const { get, calls } = fixture();
  assert.equal((await get('other')).code, 400);
  assert.equal((await get([a])).code, 400);
  assert.equal((await get(a, 'POST')).code, 405);
  assert.equal(calls.length, 0);
});
