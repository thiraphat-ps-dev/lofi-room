// Listening together: a private room behind a link. Everyone with the link sees who else is
// there (and which scene they are in), can wave or send a heart, and can share the Lofi Room
// radio, which every browser then writes from the same seed, in time (music.js sync()).
//
// The other end is the little Cloudflare Worker in server/. Its address goes in SERVER below;
// while that is empty the feature stays out of sight. On a development host (localhost) the
// address can also come from ?together=ws://localhost:8787, for trying it against `wrangler dev`.
//
// What is sent: a display name, a colour, the scene's id, waves and hearts, and which radio mood
// is on. Nothing else, and the room forgets it all when the last person leaves.

const SERVER = ''; // e.g. 'wss://lofi-room-together.<account>.workers.dev'

const local = ['localhost', '127.0.0.1'].includes(location.hostname);
const params = new URLSearchParams(location.search);
const override = local ? params.get('together') : null;
export const server = (override && /^wss?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(override) ? override : SERVER).replace(/\/$/, '');
export const available = !!server && 'WebSocket' in window;

const CODE = /^[a-z0-9]{6,16}$/;
/** The room a link points at (?room=abc123), if it is a well-formed one. */
export const invited = () => {
  const code = (params.get('room') || '').toLowerCase();
  return CODE.test(code) ? code : null;
};
const newCode = () => {
  const a = new Uint8Array(8);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
};
export const linkFor = (code) => {
  const u = new URL(location.href);
  u.search = '';
  u.hash = '';
  u.searchParams.set('room', code);
  if (override) u.searchParams.set('together', override);
  return u.toString();
};

/**
 * One connection to one room at a time. `onChange(state)` is called whenever anything about the
 * room changes; `onEmote({ from, to, kind })` and `onRadio(radio)` as those arrive.
 */
export function createTogether({ onChange, onEmote, onRadio }) {
  let ws = null;
  let tries = 0;
  let retry = null;
  let pinger = null;
  let me = { name: '', hue: 30, scene: 'room' };
  const state = { status: 'off', code: null, me: null, people: [], radio: null, offset: 0 };
  // status: off · connecting · on · full (no room left) · lost (gave up reconnecting)

  const tell = () => onChange({ ...state, people: state.people.slice() });
  const send = (msg) => ws?.readyState === 1 && ws.send(JSON.stringify(msg));
  /** A time on the server's clock, as a time on ours. */
  const toLocal = (serverMs) => serverMs - state.offset;
  const withLocalTime = (radio) => (radio ? { ...radio, startedAt: toLocal(radio.startedAt) } : null);

  function connect() {
    clearTimeout(retry);
    state.status = 'connecting';
    tell();
    const sock = new WebSocket(`${server}/room/${state.code}`);
    ws = sock;
    sock.onopen = () => {
      send({ type: 'ping', t: Date.now() });
      send({ type: 'hello', ...me });
    };
    sock.onmessage = (e) => {
      if (sock !== ws) return;
      let m;
      try {
        m = JSON.parse(e.data);
      } catch {
        return;
      }
      if (m.type === 'pong') {
        // the server's clock against ours, taking half the round trip as the way there
        const rt = Date.now() - m.t;
        if (rt < 2000) state.offset = m.now + rt / 2 - Date.now();
      } else if (m.type === 'welcome') {
        tries = 0;
        state.status = 'on';
        state.me = m.me;
        state.people = m.people || [];
        state.radio = withLocalTime(m.radio);
        tell();
        onRadio(state.radio, true);
      } else if (m.type === 'full') {
        state.status = 'full';
        state.code = null;
        ws = null;
        tell();
      } else if (m.type === 'join' || m.type === 'person') {
        const i = state.people.findIndex((p) => p.id === m.person.id);
        if (i < 0) state.people.push(m.person);
        else state.people[i] = m.person;
        tell();
      } else if (m.type === 'leave') {
        state.people = state.people.filter((p) => p.id !== m.id);
        tell();
      } else if (m.type === 'emote') onEmote(m);
      else if (m.type === 'radio') {
        state.radio = withLocalTime(m.radio);
        tell();
        onRadio(state.radio, false);
      }
    };
    sock.onclose = () => {
      if (sock !== ws) return; // we left, or moved on
      ws = null;
      state.people = [];
      // dropped: try again a few times, a little longer apart each time
      if (state.code && tries < 5) {
        state.status = 'connecting';
        retry = setTimeout(connect, 1000 * 2 ** tries++);
      } else {
        state.status = state.code ? 'lost' : 'off';
        state.code = null;
      }
      tell();
    };
    clearInterval(pinger);
    pinger = setInterval(() => send({ type: 'ping', t: Date.now() }), 60000);
  }

  return {
    get state() {
      return state;
    },
    /** Open a new room; returns its code. */
    create(who) {
      return this.join(newCode(), who);
    },
    join(code, who) {
      if (!available || !CODE.test(code)) return null;
      this.leave();
      me = { ...me, ...who };
      state.code = code;
      tries = 0;
      connect();
      return code;
    },
    leave() {
      clearTimeout(retry);
      clearInterval(pinger);
      const sock = ws;
      ws = null;
      sock?.close();
      Object.assign(state, { status: 'off', code: null, me: null, people: [], radio: null });
      tell();
    },
    /** We went to another scene. */
    move(scene) {
      me.scene = scene;
      if (state.me) state.me.scene = scene;
      send({ type: 'move', scene });
    },
    emote(kind, to = null) {
      send({ type: 'emote', kind, to });
    },
    /** Put the Lofi Room radio on for the room, in this mood (or take it off with null). */
    radio(mood) {
      send({ type: 'radio', mood });
    },
  };
}
