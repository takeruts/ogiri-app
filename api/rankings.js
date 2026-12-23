'use strict';

const { createClient } = require('@supabase/supabase-js');

const MARKER = '【あるある採点】%';
const PAGE_SIZE = 500;
const TOP_LIMIT = 100;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// 新採点の行に限定してからページ分割・集計する。履歴自体は変更しない。
function newScores(db, columns, options) {
  return db.from('game_history').select(columns, options).like('comment', MARKER);
}

function rows(result) {
  if (result.error || !Array.isArray(result.data)) throw new Error('Ranking data unavailable');
  return result.data;
}

function byScore(a, b) {
  return b.score - a.score ||
    (a.answer_time ?? Infinity) - (b.answer_time ?? Infinity) ||
    a.id.localeCompare(b.id);
}

// 公開する回答と表示名だけを上位100件に絞って追加取得する。
async function publicScores(db, best) {
  if (!best.length) return [];
  const details = rows(await newScores(db, 'id,answer,created_at,nickname_id')
    .in('id', best.map(row => row.id)));
  const answers = new Map(details.map(row => [row.id, row]));
  const ids = [...new Set(details.map(row => row.nickname_id).filter(Boolean))];
  const names = new Map();
  if (ids.length) {
    const nicknames = rows(await db.from('nicknames').select('id,nickname').in('id', ids));
    for (const row of nicknames) names.set(row.id, row.nickname);
  }
  return best.map(({ id, topic, score, answer_time }) => {
    const detail = answers.get(id);
    if (!detail) throw new Error('Ranking changed while loading');
    return {
      id, topic, score, answer_time, answer: detail.answer, created_at: detail.created_at,
      nickname: names.get(detail.nickname_id) || '匿名ユーザー',
    };
  });
}

async function loadRankings(db, userId) {
  const users = new Map();
  const topics = new Map();
  let best = [];
  let offset = 0;
  let total;

  // 作成順で読み、集計開始後に新規投稿が増えても先頭からずれないようにする。
  do {
    const page = await newScores(db, 'id,topic,score,answer_time,user_id',
      offset === 0 ? { count: 'exact' } : undefined)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .range(offset, Math.min(total ?? Infinity, offset + PAGE_SIZE) - 1);
    const batch = rows(page);
    if (!offset) {
      total = page.count;
      if (!Number.isSafeInteger(total) || total < 0) throw new Error('Ranking count unavailable');
    }
    if (!batch.length && offset < total) throw new Error('Incomplete ranking data');

    for (const row of batch) {
      const { topic, score, answer_time, user_id } = row;
      const t = topics.get(topic) || { topic, challenge_count: 0, sum: 0, best_score: 0, fastest_time: null };
      t.challenge_count++;
      t.sum += score;
      t.best_score = Math.max(t.best_score, score);
      if (answer_time != null) t.fastest_time = Math.min(t.fastest_time ?? Infinity, answer_time);
      topics.set(topic, t);
      // ゲストの回答は高得点と人気お題に含め、個人の平均順位からのみ除外。
      if (user_id) {
        const u = users.get(user_id) || { count: 0, sum: 0 };
        u.count++;
        u.sum += score;
        users.set(user_id, u);
      }
    }
    best = best.concat(batch).sort(byScore).slice(0, TOP_LIMIT);
    offset += batch.length;
  } while (offset < total);

  const popularTopics = [...topics.values()]
    .sort((a, b) => b.challenge_count - a.challenge_count || a.topic.localeCompare(b.topic, 'ja'))
    .slice(0, TOP_LIMIT)
    .map(({ sum, ...t }) => ({ ...t, average_score: Math.round(sum * 10 / t.challenge_count) / 10 }));

  const me = users.get(userId);
  let nationalRank = null;
  if (me) {
    nationalRank = 1;
    for (const other of users.values()) {
      if (other.sum * me.count > me.sum * other.count) nationalRank++;
    }
  }
  const topScores = await publicScores(db, best);
  return { topScores, popularTopics, nationalRank, totalUsers: users.size };
}

module.exports = async function rankings(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'GET only' });
  }
  const userId = req.query?.userId;
  if (userId !== undefined && (typeof userId !== 'string' || !UUID.test(userId))) {
    return res.status(400).json({ error: 'Invalid userId' });
  }
  try {
    const db = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
      { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
    return res.status(200).json(await loadRankings(db, userId?.toLowerCase()));
  } catch {
    return res.status(503).json({ error: 'ランキングを取得できませんでした。' });
  }
};
