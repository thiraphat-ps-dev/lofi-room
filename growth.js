// The room grows with use. Every focus round that runs to its end is written down here, in this
// browser only (localStorage, nothing leaves the machine), and the rainy room reads it back: the
// plant on the window sill grows, things to decorate the room turn up, the cat gets used to you.
// The journal in the top bar shows the week.
//
// Whenever something changes, a 'lofi:growth' event goes out with { stats, round, grew, unlocked }.

const KEY = 'lofi-room:growth';

/** Rounds it takes to reach each stage of the plant: a bare pot, a sprout, ... , in flower. */
export const PLANT = [0, 1, 3, 6, 10, 16, 24];
/** Things that turn up in the room, and the round they arrive on. */
export const DECOR = [
  { id: 'cranes', at: 2 },
  { id: 'lamp', at: 5 },
  { id: 'fish', at: 9 },
  { id: 'photos', at: 14 },
  { id: 'yarn', at: 20 },
  { id: 'neko', at: 30 },
];
/** Points to each level of friendship with the cat: a round is worth three, a stroke one (three a day count). */
export const BOND = [0, 5, 20, 60];
const PETS_A_DAY = 3;

const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

function load() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    if (v && typeof v === 'object' && v.days && typeof v.days === 'object') {
      return { days: v.days, total: Number(v.total) || 0, pets: Number(v.pets) || 0, petDay: Array.isArray(v.petDay) ? v.petDay : ['', 0], best: Number(v.best) || 0 };
    }
  } catch {
    /* storage blocked or the entry is damaged: start afresh, in memory */
  }
  return { days: {}, total: 0, pets: 0, petDay: ['', 0], best: 0 };
}
let data = load();

function save() {
  // a year of days is plenty for a streak; the total is kept apart, so nothing is lost by trimming
  const keys = Object.keys(data.days).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - 400))) delete data.days[k];
  try {
    localStorage.setItem(KEY, JSON.stringify({ v: 1, ...data }));
  } catch {
    /* not remembered past this visit */
  }
}

const level = (table, n) => table.reduce((lv, need, i) => (n >= need ? i : lv), 0);

function streakAt(now) {
  // today counts once it has a round; until then yesterday's run is still alive
  let d = data.days[dayKey(now)] ? now : addDays(now, -1);
  let n = 0;
  while (data.days[dayKey(d)]) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

/** Everything the room and the journal need, worked out from what is stored. */
export function stats(now = new Date()) {
  const total = data.total;
  const plant = level(PLANT, total);
  const next = DECOR.find((d) => total < d.at);
  const bondPts = total * 3 + data.pets;
  const bond = level(BOND, bondPts);
  const streak = streakAt(now);
  return {
    total,
    minutes: total * 25,
    today: data.days[dayKey(now)] || 0,
    streak,
    best: Math.max(data.best, streak),
    // the last seven days, oldest first, today last
    week: Array.from({ length: 7 }, (_, i) => {
      const d = addDays(now, i - 6);
      return { key: dayKey(d), dow: d.getDay(), n: data.days[dayKey(d)] || 0 };
    }),
    plant,
    plantMax: PLANT.length - 1,
    plantLeft: plant < PLANT.length - 1 ? PLANT[plant + 1] - total : 0,
    decor: DECOR.filter((d) => total >= d.at).map((d) => d.id),
    next: next ? { id: next.id, left: next.at - total } : null,
    pets: data.pets,
    bond,
    bondMax: BOND.length - 1,
    bondLeft: bond < BOND.length - 1 ? BOND[bond + 1] - bondPts : 0,
  };
}

function tell(before, extra) {
  const after = stats();
  dispatchEvent(
    new CustomEvent('lofi:growth', {
      detail: { stats: after, grew: after.plant > before.plant, unlocked: after.decor.filter((id) => !before.decor.includes(id)), closer: after.bond > before.bond, ...extra },
    }),
  );
  return after;
}

/** A focus round ran to its end at `when` (a timestamp). */
export function addRound(when = Date.now()) {
  const before = stats();
  const k = dayKey(new Date(when));
  data.days[k] = (data.days[k] || 0) + 1;
  data.total++;
  data.best = Math.max(data.best, streakAt(new Date(when)));
  save();
  return tell(before, { round: true });
}

/** The cat was stroked. Only the first few each day bring it closer. */
export function addPet() {
  const today = dayKey(new Date());
  if (data.petDay[0] !== today) data.petDay = [today, 0];
  if (data.petDay[1] >= PETS_A_DAY) return stats();
  const before = stats();
  data.petDay[1]++;
  data.pets++;
  save();
  return tell(before, { round: false });
}

/** Forget everything and start again from a bare pot. */
export function reset() {
  const before = stats();
  data = { days: {}, total: 0, pets: 0, petDay: ['', 0], best: 0 };
  save();
  return tell(before, { round: false, cleared: true });
}

// for poking at it from the console: LofiGrowth.addRound(), LofiGrowth.stats(), LofiGrowth.reset()
window.LofiGrowth = { stats, addRound, addPet, reset };
