/**
 * CLI demo of Conviction Economy game theory.
 * Usage: npm run simulate
 */
import {
  ConvictionEconomySim,
  allocateForfeiture,
  diamondHandsWeight,
} from "../packages/conviction-math/src/index.ts";

const sim = new ConvictionEconomySim(86_400, 1200); // 1 day after launch
sim.launchAt = 0;
sim.holders.set("og_shrimp", {
  id: "og_shrimp",
  balance: 12_000,
  pending: 0,
  lastResetAt: 0,
});

sim.buy("alice", 25_000, 2_500);
sim.buy("fresh_whale", 200_000, 40_000);
console.log("--- after buys ---");
console.log({
  alicePending: sim.holders.get("alice")?.pending,
  whalePending: sim.holders.get("fresh_whale")?.pending,
  creatorVault: sim.creatorVault,
});

sim.advance(3 * 86_400);
const sold = sim.sell("alice", 2_500, 20_000);
console.log("--- alice dumps day 3 ---", sold);
console.log("diamond pool", sim.diamondPool);

const weights = [
  { id: "fresh_whale", balance: 40_000, holdSeconds: 3 * 86_400 },
  { id: "og_shrimp", balance: 12_000, holdSeconds: 7_776_000 },
];
console.log(
  "weights",
  weights.map((h) => ({ id: h.id, w: diamondHandsWeight(h.balance, h.holdSeconds) })),
);
console.log("allocation", allocateForfeiture(sim.diamondPool, weights));

// Sniper path
const launch = new ConvictionEconomySim(0, 0);
launch.buy("bot", 50_000, 10_000);
console.log("--- sniper ---", {
  escrow: launch.sniperEscrow,
  creator: launch.creatorVault,
});
