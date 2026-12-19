// Health, profile, XP anti-cheat, visitor presence, and admin analytics handlers for api/sync.js.

const { isVerifiedAdmin, validateXpUpdate } = require('../authGuard');
const { normalizeIdentifier, getKvConfig, getSupabaseConfig, sanitizeUserForClient } = require('./utils');
const { mem, supabaseReq, redisCmd, getUser, saveUser, listAllUsers, recordPresence, recordVisitor } = require('./store');

async function getAnalytics() {
  const now = Date.now();
  const hasSb = Boolean(getSupabaseConfig());
  const { url, token } = getKvConfig();
  if (hasSb || (url && token)) {
    const usersList = await listAllUsers(null);
    const byGrade = {};
    usersList.forEach((u) => {
      byGrade[u.grade] = (byGrade[u.grade] || 0) + 1;
    });
    usersList.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    let visitorsCount = Object.keys(mem.visitors).length;
    let activeVisitorsFromDb = 0;
    if (hasSb) {
      const sbVisitors = await supabaseReq('visitors?select=device_id,last_seen_at&limit=500');
      if (Array.isArray(sbVisitors)) {
        visitorsCount = sbVisitors.length;
        activeVisitorsFromDb = sbVisitors.filter(
          (v) => v.last_seen_at && now - new Date(v.last_seen_at).getTime() < 15 * 60 * 1000
        ).length;
      }
    } else if (url && token) {
      visitorsCount = Number((await redisCmd(['SCARD', 'shantat:visitors'])) || 0);
    }
    let onlineNowCount = 1;
    const activeRoomsList = [];
    if (url && token) {
      await redisCmd(['ZREMRANGEBYSCORE', 'shantat:presence', '0', String(now - 15 * 60 * 1000)]);
      onlineNowCount = Math.max(1, Number((await redisCmd(['ZCARD', 'shantat:presence'])) || 1));
      const roomCodes = (await redisCmd(['SMEMBERS', 'shantat:active_rooms'])) || [];
      for (const rc of roomCodes.slice(0, 50)) {
        const rRaw = await redisCmd(['GET', `shantat:room:${rc}`]);
        if (rRaw) {
          try {
            const rObj = JSON.parse(rRaw);
            if (rObj.status !== 'closed') {
              activeRoomsList.push({
                code: rObj.code,
                grade: rObj.grade,
                subjName: rObj.subjName,
                hostName: rObj.hostName,
                playersCount: (rObj.players || []).length,
                status: rObj.status,
              });
            }
          } catch {}
        } else {
          await redisCmd(['SREM', 'shantat:active_rooms', rc]);
        }
      }
    } else {
      const activeFromDb = usersList.filter(
        (u) => u.lastSeenAt && now - new Date(u.lastSeenAt).getTime() < 15 * 60 * 1000
      ).length;
      const activeFromMem = Object.values(mem.presence).filter((p) => now - (p.ts || 0) < 15 * 60 * 1000).length;
      onlineNowCount = Math.max(1, activeFromDb + activeVisitorsFromDb, activeFromMem);
      Object.values(mem.rooms)
        .filter((r) => r && r.status !== 'closed' && now - new Date(r.createdAt || 0).getTime() < 2 * 3600 * 1000)
        .forEach((r) =>
          activeRoomsList.push({
            code: r.code,
            grade: r.grade,
            subjName: r.subjName,
            hostName: r.hostName,
            playersCount: (r.players || []).length,
            status: r.status,
          })
        );
    }

    usersList.sort(
      (a, b) =>
        new Date(b.lastSeenAt || b.createdAt || 0).getTime() -
        new Date(a.lastSeenAt || a.createdAt || 0).getTime()
    );

    return {
      registeredCount: usersList.length,
      visitorsCount,
      totalUsersAndVisitors: usersList.length + visitorsCount,
      onlineNowCount,
      activeRoomsCount: activeRoomsList.length,
      activeRoomsList,
      byGrade,
      recentUsers: usersList.slice(0, 50).map((u) => {
        const lastTs = new Date(u.lastSeenAt || u.createdAt || 0).getTime();
        return {
          name: u.fullName || u.name,
          nickname: u.nickname || u.name,
          identifier: u.identifier,
          role: u.role || 'student',
          grade: u.grade,
          gov: u.gov,
          xp: u.xp || 0,
          isOnline: now - lastTs < 10 * 60 * 1000,
          createdAt: u.createdAt,
          lastSeenAt: u.lastSeenAt || u.createdAt,
        };
      }),
      source: hasSb ? 'supabase-postgres' : 'upstash-redis',
    };
  }

  const usersList = Object.values(mem.users);
  const byGrade = {};
  usersList.forEach((u) => {
    byGrade[u.grade] = (byGrade[u.grade] || 0) + 1;
  });
  usersList.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  const visitorsCount = Object.keys(mem.visitors).length;
  const onlineNowCount = Math.max(
    1,
    Object.values(mem.presence).filter((p) => now - (p.ts || 0) < 15 * 60 * 1000).length
  );
  const activeRoomsList = Object.values(mem.rooms)
    .filter((r) => r && r.status !== 'closed' && now - new Date(r.createdAt || 0).getTime() < 2 * 3600 * 1000)
    .map((r) => ({
      code: r.code,
      grade: r.grade,
      subjName: r.subjName,
      hostName: r.hostName,
      playersCount: (r.players || []).length,
      status: r.status,
    }));

  return {
    registeredCount: usersList.length,
    visitorsCount,
    totalUsersAndVisitors: usersList.length + visitorsCount,
    onlineNowCount,
    activeRoomsCount: activeRoomsList.length,
    activeRoomsList,
    byGrade,
    recentUsers: usersList.slice(0, 20).map((u) => ({
      name: u.name,
      identifier: u.identifier,
      grade: u.grade,
      gov: u.gov,
      createdAt: u.createdAt,
    })),
    source: 'vercel-live',
  };
}

async function handleHealth(ctx) {
  const { res, kvUrl, sessionSecret } = ctx;
      const hasSb = Boolean(getSupabaseConfig());
      const dbMode = hasSb && kvUrl ? 'supabase+redis' : hasSb ? 'supabase-postgres' : kvUrl ? 'upstash-redis' : 'memory';
      return res.status(200).json({
        ok: true,
        db: dbMode,
        sessionSecretConfigured: Boolean(sessionSecret),
      });
}

async function handleUpdateProfile(ctx) {
  const { body, res, session } = ctx;
      if (!session || !session.id) {
        return res.status(401).json({ ok: false, error: 'يلزم تسجيل الدخول لتحديث الملف الشخصي.' });
      }
      const found = await getUser(session.id);
      if (!found || Number(found.tokenVersion || 1) !== Number(session.tv || 1)) {
        return res.status(401).json({ ok: false, error: 'الجلسة غير صالحة.' });
      }
      const patch = body.profile || {};
      if (patch.name && String(patch.name).trim().length >= 2) found.name = String(patch.name).trim().slice(0, 60);
      if (patch.nickname && String(patch.nickname).trim().length >= 2) {
        found.nickname = String(patch.nickname).trim().slice(0, 32);
        found.name = found.nickname;
      }
      if (patch.system) found.system = String(patch.system).slice(0, 24);
      if (patch.grade) found.grade = String(patch.grade).slice(0, 16);
      if (patch.track) found.track = String(patch.track).slice(0, 32);
      if (patch.gov) found.gov = String(patch.gov).slice(0, 32);
      if (patch.avatarType) found.avatarType = String(patch.avatarType).slice(0, 24);
      found.lastSeenAt = new Date().toISOString();
      await saveUser(found);
      return res.status(200).json({ ok: true, user: sanitizeUserForClient(found) });
}

async function handleVisitor(ctx) {
  const { body, res } = ctx;
      await recordVisitor(body.deviceId || `v_${Date.now()}`, String(body.grade || '3sec').slice(0, 16));
      return res.status(200).json({ ok: true });
}

async function handleHeartbeat(ctx) {
  const { body, res, session } = ctx;
      const cleanBodyId = normalizeIdentifier(body.identifier || '');
      const key = session?.id || cleanBodyId || String(body.deviceId || `hb_${Date.now()}`).slice(0, 80);
      const isGuest = Boolean(body.isGuest);
      const cleanGrade = String(body.grade || '3sec').slice(0, 16);
      await recordPresence(key, {
        name: String(body.name || 'مستخدم').slice(0, 60),
        grade: cleanGrade,
        isGuest,
      });

      if (getSupabaseConfig()) {
        if (isGuest) {
          if (body.deviceId) {
            await recordVisitor(body.deviceId, cleanGrade);
          }
        } else {
          const targetId = session?.id || cleanBodyId;
          const validTarget =
            /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetId) || /^01[0125]\d{8}$/.test(targetId);
          if (validTarget) {
            const existing = await getUser(targetId);
            if (existing) {
              await supabaseReq(`profiles?legacy_identifier=eq.${encodeURIComponent(targetId)}`, {
                method: 'PATCH',
                body: { updated_at: new Date().toISOString() },
                prefer: 'return=minimal',
              });
            } else {
              // Auto-migrate legacy local-only user into Supabase so they appear live in Admin Dashboard
              const cleanFull = String(body.name || 'بطل').trim().slice(0, 60);
              const firstNick = cleanFull.split(/\s+/)[0] || cleanFull;
              await supabaseReq('profiles?on_conflict=legacy_identifier', {
                method: 'POST',
                body: {
                  legacy_identifier: targetId,
                  full_name: cleanFull,
                  nickname: firstNick.slice(0, 32),
                  role: body.role === 'teacher' ? 'teacher' : 'student',
                  system: String(body.system || 'thanawiya').slice(0, 24),
                  grade: cleanGrade,
                  track: String(body.track || 'sci_bio').slice(0, 32),
                  gov: String(body.gov || 'القاهرة').slice(0, 32),
                  xp: Math.max(0, Math.min(100000, Math.floor(Number(body.xp) || 100))),
                  migrated_from_legacy: true,
                  updated_at: new Date().toISOString(),
                },
                prefer: 'resolution=merge-duplicates,return=minimal',
              });
            }
          }
        }
      }
      return res.status(200).json({ ok: true });
}

async function handleAnalytics(ctx) {
  const { res, session } = ctx;
      if (!session || !session.id) {
        return res.status(403).json({ ok: false, error: 'غير مصرح لك بالوصول لبيانات لوحة الإدارة.' });
      }
      const requester = await getUser(session.id);
      if (!isVerifiedAdmin(requester)) {
        return res.status(403).json({ ok: false, error: 'غير مصرح لك بالوصول لبيانات لوحة الإدارة.' });
      }
      const stats = await getAnalytics();
      return res.status(200).json({ ok: true, stats });
}

async function handleUpdateXp(ctx) {
  const { body, res, session } = ctx;
      if (!session || !session.id) {
        return res.status(401).json({ ok: false });
      }
      const u = await getUser(session.id);
      if (!u || Number(u.tokenVersion || 1) !== Number(session.tv || 1)) {
        return res.status(401).json({ ok: false });
      }
      const xpCheck = validateXpUpdate({
        currentXp: Number(u.xp) || 0,
        requestedXp: body.xp,
        lastXpUpdateAt: u.lastXpUpdateAt || null,
      });
      if (!xpCheck.ok) {
        return res.status(xpCheck.status || 400).json({ ok: false, error: xpCheck.error });
      }
      const xpIncreased = xpCheck.nextXp > (Number(u.xp) || 0);
      u.xp = xpCheck.nextXp;
      if (xpIncreased) {
        u.lastXpUpdateAt = new Date().toISOString();
      }
      if (body.streak && typeof body.streak === 'object') {
        u.streak = {
          currentStreak: Math.max(0, Math.min(3650, Math.floor(Number(body.streak.currentStreak) || 0))),
          longestStreak: Math.max(0, Math.min(3650, Math.floor(Number(body.streak.longestStreak) || 0))),
          lastActiveDate:
            typeof body.streak.lastActiveDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.streak.lastActiveDate)
              ? body.streak.lastActiveDate
              : null,
          freezes: Math.max(0, Math.min(2, Math.floor(Number(body.streak.freezes) || 0))),
          milestonesClaimed: Array.isArray(body.streak.milestonesClaimed)
            ? body.streak.milestonesClaimed.map(Number).filter((n) => n === 7 || n === 30)
            : [],
        };
      }
      u.lastSeenAt = new Date().toISOString();
      await saveUser(u);
      return res.status(200).json({ ok: true, xp: u.xp });
}

module.exports = {
  getAnalytics,
  handleHealth,
  handleUpdateProfile,
  handleVisitor,
  handleHeartbeat,
  handleAnalytics,
  handleUpdateXp,
};
