import {
  ConvictionEconomySim,
} from "@ave/conviction-math";

const canvas = document.getElementById("living-form");
const ctx = canvas.getContext("2d");

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = canvas.clientWidth * dpr;
  canvas.height = canvas.clientHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

resize();
window.addEventListener("resize", resize);

let formPhase = 0;
let scar = 0;

function drawLivingForm(t) {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  ctx.clearRect(0, 0, w, h);

  const cx = w * 0.62;
  const cy = h * 0.46;
  const base = Math.min(w, h) * 0.28;

  // Atmospheric bloom
  const g = ctx.createRadialGradient(cx, cy, base * 0.1, cx, cy, base * 2.2);
  g.addColorStop(0, "rgba(182, 242, 109, 0.22)");
  g.addColorStop(0.45, "rgba(29, 58, 47, 0.35)");
  g.addColorStop(1, "rgba(10, 16, 14, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(cx, cy);

  const lobes = 5 + Math.floor(formPhase);
  for (let i = 0; i < lobes; i++) {
    const ang = (i / lobes) * Math.PI * 2 + t * 0.0003;
    const pulse = 1 + 0.08 * Math.sin(t * 0.0018 + i);
    const r = base * pulse * (0.75 + 0.2 * Math.sin(formPhase + i));

    ctx.beginPath();
    for (let a = 0; a <= Math.PI * 2; a += 0.08) {
      const wobble =
        0.72 +
        0.18 * Math.sin(a * (3 + i * 0.3) + t * 0.001) +
        0.08 * Math.sin(a * 7 - t * 0.002);
      const x = Math.cos(a + ang) * r * wobble;
      const y = Math.sin(a + ang) * r * wobble * 1.05;
      if (a === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = `rgba(182, 242, 109, ${0.18 + i * 0.05})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = `rgba(182, 242, 109, ${0.03 + i * 0.01})`;
    ctx.fill();
  }

  // Scar / recovery mark
  if (scar > 0.01) {
    ctx.rotate(-0.4);
    ctx.beginPath();
    ctx.moveTo(-base * 0.55, -base * 0.1);
    ctx.bezierCurveTo(-base * 0.1, base * 0.35 * scar, base * 0.2, -base * 0.25 * scar, base * 0.6, base * 0.05);
    ctx.strokeStyle = `rgba(224, 122, 58, ${0.55 * scar})`;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // Core
  ctx.beginPath();
  ctx.arc(0, 0, base * 0.12 * (1 + 0.1 * Math.sin(t * 0.002)), 0, Math.PI * 2);
  ctx.fillStyle = "rgba(232, 239, 228, 0.85)";
  ctx.fill();

  ctx.restore();
}

let last = performance.now();
function loop(now) {
  const dt = now - last;
  last = now;
  formPhase += dt * 0.00015;
  scar = 0.35 + 0.35 * Math.sin(now * 0.0004);
  drawLivingForm(now);
  requestAnimationFrame(loop);
}

if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  requestAnimationFrame(loop);
} else {
  drawLivingForm(0);
}

// --- Simulator ---
const out = document.getElementById("sim-out");
let sim;
let day = 0;

function freshSim(at = 86_400) {
  sim = new ConvictionEconomySim(at, 800);
  sim.launchAt = 0;
  // Seed an OG holder so diamond-hands distribution is visible.
  sim.holders.set("og", {
    id: "og",
    balance: 50_000,
    pending: 0,
    lastResetAt: 0,
  });
  day = Math.floor(at / 86_400);
  render();
}

function render(note = "") {
  const alice = sim.holders.get("alice");
  const bot = sim.holders.get("bot");
  const og = sim.holders.get("og");
  const lines = [
    note,
    `t = day ${day} (unix-sim ${sim.now}s)`,
    `holders tracked: ${sim.holderCount}`,
    `creator vault: ${sim.creatorVault.toFixed(2)}`,
    `community vault: ${sim.communityVault.toFixed(2)}`,
    `lp vault: ${sim.lpVault.toFixed(2)}`,
    `sniper escrow: ${sim.sniperEscrow.toFixed(2)}`,
    `diamond hands pool: ${sim.diamondPool.toFixed(2)}`,
    "",
    alice
      ? `alice: bal=${alice.balance.toFixed(0)} pending=${alice.pending.toFixed(2)} hold=${sim.now - alice.lastResetAt}s`
      : "alice: —",
    bot ? `bot: bal=${bot.balance.toFixed(0)}` : "bot: —",
    og
      ? `og: bal=${og.balance.toFixed(0)} hold=${sim.now - og.lastResetAt}s (score-weighted survivor)`
      : "og: —",
  ].filter(Boolean);
  out.textContent = lines.join("\n");
}

document.getElementById("btn-buy-alice").addEventListener("click", () => {
  sim.buy("alice", 10_000, 1_000);
  render("Alice bought after launch window.");
});

document.getElementById("btn-buy-bot").addEventListener("click", () => {
  // Simulate a launch-window snipe using anti-sniper math without rewinding global time.
  const savedNow = sim.now;
  const savedLaunch = sim.launchAt;
  sim.launchAt = sim.now; // force secondsSinceLaunch = 0 for this buy
  sim.buy("bot", 10_000, 5_000);
  sim.launchAt = savedLaunch;
  sim.now = savedNow;
  render("Bot sniped in the launch window — fee → sniper escrow (not creator).");
});

document.getElementById("btn-advance").addEventListener("click", () => {
  sim.advance(7 * 86_400);
  day += 7;
  render("Advanced 7 days. Conviction unlock schedule moves.");
});

document.getElementById("btn-sell-alice").addEventListener("click", () => {
  const alice = sim.holders.get("alice");
  if (!alice || alice.balance <= 0) {
    render("Alice has nothing to sell. Buy first.");
    return;
  }
  const { forfeited } = sim.sell("alice", alice.balance, 8_000);
  render(`Alice sold early. Forfeited ${forfeited.toFixed(2)} into diamond hands pool.`);
});

document.getElementById("btn-distribute").addEventListener("click", () => {
  if (sim.sniperEscrow > 0) sim.releaseSniperEscrowToDiamondHands();
  const alloc = sim.distributeDiamondHands();
  const summary = alloc
    .sort((a, b) => b.share - a.share)
    .slice(0, 5)
    .map((a) => `  ${a.id}: ${a.share.toFixed(2)}`)
    .join("\n");
  render(`Diamond hands paid:\n${summary || "  (empty pool)"}`);
});

document.getElementById("btn-reset").addEventListener("click", () => {
  freshSim();
  render("Reset.");
});

freshSim();
