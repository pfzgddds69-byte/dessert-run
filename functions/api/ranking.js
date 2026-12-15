// Cloudflare Pages Function. Bind a D1 database named DB in Pages settings.
const leaderboardSchema = `
  CREATE TABLE IF NOT EXISTS leaderboard (
    player_id TEXT PRIMARY KEY, nickname TEXT NOT NULL,
    meters INTEGER NOT NULL DEFAULT 0, score INTEGER NOT NULL DEFAULT 0,
    stage TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )
`;
const nicknameSchema = `
  CREATE TABLE IF NOT EXISTS player_nicknames (
    player_id TEXT PRIMARY KEY, nickname TEXT NOT NULL UNIQUE
  )
`;
const guestName = '달콤한 모험가';
const headers = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store'
};

function reply(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers });
}

async function database(db) {
  await db.batch([db.prepare(leaderboardSchema), db.prepare(nicknameSchema)]);
  return db;
}

function validPlayerId(id) {
  return typeof id === 'string' && /^[a-zA-Z0-9_.-]{8,128}$/.test(id);
}

function normalizeName(name) {
  return typeof name === 'string' ? name.normalize('NFC').trim() : '';
}

async function registerNickname(db, playerId, nickname) {
  if (!nickname || nickname.length > 12 || nickname === guestName) {
    return reply({ error: '다른 닉네임을 입력해 줘!' }, 400);
  }
  const result = await db.prepare(`
    INSERT INTO player_nicknames (player_id, nickname)
    SELECT ?, ? WHERE NOT EXISTS (
      SELECT 1 FROM player_nicknames WHERE nickname = ? AND player_id <> ?
    )
    ON CONFLICT(player_id) DO UPDATE SET nickname = excluded.nickname
  `).bind(playerId, nickname, nickname, playerId).run();
  if (!result.meta.changes) {
    return reply({ error: '이미 사용 중인 닉네임이야!' }, 409);
  }
  return reply({ ok: true });
}

export async function onRequestGet({ env }) {
  if (!env.DB) return reply({ error: '온라인 랭킹 데이터베이스 연결이 필요해요.' }, 503);
  try {
    const db = await database(env.DB);
    const { results } = await db.prepare(`
      SELECT COALESCE(own.nickname, CASE WHEN reserved.player_id IS NULL
        THEN best.nickname ELSE ? END) AS name, best.meters, best.score, best.stage
      FROM leaderboard AS best
      LEFT JOIN player_nicknames AS own ON own.player_id = best.player_id
      LEFT JOIN player_nicknames AS reserved ON reserved.nickname = best.nickname
      WHERE best.meters > 0
      ORDER BY best.meters DESC, best.score DESC, best.updated_at ASC
      LIMIT 10
    `).bind(guestName).all();
    return reply({ ranking: results || [] });
  } catch {
    return reply({ error: '랭킹을 불러올 수 없어요.' }, 503);
  }
}

export async function onRequestPost({ request, env }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return reply({ error: '잘못된 요청이에요.' }, 400);
  }
  if (!body || !validPlayerId(body.playerId)) {
    return reply({ error: '잘못된 플레이어 정보예요.' }, 400);
  }
  if (!env.DB) return reply({ error: '온라인 랭킹 데이터베이스 연결이 필요해요.' }, 503);

  try {
    const db = await database(env.DB);
    const { playerId, meters, score } = body;
    const name = normalizeName(body.name);
    if (body.action === 'nickname') return await registerNickname(db, playerId, name);
    if (!name || name.length > 12 ||
        !Number.isSafeInteger(meters) || meters < 1 || meters > 10_000_000 ||
        !Number.isSafeInteger(score) || score < 0 || score > 1_000_000_000) {
      return reply({ error: '잘못된 기록이에요.' }, 400);
    }
    const stage = typeof body.stage === 'string' ? body.stage.slice(0, 30) : '';
    await db.prepare(`
      INSERT INTO leaderboard (player_id, nickname, meters, score, stage)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(player_id) DO UPDATE SET nickname = excluded.nickname,
        meters = excluded.meters, score = excluded.score, stage = excluded.stage,
        updated_at = CURRENT_TIMESTAMP
      WHERE excluded.meters > leaderboard.meters OR (
        excluded.meters = leaderboard.meters AND excluded.score > leaderboard.score
      )
    `).bind(playerId, name, meters, score, stage).run();
    return reply({ ok: true });
  } catch {
    return reply({ error: '온라인에서 저장할 수 없어요.' }, 503);
  }
}
