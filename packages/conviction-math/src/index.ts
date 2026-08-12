/**
 * Ave Conviction Economy — pure math (no chain deps).
 * Used by the web simulator, unit tests, and as reference for on-chain parity.
 */

export type FeeSplit = {
  creatorBps: number;
  communityBps: number;
  lpBps: number;
  convictionBps: number;
};

export type DecayTier = {
  minHolders: number;
  creatorBps: number;
  communityBps: number;
  lpBps: number;
};

/** Default protocol split of the *trading fee* before creator decay is applied to creator/community/lp. */
export const DEFAULT_TRADE_FEE_BPS = 100; // 1%

/** Of each trade fee: how much is earmarked as the buyer's personal conviction pending. */
export const DEFAULT_CONVICTION_OF_FEE_BPS = 4000; // 40% of fee → pending refund

export const DEFAULT_DECAY_TABLE: DecayTier[] = [
  { minHolders: 0, creatorBps: 7000, communityBps: 2000, lpBps: 1000 },
  { minHolders: 10_000, creatorBps: 4000, communityBps: 4000, lpBps: 2000 },
  { minHolders: 100_000, creatorBps: 1000, communityBps: 6000, lpBps: 3000 },
  { minHolders: Number.MAX_SAFE_INTEGER, creatorBps: 0, communityBps: 6000, lpBps: 4000 },
];

/** Refund schedule: holdSeconds → percent of personal pending reclaimable (0–100). */
export const DEFAULT_REFUND_SCHEDULE: { minHoldSeconds: number; refundPercent: number }[] = [
  { minHoldSeconds: 86_400, refundPercent: 10 },
  { minHoldSeconds: 604_800, refundPercent: 30 },
  { minHoldSeconds: 2_592_000, refundPercent: 70 },
  { minHoldSeconds: 7_776_000, refundPercent: 100 },
];

export const CONVICTION_SCORE_TABLE: { minHoldSeconds: number; score: number }[] = [
  { minHoldSeconds: 0, score: 1 },
  { minHoldSeconds: 86_400, score: 5 },
  { minHoldSeconds: 604_800, score: 20 },
  { minHoldSeconds: 2_592_000, score: 50 },
  { minHoldSeconds: 7_776_000, score: 100 },
];

export function assertBps(n: number, label = "bps"): void {
  if (!Number.isFinite(n) || n < 0 || n > 10_000) {
    throw new Error(`${label} must be in [0, 10000]`);
  }
}

export function feeFromNotional(notional: number, feeBps: number): number {
  assertBps(feeBps, "feeBps");
  if (notional < 0) throw new Error("notional must be >= 0");
  return (notional * feeBps) / 10_000;
}

export function resolveDecayTier(holders: number, table: DecayTier[] = DEFAULT_DECAY_TABLE): DecayTier {
  const sorted = [...table].sort((a, b) => a.minHolders - b.minHolders);
  let current = sorted[0];
  for (const tier of sorted) {
    if (holders >= tier.minHolders) current = tier;
  }
  return current;
}

/**
 * Split a trading fee into vault buckets.
 * `convictionOfFeeBps` is taken first for the buyer's pending reward;
 * the remainder is split by the active creator-decay tier.
 */
export function splitTradeFee(
  feeAmount: number,
  holders: number,
  convictionOfFeeBps: number = DEFAULT_CONVICTION_OF_FEE_BPS,
  table: DecayTier[] = DEFAULT_DECAY_TABLE,
): { pendingConviction: number; creator: number; community: number; lp: number; tier: DecayTier } {
  assertBps(convictionOfFeeBps, "convictionOfFeeBps");
  if (feeAmount < 0) throw new Error("feeAmount must be >= 0");

  const pendingConviction = (feeAmount * convictionOfFeeBps) / 10_000;
  const remainder = feeAmount - pendingConviction;
  const tier = resolveDecayTier(holders, table);
  const creator = (remainder * tier.creatorBps) / 10_000;
  const community = (remainder * tier.communityBps) / 10_000;
  const lp = remainder - creator - community;

  return { pendingConviction, creator, community, lp, tier };
}

export function convictionScore(
  holdSeconds: number,
  table: { minHoldSeconds: number; score: number }[] = CONVICTION_SCORE_TABLE,
): number {
  if (holdSeconds < 0) throw new Error("holdSeconds must be >= 0");
  const sorted = [...table].sort((a, b) => a.minHoldSeconds - b.minHoldSeconds);
  let score = sorted[0]?.score ?? 1;
  for (const row of sorted) {
    if (holdSeconds >= row.minHoldSeconds) score = row.score;
  }
  return score;
}

export function refundPercentForHold(
  holdSeconds: number,
  schedule: { minHoldSeconds: number; refundPercent: number }[] = DEFAULT_REFUND_SCHEDULE,
): number {
  if (holdSeconds < 0) throw new Error("holdSeconds must be >= 0");
  const sorted = [...schedule].sort((a, b) => a.minHoldSeconds - b.minHoldSeconds);
  let pct = 0;
  for (const row of sorted) {
    if (holdSeconds >= row.minHoldSeconds) pct = row.refundPercent;
  }
  return pct;
}

export function claimableConviction(pending: number, holdSeconds: number): {
  claimable: number;
  leftover: number;
  refundPercent: number;
} {
  if (pending < 0) throw new Error("pending must be >= 0");
  const refundPercent = refundPercentForHold(holdSeconds);
  const claimable = (pending * refundPercent) / 100;
  return { claimable, leftover: pending - claimable, refundPercent };
}

/**
 * Weight used for diamond-hands redistribution.
 * balance × score — whales who just bought cannot dominate long holders.
 */
export function diamondHandsWeight(balance: number, holdSeconds: number): number {
  if (balance < 0) throw new Error("balance must be >= 0");
  return balance * convictionScore(holdSeconds);
}

export function allocateForfeiture(
  forfeitedAmount: number,
  holders: { id: string; balance: number; holdSeconds: number }[],
): { id: string; share: number; weight: number }[] {
  if (forfeitedAmount < 0) throw new Error("forfeitedAmount must be >= 0");
  const weighted = holders
    .map((h) => ({ id: h.id, weight: diamondHandsWeight(h.balance, h.holdSeconds) }))
    .filter((h) => h.weight > 0);

  const totalWeight = weighted.reduce((s, h) => s + h.weight, 0);
  if (totalWeight === 0) return weighted.map((h) => ({ ...h, share: 0 }));

  return weighted.map((h) => ({
    id: h.id,
    weight: h.weight,
    share: (forfeitedAmount * h.weight) / totalWeight,
  }));
}

/** Anti-sniper: elevated fee during launch window; proceeds reserved for humans. */
export function antiSniperFeeBps(secondsSinceLaunch: number, windowSeconds = 60, elevatedBps = 800, normalBps = 100): number {
  return secondsSinceLaunch < windowSeconds ? elevatedBps : normalBps;
}

export type HolderSim = {
  id: string;
  balance: number;
  pending: number;
  lastResetAt: number;
};

/**
 * Minimal in-memory economy for demos / property tests.
 */
export class ConvictionEconomySim {
  holders = new Map<string, HolderSim>();
  diamondPool = 0;
  creatorVault = 0;
  communityVault = 0;
  lpVault = 0;
  sniperEscrow = 0;
  holderCount: number;
  launchAt: number;
  now: number;

  constructor(now: number = 0, holderCount = 0) {
    this.now = now;
    this.holderCount = holderCount;
    this.launchAt = now;
  }

  private getOrCreate(id: string): HolderSim {
    let h = this.holders.get(id);
    if (!h) {
      h = { id, balance: 0, pending: 0, lastResetAt: this.now };
      this.holders.set(id, h);
      this.holderCount += 1;
    }
    return h;
  }

  buy(id: string, notional: number, tokensOut: number): void {
    const secondsSinceLaunch = this.now - this.launchAt;
    const feeBps = antiSniperFeeBps(secondsSinceLaunch);
    const fee = feeFromNotional(notional, feeBps);

    if (secondsSinceLaunch < 60) {
      // Entire elevated fee → sniper escrow (bots pay humans), no creator cut.
      this.sniperEscrow += fee;
      const h = this.getOrCreate(id);
      h.balance += tokensOut;
      return;
    }

    const split = splitTradeFee(fee, this.holderCount);
    const h = this.getOrCreate(id);
    h.balance += tokensOut;
    h.pending += split.pendingConviction;
    this.creatorVault += split.creator;
    this.communityVault += split.community;
    this.lpVault += split.lp;
  }

  sell(id: string, tokensIn: number, notional: number): { forfeited: number } {
    const h = this.holders.get(id);
    if (!h || h.balance < tokensIn) throw new Error("insufficient balance");

    const fee = feeFromNotional(notional, DEFAULT_TRADE_FEE_BPS);
    const split = splitTradeFee(fee, this.holderCount);
    // Seller's remaining personal pending is forfeited to diamond hands.
    const forfeited = h.pending;
    this.diamondPool += forfeited + split.pendingConviction;
    h.pending = 0;
    h.balance -= tokensIn;
    h.lastResetAt = this.now;
    this.creatorVault += split.creator;
    this.communityVault += split.community;
    this.lpVault += split.lp;
    return { forfeited };
  }

  claimConviction(id: string): number {
    const h = this.holders.get(id);
    if (!h) throw new Error("unknown holder");
    const holdSeconds = this.now - h.lastResetAt;
    const { claimable, leftover } = claimableConviction(h.pending, holdSeconds);
    h.pending = leftover;
    // Claimed amount leaves the pending system (paid from conviction vault conceptually).
    return claimable;
  }

  releaseSniperEscrowToDiamondHands(): number {
    const amount = this.sniperEscrow;
    this.diamondPool += amount;
    this.sniperEscrow = 0;
    return amount;
  }

  distributeDiamondHands(): { id: string; share: number }[] {
    const holders = [...this.holders.values()]
      .filter((h) => h.balance > 0)
      .map((h) => ({
        id: h.id,
        balance: h.balance,
        holdSeconds: this.now - h.lastResetAt,
      }));
    const alloc = allocateForfeiture(this.diamondPool, holders);
    this.diamondPool = 0;
    return alloc.map(({ id, share }) => ({ id, share }));
  }

  advance(seconds: number): void {
    this.now += seconds;
  }
}
