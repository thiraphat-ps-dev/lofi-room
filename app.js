// Lofi Room: plays YouTube / YouTube Music links through the official IFrame player,
// alongside the pixel scenes (scenes/), with ambient sound for each scene, the time of day, and a focus timer.
import { t, lang, setLang, applyStatic, group as groupName, tag as tagName, named } from './i18n.js';
import { createAmbience, audioContext } from './ambience.js';
import { createMusic } from './music.js';
import { renderMap } from './map.js';
import { stats as growthStats, addRound, reset as resetGrowth, DECOR } from './growth.js';
import { drawInto, px } from './scenes/kit.js';
import { drawPlant } from './scenes/grow.js';
import { quantize, gifWriter } from './gif.js';
import { createTogether, available as togetherOn, invited, linkFor } from './together.js';

(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const store = {
    get(key, fallback) {
      try {
        const v = localStorage.getItem('lofi-room:' + key);
        return v === null ? fallback : JSON.parse(v);
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem('lofi-room:' + key, JSON.stringify(value));
      } catch {
        /* storage blocked: the room still works, it just won't remember */
      }
    },
  };

  // ---------------------------------------------------------------- links

  /** Turn a YouTube / YouTube Music URL (or a bare video id) into { videoId, listId, index }. */
  function parseLink(text) {
    const s = text.trim();
    if (/^[\w-]{11}$/.test(s)) return { videoId: s };
    let url;
    try {
      url = new URL(s);
    } catch {
      return null;
    }
    const host = url.hostname.replace(/^www\.|^m\./, '');
    if (!['youtube.com', 'music.youtube.com', 'youtu.be', 'youtube-nocookie.com'].includes(host)) return null;
    let videoId = url.searchParams.get('v');
    if (host === 'youtu.be') videoId = url.pathname.slice(1, 12);
    const path = url.pathname.match(/^\/(?:live|shorts|embed)\/([\w-]{11})/);
    if (path) videoId = path[1];
    const listId = url.searchParams.get('list');
    const index = Number(url.searchParams.get('index')) || 0;
    if (videoId && !/^[\w-]{11}$/.test(videoId)) videoId = null;
    if (!videoId && !listId) return null;
    return { videoId, listId, index };
  }

  // Built-in stations. Each one was checked to play inside an embedded player (2026-11-18, 56 stations);
  // owners can still turn embedding off later, and the player then skips ahead on its own.
  // Group and tag names are in Thai (i18n.js translates them); titles with Thai in them carry an `en` one too.
  // 24/7 live radios come first in each group: they never end, so they suit a room left open.
  const yt = (id) => 'https://www.youtube.com/watch?v=' + id;
  const STATIONS = [
    // Lofi Room radio: made in the browser as it plays (music.js), no YouTube, works offline
    { group: 'วิทยุ Lofi Room', url: 'lofi:auto', title: 'Lofi Room · เพลงตามฉาก', en: 'Lofi Room · follows the scene', tag: 'สร้างสด' },
    { group: 'วิทยุ Lofi Room', url: 'lofi:room', title: 'คืนฝนตก', en: 'Rainy night', tag: 'สร้างสด' },
    { group: 'วิทยุ Lofi Room', url: 'lofi:cafe', title: 'เช้าที่คาเฟ่', en: 'Café morning', tag: 'สร้างสด' },
    { group: 'วิทยุ Lofi Room', url: 'lofi:city', title: 'นีออนยามดึก', en: 'Neon late night', tag: 'สร้างสด' },
    { group: 'วิทยุ Lofi Room', url: 'lofi:camp', title: 'ข้างกองไฟ', en: 'By the campfire', tag: 'สร้างสด' },
    { group: 'วิทยุ Lofi Room', url: 'lofi:snow', title: 'หิมะเงียบ', en: 'Quiet snow', tag: 'สร้างสด' },
    { group: 'วิทยุ Lofi Room', url: 'lofi:temple', title: 'คืนลอยโคม', en: 'Lantern night', tag: 'สร้างสด' },
    { group: 'วิทยุ Lofi Room', url: 'lofi:train', title: 'รถไฟสายดึก', en: 'The late train', tag: 'สร้างสด' },
    { group: 'วิทยุ Lofi Room', url: 'lofi:library', title: 'ห้องสมุดเงียบ', en: 'Quiet library', tag: 'สร้างสด' },
    { group: 'วิทยุ Lofi Room', url: 'lofi:rooftop', title: 'ดาดฟ้ายามดึก', en: 'Rooftop after midnight', tag: 'สร้างสด' },
    { group: 'Lofi', url: yt('rFZHOHl-L8A'), title: 'Lofi Girl · beats to relax/study', tag: 'ไลฟ์' },
    { group: 'Lofi', url: yt('uWzSqdcfPZw'), title: 'lofi hip hop radio', tag: 'ไลฟ์' },
    { group: 'Lofi', url: yt('FWjZ0x2M8og'), title: 'the bootleg boy · sad & sleepy', tag: 'ไลฟ์' },
    { group: 'Lofi', url: yt('0muHFBSiybw'), title: 'Summer lofi radio', tag: 'ไลฟ์' },
    { group: 'Lofi', url: yt('1Waq8ohWbV4'), title: 'Lofi beats 24/7', tag: 'ยาว' },
    { group: 'Lofi', url: yt('_jH2oTNRe7g'), title: 'Lofi ฤดูใบไม้ร่วง', tag: 'มิกซ์', en: 'Autumn lofi' },
    { group: 'Lofi', url: yt('09K79_bD6w0'), title: 'Japanese lofi ยามดึก', tag: '3 ชม.', en: 'Late-night Japanese lofi' },
    { group: 'Chillhop และ jazzy beats', url: yt('5yx6BWlEVcY'), title: 'Chillhop · jazzy lofi', tag: 'ไลฟ์' },
    { group: 'Chillhop และ jazzy beats', url: yt('7NOSDKb0HlU'), title: 'Chillhop · beats to study', tag: 'ไลฟ์' },
    { group: 'Chillhop และ jazzy beats', url: yt('i6WzngxTnBA'), title: 'Late night vibes', tag: 'ไลฟ์' },
    { group: 'Chillhop และ jazzy beats', url: yt('E2vONfzoyRI'), title: 'Jazz lofi radio', tag: 'ไลฟ์' },
    { group: 'Chillhop และ jazzy beats', url: yt('3PFJ9SETS4M'), title: 'Lofi house radio', tag: 'ไลฟ์' },
    { group: 'Chillhop และ jazzy beats', url: yt('S9WXQn2Y4U0'), title: 'Jazz hip hop ยุค 90', tag: '3 ชม.', en: '90s jazz hip hop' },
    { group: 'Chillhop และ jazzy beats', url: yt('rhrCG0Vtx3g'), title: 'Neo soul ในเมือง', tag: 'มิกซ์', en: 'City neo soul' },
    { group: 'ฝนและการนอน', url: yt('JD-kMIpDfnY'), title: 'Lofi Girl · beats to sleep', tag: 'ไลฟ์' },
    { group: 'ฝนและการนอน', url: yt('VAlMDl00mYY'), title: 'Sleep lofi radio', tag: 'ไลฟ์' },
    { group: 'ฝนและการนอน', url: yt('CwPCy1GLS38'), title: 'Lofi วันฝนตก', tag: 'ไลฟ์', en: 'Rainy day lofi' },
    { group: 'ฝนและการนอน', url: yt('-OekvEFm1lo'), title: 'เสียงฝนเบา ๆ', tag: 'ไลฟ์', en: 'Gentle rain' },
    { group: 'ฝนและการนอน', url: yt('JavK3uFay0I'), title: 'Lofi ฝนตก', tag: 'ฝน', en: 'Lofi with rain' },
    { group: 'ฝนและการนอน', url: yt('DvfSPb8VWC4'), title: 'Tokyo rain lofi', tag: 'ฝน' },
    { group: 'ฝนและการนอน', url: yt('E47fhPV9s2Q'), title: 'เพลงนอนหลับ + เสียงฝน', tag: '8 ชม.', en: 'Sleep music + rain' },
    { group: 'แจ๊สและคาเฟ่', url: yt('A8jDx9TLMQc'), title: 'Relaxing jazz radio', tag: 'ไลฟ์' },
    { group: 'แจ๊สและคาเฟ่', url: yt('Dx5qFachd3A'), title: 'เปียโนแจ๊สช้า ๆ', tag: 'ไลฟ์', en: 'Slow jazz piano' },
    { group: 'แจ๊สและคาเฟ่', url: yt('DSGyEsJ17cI'), title: 'แจ๊สวันฝนตก + บอสซาโนวา', tag: 'ไลฟ์', en: 'Rainy day jazz + bossa nova' },
    { group: 'แจ๊สและคาเฟ่', url: yt('SORD03t7nlo'), title: 'Smooth jazz คาเฟ่', tag: 'ไลฟ์', en: 'Smooth café jazz' },
    { group: 'แจ๊สและคาเฟ่', url: yt('nOa1kTGU5pU'), title: 'Bossa nova ริมทะเล', tag: 'ไลฟ์', en: 'Seaside bossa nova' },
    { group: 'แจ๊สและคาเฟ่', url: yt('iBeKujv18OI'), title: 'คาเฟ่แจ๊สวันฝนตก', tag: 'แจ๊ส', en: 'Rainy day jazz café' },
    { group: 'แจ๊สและคาเฟ่', url: yt('MYPVQccHhAQ'), title: 'คาเฟ่เปียโนแจ๊ส', tag: 'แจ๊ส', en: 'Jazz piano café' },
    { group: 'เปียโนและคลาสสิก', url: yt('N0snMcR6aaA'), title: 'Relaxing piano radio', tag: 'ไลฟ์' },
    { group: 'เปียโนและคลาสสิก', url: yt('jXAEIWcGXwE'), title: 'Classical music radio', tag: 'ไลฟ์' },
    { group: 'เปียโนและคลาสสิก', url: yt('E_XmwjgRLz8'), title: 'กีตาร์ชิล ๆ', tag: 'ไลฟ์', en: 'Chill guitar radio' },
    { group: 'เปียโนและคลาสสิก', url: yt('cYPJaHT5f3E'), title: 'เปียโนสงบ ๆ', tag: 'เปียโน', en: 'Calm piano' },
    { group: 'เปียโนและคลาสสิก', url: yt('BMuknRb7woc'), title: 'คลาสสิกสำหรับอ่านหนังสือ', tag: 'คลาสสิก', en: 'Classical for studying' },
    { group: 'Ambient และโฟกัส', url: yt('GSfT7H87zq4'), title: 'Synth ambient อวกาศ', tag: 'ไลฟ์', en: 'Space synth ambient' },
    { group: 'Ambient และโฟกัส', url: yt('xORCbIptqcc'), title: 'Ambient ก่อนนอน', tag: 'ไลฟ์', en: 'Sleep ambient' },
    { group: 'Ambient และโฟกัส', url: yt('S_MOd40zlYU'), title: 'Dark ambient ยามค่ำ', tag: 'ไลฟ์', en: 'Night dark ambient' },
    { group: 'Ambient และโฟกัส', url: yt('q_4KI-ChIIs'), title: 'เสียงเตาผิง', tag: 'ไลฟ์', en: 'Crackling fireplace' },
    { group: 'Ambient และโฟกัส', url: yt('gsy_yCG_3cA'), title: 'Ambient สำหรับโฟกัส', tag: 'ยาว', en: 'Ambient for focus' },
    { group: 'City pop และ Synthwave', url: yt('vZ-Q7lM5Sv8'), title: 'City pop ดิสโก้ยุค 80', tag: 'ไลฟ์', en: '80s city pop disco' },
    { group: 'City pop และ Synthwave', url: yt('OB6MrueZIPY'), title: 'City pop radio โตเกียว', tag: 'ไลฟ์', en: 'Tokyo city pop radio' },
    { group: 'City pop และ Synthwave', url: yt('4xDzrJKXOOY'), title: 'Synthwave radio', tag: 'ไลฟ์' },
    { group: 'City pop และ Synthwave', url: yt('UFHYMtqlWJE'), title: 'Synthwave ทำงานดึก', tag: 'ไลฟ์', en: 'Late-night synthwave' },
    { group: 'City pop และ Synthwave', url: yt('V0QU80nRWIE'), title: 'Chillout / house radio', tag: 'ไลฟ์' },
    { group: 'City pop และ Synthwave', url: yt('zXHS92Nirfo'), title: 'City pop ญี่ปุ่นยุค 80', tag: 'มิกซ์', en: '80s Japanese city pop' },
    { group: 'เพลงเกมและอนิเมะ', url: yt('h3AMUun9tHk'), title: 'GameChops · VGM study lounge', tag: 'ไลฟ์' },
    { group: 'เพลงเกมและอนิเมะ', url: yt('-GAr6XkB35k'), title: 'เพลงเกมเวอร์ชันเปียโน', tag: 'ไลฟ์', en: 'Video game piano' },
    { group: 'เพลงเกมและอนิเมะ', url: yt('5jaT_8hy3Vg'), title: 'Lofi เพลงเกม', tag: '10 ชม.', en: 'Video game lofi' },
    { group: 'เพลงเกมและอนิเมะ', url: yt('leg3dJ4Xl_Q'), title: 'เพลงเปิดอนิเมะแบบ lofi', tag: '24 ชม.', en: 'Anime openings, lofi' },
    { group: 'เพลงเกมและอนิเมะ', url: yt('zhDwjnYZiCo'), title: 'คาเฟ่ Ghibli', tag: '4 ชม.', en: 'Ghibli coffee shop' },
    { group: 'เพลงเกมและอนิเมะ', url: yt('eEZF9iIv5XM'), title: 'Medieval lofi', tag: 'มิกซ์' },
    { group: 'ไทยและเอเชีย', url: yt('1Tl2FtV06qo'), title: 'Asian lofi radio', tag: 'ไลฟ์' },
    { group: 'ไทยและเอเชีย', url: yt('d-UbSndUGks'), title: 'Thai lofi mix', tag: 'มิกซ์' },
    { group: 'ไทยและเอเชีย', url: yt('b0NX3qfdJiQ'), title: 'เพลงไทยยุคเก่า mix', tag: '1 ชม.', en: 'Thai nostalgia mix' },
    { group: 'ไทยและเอเชีย', url: yt('JtRBIDKR2-I'), title: 'กรุงเทพฯ คืนฝนตก', tag: '1 ชม.', en: 'Bangkok rainy night' },
    { group: 'ไทยและเอเชีย', url: yt('n_rAsI6CvGs'), title: 'เย็นสงบที่เชียงใหม่', tag: '2 ชม.', en: 'Quiet evening in Chiang Mai' },
    { group: 'ไทยและเอเชีย', url: yt('-Vc5kHjdFvA'), title: 'เพลงไทยฟังสบาย', tag: 'มิกซ์', en: 'Easy Thai pop' },
  ];
  let mine = store.get('mine', []); // links the listener opened themselves

  /** Every station in list order: the built-in ones, then the listener's own links. */
  const allStations = () => [...STATIONS, ...mine.map((m) => ({ ...m, group: 'mine' }))];

  // Category chips ("all", one per group, and "mine" once there are own links) and a search box
  // narrow the list. The category is remembered; the search is not.
  const GROUPS = [...new Set(STATIONS.map((s) => s.group))];
  let category = store.get('cat', 'all');
  let query = '';
  const chipLabel = (c) => (c === 'all' ? t('allStations') : c === 'mine' ? t('myLinks') : groupName(c));
  const inCategory = (st) => category === 'all' || st.group === category;

  function matches(st, q) {
    if (!q) return true;
    const words = [st.title, st.en, st.tag, st.tag && tagName(st.tag), st.group, st.group === 'mine' ? t('myLinks') : groupName(st.group)];
    return words.some((w) => w && w.toLowerCase().includes(q));
  }

  function renderChips() {
    const cats = ['all', ...GROUPS, ...(mine.length ? ['mine'] : [])];
    if (!cats.includes(category)) category = 'all';
    const box = $('station-cats');
    // same chips as before: relabel in place, so a chip pressed from the keyboard keeps focus
    if (box.children.length !== cats.length || [...box.children].some((b, i) => b.dataset.cat !== cats[i])) {
      box.replaceChildren(
        ...cats.map((c) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'chip';
          b.dataset.cat = c;
          b.addEventListener('click', () => {
            category = c;
            store.set('cat', c);
            renderStations(currentUrl);
          });
          return b;
        }),
      );
    }
    for (const b of box.children) {
      b.textContent = chipLabel(b.dataset.cat);
      b.setAttribute('aria-pressed', String(b.dataset.cat === category));
    }
  }

  function renderStations(activeUrl) {
    renderChips();
    const button = (st) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.title = st.url;
      const name = document.createElement('span');
      name.textContent = named(st) || st.url;
      const tag = document.createElement('small');
      tag.textContent = st.tag ? tagName(st.tag) : t('mine');
      b.append(name, tag);
      if (st.url === activeUrl) b.className = 'active';
      b.addEventListener('click', () => open(st.url));
      return b;
    };
    const q = query.trim().toLowerCase();
    const shown = allStations().filter((st) => inCategory(st) && matches(st, q));
    const items = [];
    let group = null;
    for (const st of shown) {
      if (st.group !== group) {
        group = st.group;
        const h = document.createElement('p');
        h.className = 'group';
        h.textContent = group === 'mine' ? t('myLinks') : groupName(group);
        items.push(h);
      }
      items.push(button(st));
    }
    if (!shown.length) {
      const p = document.createElement('p');
      p.className = 'none';
      p.textContent = t('noMatch', query.trim());
      items.push(p);
    }
    $('stations').replaceChildren(...items);
    $('station-count').textContent = t('count', shown.length);
  }

  $('station-q').addEventListener('input', (e) => {
    query = e.target.value;
    renderStations(currentUrl);
  });

  function remember(url, title) {
    if (STATIONS.some((s) => s.url === url)) return;
    mine = [{ url, title }, ...mine.filter((s) => s.url !== url)].slice(0, 6);
    store.set('mine', mine);
    renderStations(url);
  }

  // ---------------------------------------------------------------- player

  let player = null;
  let ready = false;
  let pending = null; // link waiting for the API to load
  let currentUrl = null;
  let jumpTo = null; // video to select once a playlist has loaded
  let skipTimer = null;
  let misses = 0; // stations in a row that failed to play; stop skipping after a few
  const ERRORS = { 2: 'err2', 5: 'err5', 100: 'err100', 101: 'err101', 150: 'err101' };

  function showError(msg, watchUrl) {
    const el = $('error');
    el.textContent = msg || '';
    if (msg && watchUrl) {
      const a = document.createElement('a');
      a.href = watchUrl;
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = t('openOnYouTube');
      el.append(' · ', a);
    }
    el.hidden = !msg;
  }

  function loadApi() {
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    tag.onerror = () => !gen && showError(t('apiFail')); // offline, the radio still plays
    document.head.append(tag);
  }

  window.onYouTubeIframeAPIReady = () => {
    player = new YT.Player('player', {
      playerVars: { playsinline: 1, rel: 0, modestbranding: 1 },
      events: {
        onReady: () => {
          ready = true;
          player.setVolume(Number($('vol').value));
          if (pending) play(pending);
        },
        onStateChange: onState,
        onError: (e) => {
          const id = player.getVideoData()?.video_id;
          const watch = id ? 'https://www.youtube.com/watch?v=' + id : currentUrl;
          const msg = ERRORS[e.data] ? t(ERRORS[e.data]) : t('errCode', e.data);
          // keep the music going: skip to the next station, unless several have failed in a row
          // (then the problem is more likely the connection than the station)
          if (++misses <= 3 && currentUrl) {
            showError(msg + ' · ' + t('skipping'), watch);
            clearTimeout(skipTimer);
            skipTimer = setTimeout(() => stepStation(1), 3000);
          } else showError(msg, watch);
        },
      },
    });
  };

  function play(link) {
    if (!ready) {
      pending = link;
      return;
    }
    pending = null;
    showError('');
    $('screen-empty').hidden = true;
    // YouTube Music "mixes" (RD…) are personal radios that the embedded player often can't load,
    // so for those we play the song itself.
    const usableList = link.listId && !link.listId.startsWith('RD') ? link.listId : null;
    if (usableList) {
      jumpTo = link.index ? null : link.videoId;
      const opts = { list: usableList, listType: 'playlist', index: Math.max(0, link.index - 1) };
      link.cueOnly ? player.cuePlaylist(opts) : player.loadPlaylist(opts);
    } else if (link.videoId) {
      jumpTo = null;
      link.cueOnly ? player.cueVideoById(link.videoId) : player.loadVideoById(link.videoId);
    } else {
      showError(t('mixFail'));
    }
  }

  /**
   * Move to the station before or after the current one, wrapping round the list. With a category
   * chosen, stay inside it (as long as the current station belongs to it); the search box doesn't
   * limit this, since it is only for finding a station.
   */
  function stepStation(dir) {
    const all = allStations();
    const picked = all.filter(inCategory);
    const list = picked.some((st) => st.url === currentUrl) ? picked : all;
    if (!list.length) return;
    const i = list.findIndex((st) => st.url === currentUrl);
    const next = list[(i + dir + list.length) % list.length];
    open(next.url);
  }

  /** Prev/next: within a playlist while there is room, otherwise to the neighbouring station. */
  function step(dir) {
    if (gen) return stepStation(dir);
    if (!ready || !currentUrl) return;
    const list = player.getPlaylist() || [];
    const at = player.getPlaylistIndex();
    if (list.length > 1 && at + dir >= 0 && at + dir < list.length) dir > 0 ? player.nextVideo() : player.previousVideo();
    else stepStation(dir);
  }

  // ---------------------------------------------------------------- Lofi Room radio

  const music = createMusic();
  let gen = null; // the lofi: station playing (or cued), instead of YouTube
  const isGen = (url) => typeof url === 'string' && url.startsWith('lofi:');
  const genStation = (url) => STATIONS.find((st) => st.url === url);

  function openGen(url, cueOnly) {
    gen = url;
    currentUrl = url;
    store.set('last', url);
    $('url').value = '';
    renderStations(url);
    showError('');
    if (ready && player.getPlayerState?.() === YT.PlayerState.PLAYING) player.pauseVideo();
    $('screen-empty').hidden = true;
    $('screen').classList.add('gen');
    $('title').textContent = named(genStation(url));
    $('play').disabled = false;
    $('prev').disabled = $('next').disabled = false;
    if (!cueOnly) music.play(url.slice(5));
    else labelGen(music.info());
  }
  function leaveGen() {
    if (!gen) return;
    gen = null;
    music.pause();
    $('screen').classList.remove('gen', 'spinning');
  }
  /** The cassette on the screen: the chord now, the key and tempo, the reels turning while it plays. */
  function labelGen(info) {
    if (!gen) return;
    $('play').dataset.playing = String(!!info.playing);
    labelPlay();
    if (info.chord) $('gen-chord').textContent = info.chord;
    $('gen-meta').textContent = info.track ? t('genMeta', info.track, info.key, info.bpm) : t('genReady');
    $('screen').classList.toggle('spinning', !!info.playing);
    if ('mediaSession' in navigator && info.playing) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: named(genStation(gen)), artist: 'Lofi Room', album: info.key ? info.key + ' · ' + info.bpm + ' BPM' : '' });
      navigator.mediaSession.setActionHandler('play', () => music.play(gen.slice(5)));
      navigator.mediaSession.setActionHandler('pause', () => music.pause());
      navigator.mediaSession.setActionHandler('nexttrack', () => music.next());
    }
  }
  music.onChange(labelGen);
  window.LofiMusic = music;
  music.setVolume(Number($('vol').value || 60) / 100);

  function open(url) {
    if (isGen(url) && tog?.state.status === 'on') tog.radio(url === 'lofi:auto' ? sceneId : url.slice(5)); // in a room, the radio is everyone's
    clearTimeout(skipTimer);
    if (isGen(url)) {
      openGen(url);
      return;
    }
    leaveGen();
    const link = parseLink(url);
    if (!link) {
      showError(t('badLink'));
      return;
    }
    currentUrl = url;
    $('url').value = url;
    store.set('last', url);
    renderStations(url);
    play(link);
  }

  function onState(e) {
    if (gen) return; // the radio has the deck; YouTube is only pausing
    const S = YT.PlayerState;
    const list = player.getPlaylist() || [];
    if (jumpTo && list.length) {
      const i = list.indexOf(jumpTo);
      jumpTo = null;
      if (i > 0) {
        player.playVideoAt(i);
        return;
      }
    }
    if (e.data === S.PLAYING) misses = 0;
    // a video, a mix or the last song of a playlist has finished: carry on with the next station
    if (e.data === S.ENDED) {
      const at = player.getPlaylistIndex();
      if (list.length < 2 || at >= list.length - 1) {
        stepStation(1);
        return;
      }
    }
    const playing = e.data === S.PLAYING || e.data === S.BUFFERING;
    const btn = $('play');
    btn.disabled = false;
    btn.dataset.playing = String(playing);
    labelPlay();
    $('prev').disabled = $('next').disabled = !currentUrl;
    const title = player.getVideoData()?.title;
    if (title) {
      $('title').textContent = title;
      if (e.data === S.PLAYING && currentUrl) {
        const known = mine.find((s) => s.url === currentUrl);
        if (!known || known.title !== title) remember(currentUrl, list.length > 1 ? title + ' · ' + t('playlist') : title);
      }
    }
  }

  function labelPlay() {
    $('play').setAttribute('aria-label', t($('play').dataset.playing === 'true' ? 'pause' : 'play'));
  }

  $('load-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if ($('url').value.trim()) open($('url').value);
  });
  $('play').addEventListener('click', () => {
    if (gen) {
      music.playing ? music.pause() : music.play(gen.slice(5));
      return;
    }
    if (!ready) return;
    const s = player.getPlayerState();
    if (s === YT.PlayerState.PLAYING || s === YT.PlayerState.BUFFERING) player.pauseVideo();
    else player.playVideo();
  });
  $('prev').addEventListener('click', () => (gen ? stepStation(-1) : step(-1)));
  // on the radio: a new track (for the whole room, when the room's radio is what is playing)
  $('next').addEventListener('click', () => (gen && music.playing ? (music.shared && tog?.state.status === 'on' ? tog.radio(music.shared.mood) : music.next()) : step(1)));
  $('vol').value = store.get('vol', 60);
  $('vol').addEventListener('input', (e) => {
    store.set('vol', Number(e.target.value));
    if (ready) player.setVolume(Number(e.target.value));
    music.setVolume(Number(e.target.value) / 100);
  });

  // ---------------------------------------------------------------- ambience + time of day

  // The scene's own sound (ambience.js): rain in the room, waves at the sea, the fire at camp…
  const amb = createAmbience({
    levels: () => {
      const { scene, state } = window.LofiScenes.peek();
      return scene?.sound?.(state);
    },
    weather: () => window.LofiScenes.weatherSound(),
  });
  $('amb-vol').value = store.get('amb-vol', store.get('rain-vol', 35));
  amb.setVolume(Number($('amb-vol').value) / 100);
  $('amb-toggle').addEventListener('click', (e) => {
    const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
    e.currentTarget.setAttribute('aria-pressed', String(on));
    labelAmb();
    amb.setOn(on);
  });
  function labelAmb() {
    const on = $('amb-toggle').getAttribute('aria-pressed') === 'true';
    $('amb-toggle').title = t(on ? 'ambOff' : 'ambOn');
  }
  $('amb-vol').addEventListener('input', (e) => {
    store.set('amb-vol', Number(e.target.value));
    amb.setVolume(Number(e.target.value) / 100);
  });
  addEventListener('lofi:phase', (e) => amb.setPhase(e.detail.phase));
  amb.setPhase(window.LofiScenes.phase());

  // Time of day: 'auto' follows the clock; a click steps through dawn, day, dusk and night.
  const TIMES = ['auto', ...window.LofiScenes.phases];
  let timeMode = store.get('time', 'auto');
  if (!TIMES.includes(timeMode)) timeMode = 'auto';
  window.LofiScenes.time(timeMode);
  $('time-mode').addEventListener('click', () => {
    timeMode = TIMES[(TIMES.indexOf(timeMode) + 1) % TIMES.length];
    store.set('time', timeMode);
    window.LofiScenes.time(timeMode);
    labelTime();
  });
  function labelTime() {
    const b = $('time-mode');
    const now = t('time_' + window.LofiScenes.phase());
    $('time-label').textContent = timeMode === 'auto' ? t('timeAuto') : now;
    b.querySelector('use').setAttribute('href', '#i-' + (window.LofiScenes.phase() === 'night' ? 'moon' : 'sun'));
    b.title = (timeMode === 'auto' ? t('timeAutoHint') + ' (' + now + ')' : t('timeFixedHint')) + ' · ' + t('timeNext');
  }
  addEventListener('lofi:phase', labelTime);

  // Weather: 'auto' comes and goes by itself; a click steps through what this scene can have.
  const WX_ICON = { rain: 'rain', storm: 'storm', fog: 'fog', snow: 'snow' };
  let wxMode = store.get('weather', 'auto');
  window.LofiScenes.weather(wxMode);
  $('weather-mode').addEventListener('click', () => {
    const { kinds } = window.LofiScenes.weatherNow();
    const steps = ['auto', ...kinds];
    // a held kind this scene can't have counts as auto
    wxMode = steps[(Math.max(0, steps.indexOf(wxMode)) + 1) % steps.length];
    store.set('weather', wxMode);
    window.LofiScenes.weather(wxMode);
  });
  function labelWeather() {
    let { mode, kind, kinds } = window.LofiScenes.weatherNow();
    const held = mode !== 'auto' && kinds.includes(mode);
    if (held) kind = mode; // a held one shows at once, before the old weather has finished clearing
    const now = t('wx_' + kind);
    const b = $('weather-mode');
    $('weather-label').textContent = held ? now : t('wxAuto');
    const clear = window.LofiScenes.phase() === 'night' ? 'moon' : 'sun';
    b.querySelector('use').setAttribute('href', '#i-' + (kind === 'clear' ? clear : WX_ICON[kind]));
    b.title = (held ? t('wxFixedHint') : t('wxAutoHint') + ' (' + now + ')') + ' · ' + t('timeNext');
  }
  addEventListener('lofi:weather', labelWeather);
  addEventListener('lofi:weather', () => music.setWeather(window.LofiScenes.weatherNow().kind));
  music.setWeather(window.LofiScenes.weatherNow().kind);
  addEventListener('lofi:phase', labelWeather);
  labelWeather();

  // ---------------------------------------------------------------- clock + focus timer

  const pad = (n) => String(n).padStart(2, '0');
  function tickClock() {
    const now = new Date();
    $('time').textContent = pad(now.getHours()) + ':' + pad(now.getMinutes());
    $('date').textContent = now.toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
    // the festival, if there is one: on New Year's Eve, a countdown in the last ten minutes
    const fest = window.LofiScenes.festivalNow();
    const line = $('festival');
    line.hidden = !fest;
    if (!fest) return;
    let text = t('fest_' + fest);
    const m = window.LofiScenes.toMidnight(now);
    if (fest === 'newyear' && m < 0 && m > -10) {
      const left = Math.ceil(-m * 60);
      text = t('countdown', Math.floor(left / 60) + ':' + pad(left % 60));
    } else if (fest === 'newyear' && m >= 0 && m < 180) text = t('happyNewYear', now.getFullYear());
    line.textContent = text;
  }
  addEventListener('lofi:festival', () => tickClock());

  const MODES = {
    focus: { label: 'focus', secs: 25 * 60, done: 'focusDone', next: 'focusNext' },
    rest: { label: 'rest', secs: 5 * 60, done: 'restDone', next: 'restNext' },
  };
  let mode = 'focus';
  let left = MODES.focus.secs;
  let endsAt = null; // timestamp of the end of this phase, while running
  let phaseTimer = null;
  let armed = []; // chime notes already scheduled on the audio clock for the end of this phase

  // Browsers slow a background tab's timers down, to once a minute after a while, so the timer
  // can't rely on them to be on time. Two things keep it honest:
  //  - the chime is scheduled ahead on the Web Audio clock, which keeps exact time in the
  //    background, so it sounds right when the phase ends;
  //  - phases are counted from when each one should have ended, never from when a late timer
  //    finally noticed, so the schedule doesn't drift.

  const audioCtx = audioContext;

  /** Play the two-note chime `delay` seconds from now; returns the notes so they can be cancelled. */
  function chime(delay = 0) {
    const ctx = audioCtx();
    if (!ctx) return [];
    return [660, 880].map((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      o.type = 'sine';
      const t = ctx.currentTime + Math.max(0, delay) + i * 0.25;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.2, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 1);
      return o;
    });
  }

  function disarm() {
    clearTimeout(phaseTimer);
    for (const o of armed) {
      try {
        o.stop();
      } catch {
        /* already stopped */
      }
    }
    armed = [];
  }

  /** Get ready for the end of the current phase: the chime on the audio clock, plus a timer. */
  function arm() {
    disarm();
    const ms = endsAt - Date.now();
    const audio = audioContext();
    if (audio && audio.state === 'running') armed = chime(ms / 1000);
    phaseTimer = setTimeout(endPhase, ms);
  }

  function endPhase() {
    if (!endsAt || Date.now() < endsAt - 250) return;
    const finished = mode;
    const heard = armed.length > 0;
    armed = [];
    // if the tab slept through several phases, catch up on all of them
    while (Date.now() >= endsAt - 250) {
      if (mode === 'focus') addRound(endsAt); // a whole round done: the room grows (growth.js)
      mode = mode === 'focus' ? 'rest' : 'focus';
      endsAt += MODES[mode].secs * 1000;
    }
    if (!heard) chime();
    notify(finished);
    arm();
    renderTimer();
  }

  function renderTimer() {
    if (endsAt && Date.now() >= endsAt - 250) endPhase();
    const secs = endsAt ? Math.max(0, Math.round((endsAt - Date.now()) / 1000)) : left;
    const text = pad(Math.floor(secs / 60)) + ':' + pad(secs % 60);
    $('focus-time').textContent = text;
    $('focus-mode').textContent = t(MODES[mode].label);
    document.title = endsAt ? text + ' · ' + t(MODES[mode].label) : 'Lofi Room';
  }

  // ---- optional desktop notifications, for when the room is in a background tab
  const canNotify = 'Notification' in window;
  let notifyOn = canNotify && Notification.permission === 'granted' && store.get('notify', false);

  function showNotifyState() {
    const b = $('focus-notify');
    b.hidden = !canNotify;
    b.setAttribute('aria-pressed', String(notifyOn));
    const denied = canNotify && Notification.permission === 'denied';
    const label = t(denied ? 'notifyBlocked' : notifyOn ? 'notifyOff' : 'notify');
    b.title = label;
    b.setAttribute('aria-label', label);
  }

  function notify(finished) {
    if (!notifyOn || !document.hidden || Notification.permission !== 'granted') return;
    try {
      const n = new Notification(t(MODES[finished].done), { body: t(MODES[finished].next), tag: 'lofi-room-timer', silent: true });
      n.onclick = () => {
        window.focus();
        n.close();
      };
    } catch {
      /* some mobile browsers only allow notifications from a service worker */
    }
  }

  $('focus-notify').addEventListener('click', async () => {
    if (!canNotify) return;
    if (!notifyOn && Notification.permission === 'default') await Notification.requestPermission();
    notifyOn = Notification.permission === 'granted' && !notifyOn;
    store.set('notify', notifyOn);
    showNotifyState();
  });
  showNotifyState();

  function setRunning(on) {
    $('focus-start').textContent = t(on ? 'stop' : 'start');
    $('focus-start').classList.toggle('running', on);
  }

  $('focus-start').addEventListener('click', () => {
    if (endsAt) {
      left = Math.max(0, Math.round((endsAt - Date.now()) / 1000));
      endsAt = null;
      disarm();
    } else {
      audioCtx(); // a click is the moment browsers allow sound to start
      endsAt = Date.now() + left * 1000;
      arm();
    }
    setRunning(!!endsAt);
    renderTimer();
  });
  $('focus-reset').addEventListener('click', () => {
    disarm();
    mode = 'focus';
    left = MODES.focus.secs;
    endsAt = null;
    setRunning(false);
    renderTimer();
  });
  // coming back to the tab: catch up at once rather than on the next (possibly slow) tick
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      tickClock();
      renderTimer();
    }
  });

  tickClock();
  renderTimer();
  setInterval(() => {
    tickClock();
    renderTimer();
  }, 1000);

  // ---------------------------------------------------------------- focus journal

  // The week as a little pixel chart (a brick for every round, today in the accent colour) with
  // the sill plant as it stands now, and under it what the room has earned and what comes next.
  function renderJournal() {
    const g = growthStats();
    const cv = $('journal-canvas');
    cv.width = 224;
    cv.height = 84;
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#ffb35c';
    drawInto(cv, () => {
      px(0, 0, 224, 84, '#171226');
      for (let y = 6; y < 74; y += 12) px(4, y, 156, 1, '#211a34');
      px(4, 74, 156, 1, '#4b3a64');
      g.week.forEach((d, i) => {
        const x = 7 + i * 22;
        const today = i === 6;
        const shown = Math.min(d.n, 11);
        for (let k = 0; k < shown; k++) {
          px(x, 68 - k * 6, 16, 5, today ? accent : '#7a6194');
          px(x, 68 - k * 6, 16, 1, 'rgba(255, 255, 255, 0.25)');
          px(x, 72 - k * 6, 16, 1, 'rgba(0, 0, 0, 0.25)');
        }
        if (d.n > shown) px(x + 6, 68 - shown * 6 + 2, 4, 2, today ? accent : '#7a6194'); // more than fits
        if (!d.n) px(x + 6, 72, 4, 1, '#3a2e58');
      });
      // the plant on its bit of sill, by the window's night sky
      px(166, 4, 54, 70, '#1c2452');
      for (const [sx, sy] of [[174, 12], [190, 22], [208, 10], [214, 30], [180, 36]]) px(sx, sy, 1, 1, '#cfd8ff');
      px(164, 74, 58, 4, '#6d5585');
      px(164, 74, 58, 1, '#9a84b3');
      drawPlant(193, 74, g.plant, 0);
    });

    const fmt = new Intl.DateTimeFormat(lang === 'th' ? 'th-TH' : 'en-GB', { weekday: 'short' });
    $('journal-days').replaceChildren(
      ...g.week.map((d, i) => {
        const el = document.createElement('span');
        const [y, m, day] = d.key.split('-').map(Number);
        el.textContent = fmt.format(new Date(y, m - 1, day)) + (d.n ? ' ' + d.n : '');
        if (i === 6) el.className = 'today';
        return el;
      }),
    );
    $('j-today').textContent = t('jRounds', g.today);
    $('j-streak').textContent = t('jDays', g.streak);
    $('j-best').textContent = t('jBest', g.best);
    $('j-total').textContent = t('jRounds', g.total);
    $('j-time').textContent = t('jTime', Math.floor(g.minutes / 60), g.minutes % 60);
    $('journal-plant').textContent = t('jPlant', g.plant, g.plantMax) + ' · ' + (g.plantLeft ? t('jPlantLeft', g.plantLeft) : t('jPlantDone'));
    $('journal-decor').replaceChildren(
      ...DECOR.map((d) => {
        const li = document.createElement('li');
        const have = g.total >= d.at;
        li.className = have ? 'have' : '';
        const name = document.createElement('span');
        name.textContent = t('decor_' + d.id);
        const state = document.createElement('span');
        state.textContent = have ? t('jHave') : t('jLocked', d.at - g.total);
        li.append(name, state);
        return li;
      }),
    );
    $('journal-cat').textContent = t('jCat') + ' ' + '♥'.repeat(g.bond) + '♡'.repeat(g.bondMax - g.bond) + ' · ' + t('bond_' + g.bond);
  }
  function labelJournal() {
    const b = $('journal-open');
    const label = t(b.classList.contains('new') ? 'jNew' : 'journal');
    b.title = label;
    b.setAttribute('aria-label', label);
  }
  $('journal-open').addEventListener('click', () => {
    $('journal-open').classList.remove('new');
    labelJournal();
    renderJournal();
    $('journal').showModal();
  });
  $('journal-close').addEventListener('click', () => $('journal').close());
  $('journal').addEventListener('click', (e) => e.target === $('journal') && $('journal').close());
  $('journal-reset').addEventListener('click', () => {
    if (!confirm(t('jResetAsk'))) return;
    resetGrowth();
    renderJournal();
  });
  // something grew or arrived: a dot on the button until the journal is next opened
  addEventListener('lofi:growth', (e) => {
    if (e.detail.grew || e.detail.unlocked.length) {
      $('journal-open').classList.add('new');
      labelJournal();
    }
    if ($('journal').open) renderJournal();
  });
  labelJournal();

  // ---------------------------------------------------------------- scenes + clean view

  // a click travels there (a short train or boat ride); at start-up the scene just appears
  function pickScene(id, travel) {
    const scene = travel ? window.LofiScenes.go(id) : window.LofiScenes.set(id);
    amb.setScene(scene.id);
    music.setScene(scene.id);
    store.set('scene', scene.id);
    sceneId = scene.id;
    labelScene();
    sceneHook?.();
  }
  let sceneId = null;
  let sceneHook = null; // listening together wants to know when we go somewhere else
  let tog = null;
  function labelScene() {
    const name = named(window.LofiScenes.list.find((x) => x.id === sceneId), 'name');
    $('scene-name').textContent = name;
    $('map-open').title = t('mapHint');
    $('map-open').setAttribute('aria-label', name + ' · ' + t('mapHint'));
  }
  /** The arrows beside the name: the next scene along, round the list. */
  function stepScene(dir) {
    const list = window.LofiScenes.list;
    const i = list.findIndex((x) => x.id === sceneId);
    pickScene(list[(i + dir + list.length) % list.length].id, true);
  }
  $('scene-prev').addEventListener('click', () => stepScene(-1));
  $('scene-next').addEventListener('click', () => stepScene(1));
  pickScene(store.get('scene', 'room'));

  // the map: every place on one island; picking one rides there
  function openMap() {
    const here = window.LofiScenes.peek().scene?.id;
    const places = window.LofiScenes.list.map((sc) => ({ id: sc.id, name: named(sc, 'name'), accent: sc.accent }));
    renderMap($('map-canvas'), $('map-pins'), places, here, (id) => {
      $('map').close();
      if (id !== here) pickScene(id, true);
    });
    $('map').showModal();
    $('map-pins').querySelector('.here')?.focus();
  }
  $('map-open').addEventListener('click', openMap);
  $('map-close').addEventListener('click', () => $('map').close());
  $('map').addEventListener('click', (e) => e.target === $('map') && $('map').close()); // a click on the backdrop

  $('hide-ui').addEventListener('click', (e) => {
    const clean = !$('hud').classList.contains('clean');
    $('hud').classList.toggle('clean', clean);
    e.currentTarget.setAttribute('aria-pressed', String(clean));
    e.currentTarget.querySelector('use').setAttribute('href', clean ? '#i-eye' : '#i-eye-off');
    labelHide();
  });
  function labelHide() {
    const label = t($('hud').classList.contains('clean') ? 'show' : 'hide');
    $('hide-ui').setAttribute('aria-label', label);
    $('hide-ui').title = label;
  }

  // ---------------------------------------------------------------- screensaver

  // The screen button leaves only the scene and the clock, full screen, and rides on to the next
  // scene every few minutes. The music keeps playing. Any click, tap or key comes back.
  const SAVER_S = Math.max(5, Number(store.get('saverEvery', 180)) || 180); // seconds in each scene
  let saver = null; // { timer, lock, full } while it is on
  function saverOn() {
    if (saver) return;
    for (const d of document.querySelectorAll('dialog[open]')) d.close();
    saver = { timer: setInterval(() => !document.hidden && stepScene(1), SAVER_S * 1000), lock: null, full: false };
    document.body.classList.add('saver');
    $('saver-hint').textContent = t('saverHint');
    // full screen and a screen that stays awake, where the browser allows them; fine without
    document.documentElement.requestFullscreen?.().then(() => saver && (saver.full = true)).catch(() => {});
    keepAwake();
    setTimeout(() => {
      if (!saver) return;
      addEventListener('pointerdown', saverOff);
      addEventListener('keydown', saverOff);
    });
  }
  function keepAwake() {
    if (!saver || document.hidden) return;
    navigator.wakeLock?.request('screen').then((lock) => (saver ? (saver.lock = lock) : lock.release())).catch(() => {});
  }
  function saverOff() {
    if (!saver) return;
    clearInterval(saver.timer);
    saver.lock?.release().catch(() => {});
    const full = saver.full;
    saver = null;
    document.body.classList.remove('saver');
    removeEventListener('pointerdown', saverOff);
    removeEventListener('keydown', saverOff);
    if (full && document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }
  $('saver-open').addEventListener('click', saverOn);
  document.addEventListener('fullscreenchange', () => saver?.full && !document.fullscreenElement && saverOff()); // Esc out of full screen
  document.addEventListener('visibilitychange', keepAwake); // the lock is dropped when the tab is hidden

  // ---------------------------------------------------------------- keeping a moment

  // The camera button saves what the scene looks like now (never the panels): a PNG, or three
  // seconds of it as a GIF that loops. Both are made here in the page and offered as a download.
  // a 640 x 360 scene comes out 1920 x 1080; the GIF 1280 x 720, or 640 x 360 when more than `busy`
  // of the picture changes from frame to frame (snowfall, a flickering lamp), which keeps it about a third the size
  const SHOT = { scale: 3, gifScale: 2, frames: 36, busy: 0.1 };
  let shotUrl = null;
  let shooting = false;

  function showShot(blob, ext, size) {
    if (shotUrl) URL.revokeObjectURL(shotUrl);
    shotUrl = URL.createObjectURL(blob);
    const stamp = new Date().toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '-');
    $('shot-img').src = shotUrl;
    $('shot-img').hidden = false;
    const a = $('shot-save');
    a.href = shotUrl;
    a.download = `lofi-room-${sceneId}-${stamp}.${ext}`;
    a.hidden = false;
    const kb = blob.size / 1024;
    $('shot-status').textContent = t('shotReady', ext.toUpperCase() + (size ? ' ' + size : ''), kb > 1024 ? (kb / 1024).toFixed(1) + ' MB' : Math.round(kb) + ' KB');
  }
  function shotBusy(on) {
    shooting = on;
    $('shot-png').disabled = $('shot-gif').disabled = on;
  }

  function takePng() {
    const img = window.LofiScenes.grab();
    const small = document.createElement('canvas');
    small.width = img.width;
    small.height = img.height;
    small.getContext('2d').putImageData(img, 0, 0);
    const big = document.createElement('canvas');
    big.width = img.width * SHOT.scale;
    big.height = img.height * SHOT.scale;
    const c = big.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.drawImage(small, 0, 0, big.width, big.height);
    big.toBlob((blob) => blob && showShot(blob, 'png', `${big.width}×${big.height}`), 'image/png');
  }

  function takeGif() {
    if (shooting) return;
    shotBusy(true);
    const frames = [];
    $('shot-status').textContent = t('shotRecording', 0);
    window.LofiScenes.watch(() => {
      frames.push(window.LofiScenes.grab());
      $('shot-status').textContent = t('shotRecording', Math.round((frames.length / SHOT.frames) * 100));
      if (frames.length < SHOT.frames) return;
      window.LofiScenes.watch(null);
      encodeGif(frames);
    });
  }
  /** Turn the frames into a file a few at a time, so the page (and the music) never stalls. */
  async function encodeGif(frames) {
    const { width, height } = frames[0];
    const pause = () => new Promise((r) => setTimeout(r));
    $('shot-status').textContent = t('shotEncoding', 0);
    await pause();
    // the palette comes from a spread of the frames; colours it never saw go to their nearest
    const { palette, indexOf } = quantize([0, 0.25, 0.5, 0.75, 1].map((f) => frames[Math.round(f * (frames.length - 1))].data));
    // first every frame as palette indices, counting how much moves between one and the next
    const total = frames.length;
    let moved = 0;
    for (let f = 0; f < total; f++) {
      const d = frames[f].data;
      const idx = new Uint8Array(width * height);
      const prev = f ? frames[f - 1] : null;
      for (let i = 0, p = 0; i < idx.length; i++, p += 4) {
        idx[i] = indexOf(d[p], d[p + 1], d[p + 2]);
        if (prev && idx[i] !== prev[i]) moved++;
      }
      frames[f] = idx; // the pixels are done with
      $('shot-status').textContent = t('shotEncoding', Math.round(((f + 1) / total) * 50));
      await pause();
    }
    const busy = moved / ((total - 1) * width * height) > SHOT.busy;
    const scale = busy ? 1 : SHOT.gifScale;
    const gif = gifWriter({ width, height, palette, delay: 8, scale });
    for (let f = 0; f < total; f++) {
      gif.add(frames[f]);
      $('shot-status').textContent = t('shotEncoding', 50 + Math.round(((f + 1) / total) * 50));
      await pause();
    }
    showShot(new Blob([gif.end()], { type: 'image/gif' }), 'gif', `${width * scale}×${height * scale}`);
    shotBusy(false);
  }

  $('shot-open').addEventListener('click', () => {
    if (!shooting && !shotUrl) $('shot-status').textContent = t('shotHint');
    $('shot-gif').hidden = window.LofiScenes.still; // nothing moves with reduced motion on
    $('shot').showModal();
  });
  $('shot-close').addEventListener('click', () => $('shot').close());
  $('shot').addEventListener('click', (e) => e.target === $('shot') && $('shot').close());
  $('shot-png').addEventListener('click', takePng);
  $('shot-gif').addEventListener('click', takeGif);

  // ---------------------------------------------------------------- listening together

  // A private room behind a link (together.js): who is here and where, a wave or a heart, and
  // the Lofi Room radio shared, so everyone hears the same track at the same bar.
  const HUES = [30, 350, 200, 140, 270, 50];
  const sceneName = (id) => named(window.LofiScenes.list.find((x) => x.id === id) || { name: id }, 'name');
  const stationFor = (mood) => (STATIONS.some((st) => st.url === 'lofi:' + mood) ? 'lofi:' + mood : 'lofi:auto');
  let who = store.get('who', { name: '', hue: HUES[Math.floor(Math.random() * HUES.length)] });

  /** Tune this browser to the room's radio (needs a click first, like any sound). */
  function followRadio() {
    const radio = tog.state.radio;
    if (!radio) return;
    const cur = music.shared;
    if (cur && cur.seed === radio.seed >>> 0 && cur.t0 === radio.startedAt && music.playing) return; // already there
    music.sync(radio);
    const url = stationFor(radio.mood);
    if (gen !== url || !music.playing) openGen(url);
  }

  function showPeople() {
    const st = tog.state;
    const all = st.status === 'on' && st.me ? [{ ...st.me, me: true }, ...st.people] : [];
    // they sit in the gap between the player and the station list, where the panels don't cover them
    const [left, right] = [document.querySelector('.bottom > :first-child'), document.querySelector('.bottom > :last-child')].map((el) => el.getBoundingClientRect());
    const gap = left !== right && right.left - left.right > 80 ? (left.right + right.left) / 2 / innerWidth : 0.5;
    window.LofiScenes.people(all.filter((p) => p.scene === sceneId).map((p) => ({ id: p.id, hue: p.hue, me: !!p.me })), gap);
    return all;
  }

  function renderTogether() {
    const st = tog.state;
    const on = st.status === 'on';
    const all = showPeople();
    const b = $('together-open');
    b.classList.toggle('on', on);
    $('together-count').textContent = on ? String(all.length) : '';
    const label = on ? t('tgIn', all.length) : t('together');
    b.title = label;
    b.setAttribute('aria-label', label);

    $('tg-off').hidden = on;
    $('tg-on').hidden = !on;
    const code = invited();
    $('tg-go').textContent = st.status === 'connecting' ? t('tgConnecting') : code && st.status !== 'full' ? t('tgJoin') : t('tgCreate');
    $('tg-go').disabled = st.status === 'connecting';
    $('tg-status').textContent = st.status === 'full' ? t('tgFull') : st.status === 'lost' ? t('tgLost') : code ? t('tgInvited') : '';
    if (!on) return;
    $('tg-link').value = linkFor(st.code);
    $('tg-people').replaceChildren(
      ...all.map((p) => {
        const li = document.createElement('li');
        const dot = document.createElement('span');
        dot.className = 'dot';
        dot.style.background = `hsl(${Number(p.hue) || 0}, 46%, 45%)`;
        const name = document.createElement('span');
        name.className = 'name';
        name.textContent = p.name + (p.me ? ' · ' + t('tgYou') : ''); // a name is someone else's text: never markup
        const where = document.createElement(p.me || p.scene === sceneId ? 'span' : 'button');
        where.className = 'where';
        where.textContent = sceneName(p.scene);
        if (where.tagName === 'BUTTON') {
          where.type = 'button';
          where.title = t('tgGo');
          where.addEventListener('click', () => {
            $('together').close();
            pickScene(p.scene, true);
          });
        }
        li.append(dot, name, where);
        return li;
      }),
    );
    const radio = st.radio;
    const mine = radio && music.shared && music.shared.seed === radio.seed >>> 0 && gen && music.playing;
    $('tg-radio').textContent = radio ? t('tgRadio', named(genStation(stationFor(radio.mood)))) + (mine ? ' · ' + t('tgTuned') : '') : t('tgNoRadio');
    $('tg-listen').hidden = !radio || !!mine;
  }

  if (togetherOn) {
    tog = createTogether({
      onChange: renderTogether,
      onEmote: (m) => window.LofiScenes.emote(m.kind === 'heart' && m.to ? m.to : m.from, m.kind),
      // the room's radio changed (or we have just come in): follow it if we are listening to the radio already
      onRadio(radio, first) {
        if (!radio) {
          if (music.shared) music.sync(null);
        } else if (music.shared || (!first && gen && music.playing)) followRadio();
        renderTogether();
      },
    });
    sceneHook = () => {
      tog.move(sceneId);
      renderTogether();
    };
    $('together-open').hidden = false;
    $('tg-name').value = who.name;
    $('tg-hues').replaceChildren(
      ...HUES.map((h) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'hue';
        b.style.background = `hsl(${h}, 46%, 45%)`;
        b.setAttribute('aria-pressed', String(h === who.hue));
        b.setAttribute('aria-label', t('tgColour') + ' ' + (HUES.indexOf(h) + 1));
        b.addEventListener('click', () => {
          who.hue = h;
          for (const o of $('tg-hues').children) o.setAttribute('aria-pressed', String(o === b));
        });
        return b;
      }),
    );
    $('together-open').addEventListener('click', () => {
      renderTogether();
      $('together').showModal();
    });
    $('together-close').addEventListener('click', () => $('together').close());
    $('together').addEventListener('click', (e) => e.target === $('together') && $('together').close());
    $('tg-off').addEventListener('submit', (e) => {
      e.preventDefault();
      who.name = $('tg-name').value.trim().slice(0, 16) || t('tgGuest');
      store.set('who', who);
      const me = { name: who.name, hue: who.hue, scene: sceneId };
      const code = tog.state.status === 'full' ? null : invited();
      const joined = code ? tog.join(code, me) : tog.create(me);
      // the address bar becomes the invitation, so it can be copied from there too
      if (joined) history.replaceState(null, '', linkFor(joined));
    });
    $('tg-copy').addEventListener('click', async () => {
      $('tg-link').select();
      try {
        await navigator.clipboard.writeText($('tg-link').value);
        $('tg-copy').textContent = t('tgCopied');
        setTimeout(() => ($('tg-copy').textContent = t('tgCopy')), 1600);
      } catch {
        /* no clipboard access: the link is selected, ready to copy by hand */
      }
    });
    $('tg-listen').addEventListener('click', () => {
      followRadio();
      renderTogether();
    });
    $('tg-wave').addEventListener('click', () => tog.emote('wave'));
    $('tg-leave').addEventListener('click', () => {
      tog.leave();
      if (music.shared) music.sync(null);
      const u = new URL(location.href);
      u.searchParams.delete('room');
      history.replaceState(null, '', u);
      renderTogether();
    });
    // a tap on someone sitting in the scene: a heart for them, or a wave if it is you
    addEventListener('resize', showPeople);
    addEventListener('lofi:person', (e) => (e.detail.me ? tog.emote('wave') : tog.emote('heart', e.detail.id)));
    music.onChange(() => $('together').open && renderTogether());
    renderTogether();
    // arrived by an invitation: ask for a name before going in
    if (invited()) $('together').showModal();
  }

  // ---------------------------------------------------------------- language

  /** Put every piece of text on the page into the current language, keeping all state. */
  function relabel() {
    if (gen) {
      $('title').textContent = named(genStation(gen));
      labelGen(music.info());
    }
    applyStatic();
    const b = $('lang');
    b.textContent = t('switchTo');
    b.lang = lang === 'th' ? 'en' : 'th';
    b.title = t('switchLabel');
    b.setAttribute('aria-label', b.title);
    labelScene();
    renderStations(currentUrl);
    if (!player?.getVideoData?.()?.title) $('title').textContent = t('noStation');
    labelPlay();
    labelAmb();
    labelTime();
    labelWeather();
    labelHide();
    labelJournal();
    if ($('journal').open) renderJournal();
    if (tog) renderTogether();
    showNotifyState();
    setRunning(!!endsAt);
    tickClock();
    renderTimer();
  }
  $('lang').addEventListener('click', () => {
    setLang(lang === 'th' ? 'en' : 'th');
    relabel();
  });

  // After a few quiet seconds the panels fade out so the scene can breathe; any mouse move,
  // key or touch brings them back. The clock and the video stay on screen.
  const IDLE_MS = 5000;
  let idleTimer = null;
  function wake() {
    $('hud').classList.remove('idle');
    document.body.classList.remove('idle');
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      // stay awake while the pointer rests on a panel or something in it has focus
      if ($('hud').querySelector('.glass:hover, :focus-visible, details[open]')) return wake();
      $('hud').classList.add('idle');
      document.body.classList.add('idle');
    }, IDLE_MS);
  }
  for (const type of ['pointermove', 'pointerdown', 'keydown', 'wheel']) addEventListener(type, wake, { passive: true });
  wake();

  // ---------------------------------------------------------------- start

  // Offline support and "install as an app" (sw.js). Not on file://, where it can't register.
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }

  const lastUrl = store.get('last', null);
  if (lastUrl) currentUrl = lastUrl;
  relabel();
  loadApi();
  if (isGen(lastUrl)) openGen(lastUrl, true);
  else if (lastUrl) {
    $('url').value = lastUrl;
    // Cue (don't autoplay): browsers block sound until the visitor interacts.
    const link = parseLink(lastUrl);
    if (link) pending = { ...link, cueOnly: true };
  }
})();
