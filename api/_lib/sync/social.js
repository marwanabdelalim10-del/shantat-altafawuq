// Private study rooms, friend connections, and leaderboard handlers for api/sync.js.

const { normalizeIdentifier, normalizeRoomCode } = require('./utils');
const { getUser, saveUser, listAllUsers, getRoom, saveRoom, isKeyOnline } = require('./store');

async function handleCreateRoom(ctx) {
  const { body, res, session } = ctx;
      const rawRoom = body.room;
      if (!rawRoom || !rawRoom.code) return res.status(400).json({ ok: false });
      const cleanCode = normalizeRoomCode(rawRoom.code);
      const room = {
        code: cleanCode,
        hostId: String(rawRoom.hostId || session?.id || 'host').slice(0, 80),
        hostName: String(rawRoom.hostName || 'بطل').slice(0, 60),
        system: String(rawRoom.system || 'thanawiya').slice(0, 24),
        grade: String(rawRoom.grade || '3sec').slice(0, 16),
        subject: String(rawRoom.subject || 'physics').slice(0, 32),
        subjName: String(rawRoom.subjName || rawRoom.subject || 'المادة').slice(0, 48),
        isBlitz: false,
        seed: Number(rawRoom.seed) || Math.floor(1000 + Math.random() * 9000),
        status: 'waiting',
        createdAt: new Date().toISOString(),
        players: Array.isArray(rawRoom.players)
          ? rawRoom.players.slice(0, 4).map((p) => ({
              id: String(p.id || 'host').slice(0, 80),
              name: String(p.name || 'بطل').slice(0, 60),
              avatarType: String(p.avatarType || 'science').slice(0, 24),
              score: 0,
              ready: true,
              isHost: Boolean(p.isHost),
            }))
          : [],
      };
      await saveRoom(room);
      return res.status(200).json({ ok: true, room });
}

async function handleJoinRoom(ctx) {
  const { body, res } = ctx;
      const cleanCode = normalizeRoomCode(body.code);
      const room = await getRoom(cleanCode);
      if (!room || room.status === 'closed') {
        return res.status(200).json({ ok: true, roomError: `لا توجد غرفة نشطة بالكود (${cleanCode}).` });
      }
      if (room.grade !== body.userGrade) {
        return res.status(200).json({
          ok: true,
          roomError: 'هذه الغرفة مخصصة لصف دراسي مختلف؛ كل صف يلتزم بغرف وأسئلة صفه فقط.',
        });
      }
      if (!body.player || !body.player.id) {
        return res.status(400).json({ ok: false });
      }
      const playerObj = {
        id: String(body.player.id).slice(0, 80),
        name: String(body.player.name || 'بطل').slice(0, 60),
        avatarType: String(body.player.avatarType || 'science').slice(0, 24),
        score: 0,
        ready: true,
        isHost: false,
      };
      const existing = room.players.find((p) => p.id === playerObj.id);
      if (!existing) {
        if (room.status === 'playing') {
          return res.status(200).json({
            ok: true,
            roomError: 'المباراة بدأت بالفعل في هذه الغرفة — أنشئ غرفة جديدة أو اطلب كودًا جديدًا.',
          });
        }
        if (room.players.length >= 4) {
          return res.status(200).json({ ok: true, roomError: 'الغرفة مكتملة العدد (4 طلاب).' });
        }
        room.players.push(playerObj);
      }
      await saveRoom(room);
      return res.status(200).json({ ok: true, room });
}

async function handleAddFriend(ctx) {
  const { body, res, session } = ctx;
      const meId = session?.id || normalizeIdentifier(body.myIdentifier);
      const targetId = normalizeIdentifier(body.friendIdentifier);
      if (!meId || !targetId || meId === targetId) {
        return res.status(200).json({ ok: true, friendError: 'لا يمكنك إضافة نفسك؛ أدخل بريد أو رقم موبايل صديقك.' });
      }
      const me = await getUser(meId);
      const friend = await getUser(targetId);
      if (!friend) {
        return res.status(200).json({
          ok: true,
          friendError: 'لم يتم العثور على صديق مسجّل بهذا البريد أو الرقم. تأكد أنه أنشأ حساباً على شنطة التفوق.',
        });
      }
      if (me) {
        me.friends = Array.isArray(me.friends) ? me.friends : [];
        if (!me.friends.includes(targetId)) me.friends.push(targetId);
        await saveUser(me);
      }
      friend.friends = Array.isArray(friend.friends) ? friend.friends : [];
      if (!friend.friends.includes(meId)) friend.friends.push(meId);
      await saveUser(friend);

      const online = await isKeyOnline(friend.identifier);
      return res.status(200).json({
        ok: true,
        friend: {
          id: friend.id || friend.identifier,
          name: friend.name,
          grade: friend.grade,
          gov: friend.gov,
          xp: friend.xp || 0,
          avatarType: friend.avatarType || 'science',
          online,
        },
      });
}

async function handleGetFriends(ctx) {
  const { body, res, session } = ctx;
      const meId = session?.id || normalizeIdentifier(body.myIdentifier);
      const me = meId ? await getUser(meId) : null;
      const friendIds = Array.isArray(me?.friends) ? me.friends : [];
      const list = [];
      for (const fid of friendIds) {
        const f = await getUser(fid);
        if (!f) continue;
        const online = await isKeyOnline(f.identifier);
        list.push({
          id: f.id || f.identifier,
          name: f.name,
          grade: f.grade,
          gov: f.gov,
          xp: f.xp || 0,
          avatarType: f.avatarType || 'science',
          online,
        });
      }

      // Real leaderboard for the student's grade (ZERO fake names, ZERO PII email/phone leakage)
      const allUsers = await listAllUsers(body.grade || null);
      const gradeLeaders = allUsers
        .filter((u) => !body.grade || u.grade === body.grade)
        .sort((a, b) => (b.xp || 0) - (a.xp || 0))
        .slice(0, 15)
        .map((u) => ({
          id: u.id || `u_${u.nickname || u.name}`,
          isMe: meId ? u.identifier === meId : false,
          // Public surface shows ONLY nickname + avatar + grade + optional gov (never private fullName/email/phone)
          name: u.nickname || (u.name || 'بطل').split(' ')[0],
          avatarType: u.avatarType || 'science',
          xp: u.xp || 0,
          gov: u.gov || 'مصر',
        }));

      return res.status(200).json({ ok: true, friends: list, gradeLeaders });
}

async function handleSyncRoom(ctx) {
  const { body, res } = ctx;
      const cleanCode = normalizeRoomCode(body.code);
      const room = await getRoom(cleanCode);
      if (!room) return res.status(200).json({ ok: true, room: null });
      const updates = body.updates || {};
      if (updates.leavePlayerId) {
        const leavingId = String(updates.leavePlayerId).slice(0, 80);
        room.players = (Array.isArray(room.players) ? room.players : []).filter((x) => x.id !== leavingId);
        if (room.players.length === 0) {
          room.status = 'closed';
        } else if (!room.players.some((x) => x.isHost)) {
          room.players[0].isHost = true;
          room.hostId = room.players[0].id;
        }
      }
      if (updates.status && ['waiting', 'playing', 'closed'].includes(updates.status)) {
        room.status = updates.status;
      }
      if (updates.playerReady) {
        const pr = room.players.find((x) => x.id === updates.playerReady.id);
        if (pr) pr.ready = Boolean(updates.playerReady.ready);
      }
      if (updates.playerScore && typeof updates.playerScore.score === 'number' && Number.isFinite(updates.playerScore.score)) {
        const p = room.players.find((x) => x.id === updates.playerScore.id);
        if (p) p.score = Math.max(0, Math.min(50000, Math.round(updates.playerScore.score)));
      }
      await saveRoom(room);
      return res.status(200).json({ ok: true, room });
}

module.exports = {
  handleCreateRoom,
  handleJoinRoom,
  handleAddFriend,
  handleGetFriends,
  handleSyncRoom,
};
