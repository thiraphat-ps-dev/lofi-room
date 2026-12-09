// Lofi Room, listening together: a Cloudflare Worker with one Durable Object per room.
//
// A room is a private link: whoever has its code can open a WebSocket to /room/<code>. The room
// passes on who is here, which scene each is in, the odd wave or heart, and the shared radio (a
// seed, a mood and the moment it started, from which every browser writes the same music).
// Nothing is kept once the last person leaves, and nothing but a display name, a colour and a
// scene id is ever known about anyone.
//
// The object uses the WebSocket Hibernation API, so an idle room costs nothing: each socket
// carries its own person as an attachment, and the radio is the only thing in storage.

const ORIGINS = [/^https:\/\/thiraphat-ps-dev\.github\.io$/, /^http:\/\/localhost(:\d+)?$/, /^http:\/\/127\.0\.0\.1(:\d+)?$/];
const MAX_PEOPLE = 12;
const MAX_BYTES = 600;
const MIN_GAP = 150; // ms between two messages from one socket; faster than that is dropped
const EMOTES = ['wave', 'heart'];

const cleanName = (v) =>
  String(v ?? '')
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .trim()
    .slice(0, 16);
const cleanId = (v) => (typeof v === 'string' && /^[a-z]{2,12}$/.test(v) ? v : null);
const cleanHue = (v) => ((Math.round(Number(v)) % 360) + 360) % 360 || 0;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const m = url.pathname.match(/^\/room\/([a-z0-9]{6,16})$/);
    if (!m) return new Response(url.pathname === '/' ? 'Lofi Room: listening together.\n' : 'not found\n', { status: url.pathname === '/' ? 200 : 404 });
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('expected a websocket\n', { status: 426 });
    const origin = request.headers.get('Origin') || '';
    if (!ORIGINS.some((r) => r.test(origin))) return new Response('forbidden\n', { status: 403 });
    return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(request);
  },
};

export class Room {
  constructor(state) {
    this.state = state;
  }

  async fetch() {
    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    this.state.acceptWebSocket(server);
    if (this.state.getWebSockets().length > MAX_PEOPLE) {
      server.send(JSON.stringify({ type: 'full' }));
      server.close(4001, 'room full');
    } else server.serializeAttachment({ id: crypto.randomUUID().slice(0, 8), here: false, last: 0 });
    return new Response(null, { status: 101, webSocket: client });
  }

  /** Everyone who has said hello, as the others see them. */
  people(except) {
    const out = [];
    for (const ws of this.state.getWebSockets()) {
      const p = ws.deserializeAttachment();
      if (ws !== except && p?.here) out.push({ id: p.id, name: p.name, hue: p.hue, scene: p.scene });
    }
    return out;
  }

  send(msg, except) {
    const text = JSON.stringify(msg);
    for (const ws of this.state.getWebSockets()) {
      if (ws === except || !ws.deserializeAttachment()?.here) continue;
      try {
        ws.send(text);
      } catch {
        /* it is on its way out; webSocketClose will tidy up */
      }
    }
  }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > MAX_BYTES) return ws.close(1009, 'too big');
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return ws.close(1007, 'not json');
    }
    const me = ws.deserializeAttachment();
    if (!me || !msg || typeof msg !== 'object') return;
    const now = Date.now();

    // the clock: answered at once, never rate-limited, so a browser can line its time up with ours
    if (msg.type === 'ping') return ws.send(JSON.stringify({ type: 'pong', t: msg.t, now }));
    if (now - me.last < MIN_GAP) return;
    me.last = now;

    if (msg.type === 'hello') {
      const first = !me.here;
      Object.assign(me, { here: true, name: cleanName(msg.name) || 'guest', hue: cleanHue(msg.hue), scene: cleanId(msg.scene) || 'room' });
      ws.serializeAttachment(me);
      const mine = { id: me.id, name: me.name, hue: me.hue, scene: me.scene };
      if (first) {
        ws.send(JSON.stringify({ type: 'welcome', me: mine, now, people: this.people(ws), radio: (await this.state.storage.get('radio')) || null }));
        this.send({ type: 'join', person: mine }, ws);
      } else this.send({ type: 'person', person: mine }, ws); // a new name or colour
      return;
    }
    if (!me.here) return;
    ws.serializeAttachment(me);

    if (msg.type === 'move') {
      const scene = cleanId(msg.scene);
      if (!scene) return;
      me.scene = scene;
      ws.serializeAttachment(me);
      this.send({ type: 'person', person: { id: me.id, name: me.name, hue: me.hue, scene } }, ws);
    } else if (msg.type === 'emote') {
      if (!EMOTES.includes(msg.kind)) return;
      const to = typeof msg.to === 'string' ? msg.to.slice(0, 8) : null;
      this.send({ type: 'emote', from: me.id, to, kind: msg.kind });
    } else if (msg.type === 'radio') {
      // someone put the Lofi Room radio on for the room (or, with no mood, took it off)
      const mood = cleanId(msg.mood);
      const radio = mood ? { mood, seed: (Math.random() * 2 ** 31) >>> 0, startedAt: now, by: me.id } : null;
      if (radio) await this.state.storage.put('radio', radio);
      else await this.state.storage.delete('radio');
      this.send({ type: 'radio', radio, now });
    }
  }

  async webSocketClose(ws) {
    await this.gone(ws);
  }
  async webSocketError(ws) {
    await this.gone(ws);
  }

  async gone(ws) {
    const me = ws.deserializeAttachment();
    try {
      ws.close();
    } catch {
      /* already closed */
    }
    if (me?.here) this.send({ type: 'leave', id: me.id }, ws);
    // the last one out: the room forgets everything
    if (!this.state.getWebSockets().some((s) => s !== ws && s.deserializeAttachment()?.here)) await this.state.storage.deleteAll();
  }
}
