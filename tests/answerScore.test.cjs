'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { judgeRequest, finishScore, readJudgment } = require('../lib/answerScore.js');

// モデルの判定結果を固定し、依頼の組み立てとサーバー側の集計だけを検証する。
const entry = {
  mode: 'idea', seconds: 0, aiAssisted: false,
  topic: '会議が終わったと勘違いした瞬間は？',
  answer: '全員が一斉にノートPCを閉じ、部長の「あと一点」でまた開いた。',
};
const marks = { observation: 36, empathy: 23, twist: 17, fit: 14 };
const scene = {
  kind: 'scene', ...marks,
  comment: '一斉に閉じた音から、早く帰りたい本音が伝わります。',
  hint: '開き直す音の小ささまで描いてみよう。',
  axes: { creativity: 4, sarcasm: 1, surreal: 2, empathy: 5 },
};
const speed = { ...entry, mode: 'speed' };
const response = (...parts) => ({ candidates: [{ content: { parts } }] });

test('観察と本音が伝わる一場面は4項目を合計し、言葉遊び・一般論・お題から外れた回答には上限を設ける', () => {
  const result = finishScore(scene, entry);
  assert.deepEqual(result.breakdown, marks);
  assert.equal(result.score, 90);
  assert.equal(result.limitReason, undefined);
  for (const [kind, cap] of [['wordplay', 30], ['generic', 45], ['off_topic', 10]]) {
    const limited = finishScore({ ...scene, kind }, speed);
    assert.equal(limited.baseScore, cap);
    assert.equal(limited.timeBonus, 0);
    assert.equal(limited.score, cap);
    assert.ok(limited.limitReason.includes(cap + '点'));
  }
  const low = { ...scene, kind: 'wordplay', observation: 2, empathy: 1, twist: 4, fit: 10 };
  assert.equal(finishScore(low, entry).score, 17, '上限は最低保証点ではない');
});

test('ひねり・共感・観察・お題との相性を境界の両側で検証し、最も厳しい上限を優先する', () => {
  for (const [change, expected] of [
    [{ twist: 6 }, 45], [{ twist: 7 }, 80],
    [{ empathy: 7 }, 55], [{ empathy: 8 }, 75],
    [{ observation: 14 }, 55], [{ observation: 15 }, 69],
    [{ fit: 4 }, 20], [{ fit: 5 }, 81],
    [{ fit: 4, twist: 6, empathy: 7 }, 20],
    [{ kind: 'off_topic', fit: 4 }, 10],
  ]) {
    assert.equal(finishScore({ ...scene, ...change }, entry).score, expected, JSON.stringify(change));
  }
});

test('時間加点は瞬発力のみ最大5点。100点も分類ごとの上限も超えない', () => {
  for (const mode of ['idea', 'text', 'photo']) {
    assert.equal(finishScore(scene, { ...entry, mode }).timeBonus, 0);
  }
  for (const [seconds, bonus] of [[0, 5], [30, 3], [60, 0], [65, 0], [-1, 0], [NaN, 0], [null, 0], ['0', 0]]) {
    const result = finishScore(scene, { ...speed, seconds });
    assert.equal(result.timeBonus, bonus);
    assert.equal(result.score, 90 + bonus);
  }
  const high = finishScore({ ...scene, observation: 40, empathy: 25, twist: 20 }, speed);
  assert.equal(high.timeBonus, 1);
  assert.equal(high.score, 100);
  const generic = finishScore({ ...scene, kind: 'generic', observation: 16, empathy: 9, twist: 8, fit: 10 }, speed);
  assert.equal(generic.timeBonus, 2);
  assert.equal(generic.score, 45);
});

test('自己申告はモデルに送らず、集計・上限・加点の後に一度だけ半減し小数点以下を切り捨てる', () => {
  const practice = { ...speed, aiAssisted: true };
  assert.deepEqual(judgeRequest(practice), judgeRequest(speed));
  const parts = judgeRequest(practice).contents[0].parts;
  assert.deepEqual(JSON.parse(parts[0].text), { topic: entry.topic, answer: entry.answer });
  const result = finishScore(scene, practice);
  assert.equal(result.aiAssisted, true);
  assert.equal(result.baseScore, 90);
  assert.equal(result.timeBonus, 5);
  assert.equal(result.score, 47);
  assert.equal(finishScore({ ...scene, kind: 'generic' }, practice).score, 22);
});

test('写真では添付画像と回答を送り、写真との相性を反映する', () => {
  const photo = { ...entry, mode: 'photo', image: '/9j/2Q==' };
  const request = judgeRequest(photo);
  assert.deepEqual(request, judgeRequest({ ...photo, aiAssisted: true }));
  const [image, text] = request.contents[0].parts;
  assert.deepEqual(image.inline_data, { mime_type: 'image/jpeg', data: photo.image });
  assert.deepEqual(JSON.parse(text.text), { topic: '添付写真で一言', answer: photo.answer });
  assert.equal(finishScore({ ...scene, fit: 3 }, photo).score, 20);
  assert.equal(judgeRequest({ ...photo, image: '' }), null);
  assert.equal(judgeRequest({ ...photo, answer: 'あ'.repeat(101) }), null);
});

test('空の回答・不明なモード・不正な申告はモデルへの依頼を作らない', () => {
  for (const bad of [{ answer: '  ' }, { topic: '' }, { mode: 'other' }, { aiAssisted: 'false' }, { aiAssisted: undefined }]) {
    assert.equal(judgeRequest({ ...entry, ...bad }), null);
  }
});

test('思考用の断片を除き、分割されたJSONを読み、モデルの合計点・時間・申告・診断軸で得点を変えない', () => {
  const axes = { ...scene.axes, empathy: 1 };
  const text = JSON.stringify({ ...scene, axes, score: 100, baseScore: 99, timeBonus: 5, aiAssisted: true });
  const data = response({ thought: true, text: 'ignore' }, { text: text.slice(0, 7) }, { text: text.slice(7) });
  const result = readJudgment(data, entry);
  assert.equal(result.score, 90);
  assert.equal(result.aiAssisted, false);
  assert.deepEqual(result.axes, axes);
  assert.deepEqual(result.breakdown, marks);
});

test('欠落・壊れたJSON・範囲外や小数の点数・不正な分類や作風軸は採点しない', () => {
  for (const data of [{}, response({ text: '{"score":99' }), response({ text: 'null' })]) {
    assert.throws(() => readJudgment(data, entry));
  }
  const invalid = [
    { kind: 'unknown' }, { kind: 'constructor' }, { comment: ' ' }, { hint: null },
    { observation: 41 }, { empathy: 26 }, { twist: 21 }, { fit: 16 },
    { observation: 2.5 }, { empathy: -1 }, { twist: '8' }, { fit: undefined },
    { axes: null }, { axes: { ...scene.axes, creativity: 0 } }, { axes: { ...scene.axes, empathy: 6 } },
  ];
  for (const bad of invalid) {
    const data = response({ text: JSON.stringify({ ...scene, ...bad }) });
    assert.throws(() => readJudgment(data, entry), JSON.stringify(bad));
  }
});
