import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  allocateForfeiture,
  antiSniperFeeBps,
  claimableConviction,
  convictionScore,
  ConvictionEconomySim,
  diamondHandsWeight,
  resolveDecayTier,
  splitTradeFee,
} from "./index.ts";

describe("creator fee decay", () => {
  it("starts creator-heavy and decays with holders", () => {
    assert.equal(resolveDecayTier(0).creatorBps, 7000);
    assert.equal(resolveDecayTier(10_000).creatorBps, 4000);
    assert.equal(resolveDecayTier(100_000).creatorBps, 1000);
  });
});

describe("conviction refund", () => {
  it("unlocks along the hold schedule", () => {
    assert.equal(claimableConviction(100, 0).refundPercent, 0);
    assert.equal(claimableConviction(100, 86_400).refundPercent, 10);
    assert.equal(claimableConviction(100, 604_800).refundPercent, 30);
    assert.equal(claimableConviction(100, 2_592_000).refundPercent, 70);
    assert.equal(claimableConviction(100, 7_776_000).claimable, 100);
  });
});

describe("paper hands pay diamond hands", () => {
  it("weights by balance × time, not balance alone", () => {
    const whaleNew = diamondHandsWeight(1_000_000, 60); // 1h → score 1
    const shrimpOg = diamondHandsWeight(12_000, 7_776_000); // 90d → score 100
    assert.ok(shrimpOg > whaleNew, "OG shrimp should outrank fresh whale on weight");
    assert.equal(convictionScore(60), 1);
    assert.equal(convictionScore(7_776_000), 100);
  });

  it("allocates forfeiture away from fresh whales relatively", () => {
    const alloc = allocateForfeiture(1000, [
      { id: "whale", balance: 1_000_000, holdSeconds: 60 },
      { id: "og", balance: 50_000, holdSeconds: 7_776_000 },
    ]);
    const whale = alloc.find((a) => a.id === "whale")!;
    const og = alloc.find((a) => a.id === "og")!;
    // Without score: whale would take ~95%. With score×100 on OG, OG gets meaningful share.
    assert.ok(og.share > 100, `OG share too small: ${og.share}`);
    assert.ok(whale.share < 900, `whale share too large: ${whale.share}`);
    assert.ok(Math.abs(whale.share + og.share - 1000) < 1e-9);
  });
});

describe("fee split", () => {
  it("earmarks conviction pending before decay split", () => {
    const s = splitTradeFee(100, 0);
    assert.equal(s.pendingConviction, 40);
    assert.ok(Math.abs(s.creator + s.community + s.lp + s.pendingConviction - 100) < 1e-9);
  });
});

describe("anti-sniper", () => {
  it("elevates fee in the launch window", () => {
    assert.equal(antiSniperFeeBps(0), 800);
    assert.equal(antiSniperFeeBps(59), 800);
    assert.equal(antiSniperFeeBps(60), 100);
  });
});

describe("ConvictionEconomySim", () => {
  it("forfeits pending on early sell into diamond pool", () => {
    const sim = new ConvictionEconomySim(0, 500);
    sim.advance(120); // past sniper window
    sim.buy("alice", 10_000, 1000);
    const pendingBefore = sim.holders.get("alice")!.pending;
    assert.ok(pendingBefore > 0);
    sim.advance(3_600);
    const { forfeited } = sim.sell("alice", 1000, 9_000);
    assert.equal(forfeited, pendingBefore);
    assert.ok(sim.diamondPool >= pendingBefore);
  });

  it("routes launch buys into sniper escrow", () => {
    const sim = new ConvictionEconomySim(0, 0);
    sim.buy("bot", 10_000, 5000);
    assert.ok(sim.sniperEscrow > 0);
    assert.equal(sim.creatorVault, 0);
    sim.releaseSniperEscrowToDiamondHands();
    assert.equal(sim.sniperEscrow, 0);
    assert.ok(sim.diamondPool > 0);
  });
});
