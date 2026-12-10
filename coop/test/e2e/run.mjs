#!/usr/bin/env node
// End-to-end success test (amendment 2026-11-29): a 3-player run completes with
// draft, boss and summary all shared — against a real workerd runtime.
//   node test/e2e/run.mjs                 spawns `wrangler dev` locally with short timings
//   node test/e2e/run.mjs --base <url>    runs against a deployed worker (live verify)
// Also proves: a tampered room link is refused; a dropped hunter is taken over by the
// 助戰 AI and handed back on rejoin with the seat key; every client sees the same summary.
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const baseArg = args.includes('--base') ? args[args.indexOf('--base') + 1] : null;
const PORT = 8799;
let BASE = baseArg || `http://127.0.0.1:${PORT}`;
const WS_BASE = () => BASE.replace(/^http/, 'ws');
const results = [];
const check = (name, cond, detail = '') => { results.push({ name, ok: !!cond }); console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`); if (!cond) process.exitCode = 1; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function startLocal() {
  const secret = randomBytes(24).toString('hex');
  const cwd = fileURLToPath(new URL('../..', import.meta.url));
  const p = spawn('npx', ['wrangler', 'dev', '--local', '--port', String(PORT), '--ip', '127.0.0.1',
    '--var', `ROOM_SECRET:${secret}`, '--var', 'WAVE_MS:45000', '--var', 'DRAFT_TURN_MS:3000', '--var', 'AI_TICK_MS:200'],
    { cwd, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
  let log = '';
  p.stdout.on('data', (d) => (log += d)); p.stderr.on('data', (d) => (log += d));
  for (let i = 0; i < 120; i++) {
    await sleep(500);
    try { const r = await fetch(`${BASE}/api/coop/health`); if (r.status) return p; } catch {}
  }
  p.kill(); throw new Error('wrangler dev did not start:\n' + log.slice(-3000));
}

function client(token, name, seatKey = null) {
  const url = `${WS_BASE()}/api/coop/ws?room=${encodeURIComponent(token)}&name=${encodeURIComponent(name)}${seatKey ? `&seat=${seatKey}` : ''}`;
  const ws = new WebSocket(url);
  const c = { ws, name, seat: -1, key: null, state: null, summary: null, errors: [], signals: [], opened: false, closed: false, lastFire: {} };
  ws.addEventListener('open', () => (c.opened = true));
  ws.addEventListener('close', () => (c.closed = true));
  ws.addEventListener('error', () => (c.closed = true));
  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.t === 'welcome') { c.seat = m.seat; c.key = m.key; c.state = m.state; }
    else if (m.t === 'state') { c.state = m.state; c.seat = m.you; if (m.state.summary) c.summary = m.state.summary; }
    else if (m.t === 'err') c.errors.push(m.code);
    else if (m.t === 'signal') c.signals.push(m);
  });
  return c;
}
const send = (c, m) => c.ws.readyState === WebSocket.OPEN && c.ws.send(JSON.stringify(m));
async function until(pred, ms, label) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (pred()) return true; await sleep(50); }
  throw new Error(`timeout: ${label}`);
}

/** A hunter's brain: fire every owned weapon on its canon cooldown, draft first affordable offer. */
function play(c, rules) {
  const cd = Object.fromEntries(rules.draftPool.map((w) => [w.id, w.cd * 1000]));
  const timer = setInterval(() => {
    const s = c.state;
    if (!s || c.ws.readyState !== WebSocket.OPEN) return;
    const me = s.seats[c.seat];
    if (s.phase === 'wave' && me) {
      const target = s.enemies[0];
      if (!target) return;
      for (const w of me.weapons) {
        const now = Date.now();
        if (now - (c.lastFire[w.id] || 0) < cd[w.id] + 30) continue;
        c.lastFire[w.id] = now;
        send(c, { t: 'hit', enemy: target.id, weapon: w.id });
      }
    }
    if (s.phase === 'draft' && s.draft?.picker === c.seat && !c.picked?.[`${s.wave}`]) {
      (c.picked ||= {})[`${s.wave}`] = true;
      const i = s.draft.offers[c.seat].findIndex((o) => o.cost <= s.pool);
      send(c, { t: 'pick', option: i >= 0 ? i : null });
    }
  }, 60);
  return () => clearInterval(timer);
}

async function main() {
  let proc = null;
  if (!baseArg) proc = await startLocal();
  try {
    const health = await (await fetch(`${BASE}/api/coop/health`)).json();
    check('health: rules audit clean, secret set', health.ok && health.audit.length === 0, `canon md5 ${health.canon?.md5}`);
    const rules = await (await fetch(`${BASE}/api/coop/rules`)).json();
    check('rules printed', rules.hpScale?.['3'] > 1 && rules.draftPool?.length === 10);

    const bad = await fetch(`${BASE}/api/coop/rooms`, { method: 'POST', body: JSON.stringify({ size: 4, stage: 'wave' }) });
    check('room request with size 4 refused', bad.status === 400);

    const room = await (await fetch(`${BASE}/api/coop/rooms`, { method: 'POST', body: JSON.stringify({ size: 3, stage: 'wave' }) })).json();
    check('room created with signed link', room.ok && room.token.includes('.') && room.link.includes('?room='));
    check('link opens the play page and names this room server', new URL(room.link).searchParams.get('room') === room.token && new URL(room.link).searchParams.get('coop') === new URL(BASE).origin);

    // --- tamper: flip size 3 → 5 inside the link, keep the old signature ---
    const [body, mac] = room.token.split('.');
    const cfg = JSON.parse(Buffer.from(body, 'base64url').toString());
    const forged = Buffer.from(JSON.stringify({ ...cfg, size: 5 })).toString('base64url') + '.' + mac;
    const tampered = client(forged, 'cheat');
    await until(() => tampered.closed || tampered.opened, 10000, 'tampered socket');
    check('tampered link (size 3→5) refused at join', !tampered.opened && tampered.closed);

    // --- three hunters join and ready up ---
    const cs = [client(room.token, '玉靈'), client(room.token, '獵手'), client(room.token, '守山人')];
    await until(() => cs.every((c) => c.key), 15000, 'welcome x3');
    check('3 seats taken, distinct seat keys', new Set(cs.map((c) => c.key)).size === 3);
    const fourth = client(room.token, 'late');
    await until(() => fourth.closed || fourth.opened, 10000, 'fourth');
    check('4th hunter refused (room full)', !fourth.opened);
    const stops = cs.map((c) => play(c, rules));
    cs.forEach((c) => send(c, { t: 'ready' }));
    await until(() => cs.every((c) => c.state?.phase === 'wave'), 10000, 'wave start');
    check('wave 1 starts for all three', true, `${cs[0].state.enemies.length} beasts`);

    send(cs[0], { t: 'signal', code: 'go' });
    send(cs[0], { t: 'signal', code: 'free text chat' });
    await until(() => cs[2].signals.length > 0, 5000, 'signal');
    check('preset signal broadcast, free text refused', cs[2].signals[0].code === 'go' && cs[2].signals.length === 1);

    // --- hunter 2 drops mid-run → 助戰 AI takes over; then rejoins with the seat key ---
    await until(() => cs[0].state?.wave >= 1 && cs[0].state?.phase === 'wave', 120000, 'wave 2');
    const k1 = cs[1].key, s1 = cs[1].seat;
    stops[1](); cs[1].ws.close();
    await until(() => cs[0].state?.seats[s1]?.ai === true, 10000, 'ai takeover');
    const aiDmg0 = cs[0].state.seats[s1].damage;
    await until(() => cs[0].state?.seats[s1]?.damage > aiDmg0 || cs[0].state?.phase !== 'wave', 10000, 'ai fires');
    check('dropped hunter → 助戰 AI takes over and keeps fighting', cs[0].state.seats[s1].ai === true && cs[0].state.seats[s1].damage > aiDmg0, `seat ${s1} dmg ${aiDmg0}→${cs[0].state.seats[s1].damage}`);
    cs[1] = client(room.token, '獵手', k1);
    await until(() => cs[1].key === k1, 10000, 'rejoin');
    await until(() => cs[0].state?.seats[s1]?.ai === false, 10000, 'handback');
    check('rejoin with seat key hands the hunter back', cs[0].state.seats[s1].connected && !cs[0].state.seats[s1].ai && cs[1].seat === s1);
    stops[1] = play(cs[1], rules);

    // --- run to the end ---
    await until(() => cs.every((c) => c.summary), 300000, 'summary');
    stops.forEach((s) => s());
    const sums = cs.map((c) => JSON.stringify(c.summary));
    check('summary identical on all three clients', sums.every((x) => x === sums[0]));
    const sum = cs[0].summary;
    check('run cleared: waves + boss', sum.result === 'clear' && sum.wavesCleared === sum.wavesTotal, `${sum.result} ${sum.wavesCleared}/${sum.wavesTotal}, pool ${sum.pool}`);
    check('boss pays every hunter fragments (per-player drops)', sum.seats.every((x) => x.fragments >= rules.fragmentBoss));
    check('draft bought builds from the shared pool', sum.seats.some((x) => x.weapons.length > 1 || x.weapons[0].tier > 1),
      sum.seats.map((x) => `${x.name}:${x.weapons.map((w) => w.id + w.tier).join('+')} k${x.kills} d${x.damage} f${x.fragments}`).join(' | '));
    check('no cooldown cheating needed: server rejected nothing but jitter', cs.every((c) => c.errors.filter((e) => e !== 'cooldown' && e !== 'no_target' && e !== 'wrong_phase' && e !== 'bad_signal').length === 0),
      cs.map((c) => c.errors.join(',')).join(' / '));
    cs.forEach((c) => c.ws.close());
  } finally {
    if (proc) proc.kill();
  }
  const fails = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - fails}/${results.length} checks passed`);
  if (fails) process.exitCode = 1;
}

main().catch((e) => { console.error(e); process.exitCode = 1; process.exit(1); });
