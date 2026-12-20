const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = process.cwd();

process.env.SESSION_SECRET = 'test_session_secret_rooms_phase24_32chars_min';
delete process.env.UPSTASH_REDIS_REST_URL;
delete process.env.UPSTASH_REDIS_REST_TOKEN;
delete process.env.KV_REST_API_URL;
delete process.env.KV_REST_API_TOKEN;
process.env.VERCEL_ENV = 'development';

const syncHandler = require('../api/sync');

async function callSync(body, token = '') {
  let statusCode = 200;
  let payload = null;
  const req = {
    method: 'POST',
    headers: {
      origin: 'http://localhost:8081',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body,
  };
  const res = {
    setHeader() {},
    status(c) {
      statusCode = c;
      return this;
    },
    json(data) {
      payload = data;
      return this;
    },
    end() {
      return this;
    },
  };
  await syncHandler(req, res);
  return { statusCode, payload };
}

test('Private room full lifecycle: create, 4-player cap, grade lock, ready, score clamp, late join block, reconnect, host transfer, auto-close', async () => {
  const code = 'EG-7391';
  const createRes = await callSync({
    action: 'create_room',
    room: {
      code,
      hostId: 'h1',
      hostName: 'أحمد',
      system: 'thanawiya',
      grade: '3sec',
      subject: 'physics',
      subjName: 'الفيزياء',
      players: [{ id: 'h1', name: 'أحمد', avatarType: 'science', isHost: true }],
    },
  });
  assert.equal(createRes.statusCode, 200);
  assert.equal(createRes.payload.ok, true);
  assert.equal(createRes.payload.room.code, code);
  assert.equal(createRes.payload.room.status, 'waiting');

  // Wrong grade blocked
  const wrongGrade = await callSync({
    action: 'join_room',
    code: 'eg 7391',
    userGrade: '2sec',
    player: { id: 'p_wrong', name: 'سالم' },
  });
  assert.match(wrongGrade.payload.roomError, /صف دراسي مختلف/);

  // Join players 2, 3, 4 (same grade)
  for (const pid of ['p2', 'p3', 'p4']) {
    const j = await callSync({
      action: 'join_room',
      code,
      userGrade: '3sec',
      player: { id: pid, name: `طالب ${pid}` },
    });
    assert.equal(j.payload.ok, true);
    assert.ok(!j.payload.roomError);
  }

  // 5th player blocked (cap = 4)
  const fifth = await callSync({
    action: 'join_room',
    code,
    userGrade: '3sec',
    player: { id: 'p5', name: 'طالب خامس' },
  });
  assert.match(fifth.payload.roomError, /مكتملة العدد/);

  // Ready toggle & score clamp
  const readyRes = await callSync({
    action: 'sync_room',
    code: 'eg-7391',
    updates: { playerReady: { id: 'p2', ready: false } },
  });
  assert.equal(readyRes.payload.room.players.find((p) => p.id === 'p2').ready, false);

  const scoreRes = await callSync({
    action: 'sync_room',
    code,
    updates: { playerScore: { id: 'p2', score: 999999 } },
  });
  assert.equal(scoreRes.payload.room.players.find((p) => p.id === 'p2').score, 50000);

  // Start match -> new late joiner blocked, existing player can reconnect
  await callSync({ action: 'sync_room', code, updates: { status: 'playing' } });
  const reconn = await callSync({
    action: 'join_room',
    code,
    userGrade: '3sec',
    player: { id: 'p2', name: 'طالب p2' },
  });
  assert.ok(reconn.payload.room);
  assert.ok(!reconn.payload.roomError);

  // Remove p4 so room has 3 players (<4) and verify new late joiner is blocked while playing
  await callSync({ action: 'sync_room', code, updates: { leavePlayerId: 'p4' } });
  const late = await callSync({
    action: 'join_room',
    code,
    userGrade: '3sec',
    player: { id: 'p6', name: 'متأخر' },
  });
  assert.match(late.payload.roomError, /بدأت بالفعل/);

  // Host leaves -> p2 becomes new host
  const hostLeave = await callSync({ action: 'sync_room', code, updates: { leavePlayerId: 'h1' } });
  assert.equal(hostLeave.payload.room.players.some((p) => p.id === 'p2' && p.isHost), true);
  assert.equal(hostLeave.payload.room.hostId, 'p2');

  // Remaining players leave -> auto-closes room and rejects joins
  await callSync({ action: 'sync_room', code, updates: { leavePlayerId: 'p2' } });
  const lastLeave = await callSync({ action: 'sync_room', code, updates: { leavePlayerId: 'p3' } });
  assert.equal(lastLeave.payload.room.status, 'closed');

  const afterClose = await callSync({
    action: 'join_room',
    code,
    userGrade: '3sec',
    player: { id: 'p7', name: 'بعد الإغلاق' },
  });
  assert.match(afterClose.payload.roomError, /لا توجد غرفة نشطة/);
});

test('PrivateRoomLobbyModal uses activeRoom safely with zero liveRoom dereferences and api/ stays strictly 3 files', () => {
  const modalSrc = fs.readFileSync(path.join(ROOT, 'src/screens/AdminRoomModals.js'), 'utf8');
  assert.equal((modalSrc.match(/liveRoom\./g) || []).length, 0, 'Must never dereference liveRoom.* directly');
  assert.match(modalSrc, /activeRoom\.code/);
  assert.match(modalSrc, /leavePlayerId/);

  const apiEntries = fs
    .readdirSync(path.join(ROOT, 'api'), { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.endsWith('.js'))
    .map((d) => d.name)
    .sort();
  assert.deepEqual(apiEntries, ['sync.js', 'tts.js', 'tutor.js']);
});
