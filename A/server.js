const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = Number(process.env.PORT) || 3456;
const ROOT = __dirname;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

// In-memory room store: roomId -> { mistakes: [], progress: {...}, clients: Set<res>, createdAt }
const rooms = new Map();

function normalizeRoomId(raw) {
  return String(raw || 'EXAM-402').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 16) || 'EXAM-402';
}

function getOrCreateRoom(rawId) {
  const id = normalizeRoomId(rawId);
  if (!rooms.has(id)) {
    rooms.set(id, {
      id,
      mistakes: [],
      progress: {
        score: 0,
        maxScore: 80,
        answeredCount: 0,
        totalQuestions: 20,
        elapsedSeconds: 0,
        totalTimeSeconds: 300,
        zone: 'function',
        zoneLabel: 'หมู่บ้านแคมป์ไฟ'
      },
      clients: new Set(),
      createdAt: Date.now()
    });
  }
  return rooms.get(id);
}

function getLanIp() {
  const nets = os.networkInterfaces();
  const candidates = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        candidates.push(net.address);
      }
    }
  }
  // Prefer typical private LAN ranges
  return (
    candidates.find((ip) => ip.startsWith('192.168.')) ||
    candidates.find((ip) => ip.startsWith('10.')) ||
    candidates.find((ip) => ip.startsWith('172.')) ||
    candidates[0] ||
    'localhost'
  );
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(JSON.stringify(data));
}

function broadcast(room, event, payload) {
  const msg = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of room.clients) {
    try {
      client.write(msg);
    } catch {
      room.clients.delete(client);
    }
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 256 * 1024) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function countListeners(room) {
  return room.clients.size;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    return res.end();
  }

  // Server info for QR code generation
  if (pathname === '/api/info' && req.method === 'GET') {
    const lanIp = getLanIp();
    return sendJson(res, 200, {
      port: PORT,
      lanIp,
      lanUrl: `http://${lanIp}:${PORT}`,
      localUrl: `http://localhost:${PORT}`,
      mode: 'sse'
    });
  }

  // Match /api/room/:roomId/...
  const roomMatch = pathname.match(/^\/api\/room\/([^/]+)(?:\/(events|mistake|progress|reset))?$/);
  if (roomMatch) {
    const roomId = normalizeRoomId(decodeURIComponent(roomMatch[1]));
    const action = roomMatch[2] || '';
    const room = getOrCreateRoom(roomId);

    if (action === '' && req.method === 'GET') {
      return sendJson(res, 200, {
        roomId: room.id,
        mistakes: room.mistakes,
        progress: room.progress,
        listeners: countListeners(room)
      });
    }

    if (action === 'events' && req.method === 'GET') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'Access-Control-Allow-Origin': '*'
      });
      res.write(': connected\n\n');
      room.clients.add(res);

      // Send immediate snapshot
      res.write(
        `event: snapshot\ndata: ${JSON.stringify({
          roomId: room.id,
          mistakes: room.mistakes,
          progress: room.progress,
          listeners: countListeners(room)
        })}\n\n`
      );
      broadcast(room, 'listeners', { listeners: countListeners(room) });

      req.on('close', () => {
        room.clients.delete(res);
        broadcast(room, 'listeners', { listeners: countListeners(room) });
      });
      return;
    }

    if (action === 'mistake' && req.method === 'POST') {
      try {
        const data = await readBody(req);
        const mistakeId = String(data.mistake_id || data.id || Date.now());
        const existing = room.mistakes.find((m) => m.mistake_id === mistakeId);
        let entry;
        if (existing) {
          existing.count = (existing.count || 1) + 1;
          existing.timestamp = Date.now();
          existing.userAnswer = data.userAnswer || existing.userAnswer;
          entry = existing;
        } else {
          entry = {
            mistake_id: mistakeId,
            zone: data.zone || 'grammar',
            topic: data.topic || data.title || 'Lesson Note',
            rule: data.rule || data.formula || '',
            keyword: data.keyword || '',
            note: data.note || '',
            monsterName: data.monsterName || '',
            question: data.question || '',
            correctAnswer: data.correctAnswer || '',
            userAnswer: data.userAnswer || '',
            count: 1,
            timestamp: Date.now()
          };
          room.mistakes.unshift(entry);
        }
        broadcast(room, 'mistake', { entry, mistakes: room.mistakes });
        return sendJson(res, 200, { ok: true, entry, totalMistakes: room.mistakes.length });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    if (action === 'progress' && req.method === 'POST') {
      try {
        const data = await readBody(req);
        room.progress = { ...room.progress, ...data, updatedAt: Date.now() };
        broadcast(room, 'progress', room.progress);
        return sendJson(res, 200, { ok: true, progress: room.progress });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    if (action === 'reset' && req.method === 'POST') {
      room.mistakes = [];
      room.progress = {
        score: 0,
        maxScore: 80,
        answeredCount: 0,
        totalQuestions: 20,
        elapsedSeconds: 0,
        totalTimeSeconds: 300,
        zone: 'function',
        zoneLabel: 'หมู่บ้านแคมป์ไฟ'
      };
      broadcast(room, 'reset', {
        roomId: room.id,
        mistakes: room.mistakes,
        progress: room.progress
      });
      return sendJson(res, 200, { ok: true });
    }
  }

  // Static files
  let safePath = decodeURIComponent(pathname === '/' ? '/index.html' : pathname);
  safePath = path.normalize(safePath).replace(/^(\.\.(\/|\\|$))+/, '');
  const fullPath = path.join(ROOT, safePath);

  if (!fullPath.startsWith(ROOT)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.stat(fullPath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    });
    fs.createReadStream(fullPath).pipe(res);
  });
});

// Periodic SSE heartbeat so connections stay alive through routers/proxies
setInterval(() => {
  for (const room of rooms.values()) {
    for (const client of room.clients) {
      try {
        client.write(': ping\n\n');
      } catch {
        room.clients.delete(client);
      }
    }
  }
}, 20000);

server.listen(PORT, '0.0.0.0', () => {
  const lanIp = getLanIp();
  console.log('===============================================');
  console.log('  Exam Quest RPG - Local Server Ready!');
  console.log(`  Desktop Game:     http://localhost:${PORT}/`);
  console.log(`  Mobile Grimoire:  http://${lanIp}:${PORT}/grimoire.html`);
  console.log('===============================================');
});
