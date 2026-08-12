# Ave Protocol — Living Meme + Conviction Economy

> One-liner: **Hold builds your refund. Sell early and diamond hands inherit what you forfeit. The meme evolves. The community owns it.**

Ave is not another cute animal coin with a Telegram. It is a token lifecycle system where holding, creating, spreading, and evolving are first-class economic actions.

This document is the protocol design for the Ave Living Meme. Claims of novelty are scoped honestly: we did not find this exact combination as a standard launchpad token model in Bags, Jupiter Studio, Meteora, Pump.fun-class pads, or MemeCore’s Proof of Meme — as of the research cut used for this repo.

---

## Design principles

1. **Own fee, not other people’s tax.** Conviction Refund returns *your* trading fee over time. It is not reflections.
2. **Time × size, not size alone.** Early whales who dump do not outrank long holders who stayed.
3. **Creator rents decay.** Success should transfer economic ownership to the community.
4. **Status is non-transferable.** OG / Conviction prestige cannot be sold to a whale.
5. **Compatibility first.** Prefer AMM/router fee routing + PDAs over aggressive Transfer Hooks that break wallets and DEX routing.
6. **Regulatory caution.** Prefer game / status / community mechanics over “creator works → holders entitled to future profits.”

---

## System loops

```
HOLD → CREATE → SPREAD → EVOLVE → COMMUNITY OWNS IT
```

| Loop | Mechanic | What users feel |
|------|----------|-----------------|
| HOLD | Conviction Refund + Diamond Hands inheritance | Selling resets *your* reward clock |
| CREATE | Meme Mining (phase 2) | Best memes earn attributable fee share |
| SPREAD | Proof of Spread (phase 2) | Trees of adoption, Sybil-hardened |
| EVOLVE | Living Supply + Dynamic Metadata | ATH burns + visual form changes |
| OWN | Creator Fee Decay + Community Takeover | CTO is built into block 0 |

---

## Phase 1 (MVP) — Conviction Economy

### 1. Conviction Refund

On buy (via Ave-aware router / pool):

- Protocol takes trading fee `F` (bps configurable per mint).
- Split:
  - `creator_share` → creator vault (subject to Creator Fee Decay)
  - `community_share` → community vault
  - `lp_share` → LP / liquidity reserve
  - `conviction_share` → buyer’s **Pending Reward** PDA

Pending Reward unlock schedule (default, configurable at mint):

| Hold duration | Refund of personal conviction fee |
|---------------|-----------------------------------|
| 1 day | 10% |
| 7 days | 30% |
| 30 days | 70% |
| 90 days | 100% + optional bonus bps |

Rules:

- Claiming is explicit (`claim_conviction`).
- Selling or transferring out *before* claim **forfeits** unclaimed Pending Reward.
- Forfeited rewards enter the **Diamond Hands Pool** and are claimable by holders weighted by `balance × hold_score`.

This is intentionally different from reflections:

- Reflections: hold → receive tax from *traders*.
- Conviction: *your* decision not to sell grows *your* position’s reclaimable value; early exits subsidize survivors.

### 2. Paper Hands → Diamond Hands

Each wallet has a `ConvictionScore` derived from continuous hold time since last sell/reset:

| Hold window | Score weight |
|-------------|--------------|
| 0–24h | 1 |
| 1–7d | 5 |
| 7–30d | 20 |
| 30–90d | 50 |
| 90d+ | 100 |

When a wallet sells early, a slice of the sell (or of forfeited Pending Reward) is redistributed **only** by:

```
weight(wallet) = token_balance × conviction_score(wallet)
```

A whale who bought an hour ago cannot vacuum rewards from launch holders.

### 3. Creator Fee Decay

Creator fee share is a function of community milestones, not calendar forever-rent.

Default decay table (overrideable):

| Condition | Creator | Community | LP |
|-----------|---------|-----------|-----|
| Launch | 70% | 20% | 10% |
| ≥ 10k holders | 40% | 40% | 20% |
| ≥ 100k holders | 10% | 60% | 30% |
| Time or vote sunset | 0% | 60% | 40% |

Narrative: *The bigger the community becomes, the less the creator owns the economy.*

Contrast: Bags permanent royalties / Jupiter Studio lifetime creator cut. Ave decays by design.

### 4. Anti-Sniper → Bots Pay Humans

Launch window (e.g. first 15–60s, and optionally first N blocks):

- Elevated anti-sniper fee on buys.
- Proceeds **do not** go to the creator.
- After a short escrow delay (e.g. 5 minutes), redistribute to non-sniper buyers / diamond-hands pool.

Headline: **Bots pay humans.**

(Note: Jupiter already uses elevated early fees; Ave’s differentiation is the *destination* — retail/community redistribution.)

### 5. Community Takeover Mode

CTO is not an emergency narrative. It is in the contract from block 0.

Triggers (any):

- Creator inactivity window (e.g. 30 days without governance / milestone action)
- Missed declared milestones
- Community abandonment vote
- Explicit creator resignation

Effects:

- Creator fee share → 0 (routed to community)
- Metadata / upgrade authorities → community multisig or DAO PDA
- Treasury control → community

### 6. Milestone Vesting (dev allocation)

Dev tokens unlock on **proof of delivery**, not pure time:

Examples:

- 10k organic holders → 1%
- $1M liquidity → 1%
- Holder concentration below threshold → 1%
- Sustained operation window → 1%
- Community-approved milestone → 1%

---

## Phase 2 — Living Token & Growth

### Living Supply

First-time ATH milestones permanently burn a configured % from treasury/reserve:

- $1M MC → burn
- $10M → burn
- $100M → burn
- $1B → burn

Supply becomes an on-chain diary of how far the meme went. Burns never reverse.

### The Token Remembers (Dynamic Metadata)

Using Token-2022 dynamic metadata (where supported):

| Event | Visual / lore form |
|-------|--------------------|
| 1k holders | Form I |
| 10k holders | Form II |
| First $10M MC | Form III |
| Major crash | Scar |
| Recovery | Form IV |

The token is not a mascot sticker. The token is a character.

### Proof of Early (non-transferable)

Wallet receives a permanent OG score / non-transferable badge (Token-2022 non-transferable or soulbound PDA).

OG score unlocks privileges (fee weight, early access, voting weight, claims, proposal rights) — **not** free tokens for being early.

### Meme Mining & Proof of Spread

Pay for attributable economic effect (new holders, volume, longevity), not posts. Referral trees pay from real protocol fees with strong Sybil defenses. Phase 2; requires off-chain indexing + on-chain claim verification.

---

## Technical architecture (compatibility-first)

### Why not Transfer Hook for everything?

Solana Token-2022 Transfer Hooks are powerful but:

- Source/dest token accounts are effectively read-only in the hook → you cannot naively implement same-token fee-on-transfer inside the hook.
- Extra account metas hurt DEX/wallet compatibility.
- Solana docs warn that dApps must explicitly support extensions.

### Ave approach

1. **Standard or lightly extended Token-2022 mint** for maximum venue support.
2. **Ave program PDAs** track holders, conviction, pending rewards, fee vaults.
3. **Fee collection at buy/sell** via Ave launch pool / partner router instruction (preferred), not silent tax on every arbitrary transfer.
4. Optional later: Transfer Hook for *permission / telemetry* (e.g. reset conviction on unauthorized exit path), never as the only fee engine.

### Core accounts

| Account | Purpose |
|---------|---------|
| `LivingMintConfig` | Fee bps, decay table, schedules, authorities |
| `HolderPosition` | Balance snapshot hooks, last reset ts, score, pending |
| `FeeVaults` | Creator / community / LP / conviction / sniper escrow |
| `DiamondHandsPool` | Forfeited rewards awaiting weighted claim |
| `EvolutionState` | Milestone flags, form id, burns executed |
| `CommunityAuthority` | Takeover-ready multisig/DAO |

### Instructions (MVP)

- `initialize_living_mint`
- `buy` / `sell` (or `record_trade` CPI from pool)
- `claim_conviction`
- `claim_diamond_hands`
- `update_fee_split` (authority or auto-milestone)
- `trigger_community_takeover`
- `unlock_dev_milestone`
- `evolve_metadata` / `execute_ath_burn` (phase 1.5+)

---

## Security & abuse notes

- Sybil: score weights, minimum hold, organic holder oracles, bot-fee windows.
- Flash-hold farming: refund schedule + sell reset + diamond-hands forfeiture.
- Router bypass: venues that ignore Ave instructions won’t mint conviction credit (and may be blocked at pool level).
- Authority risk: dual control + automatic takeover paths.
- Audit surface: reward math, time handling, vault accounting, milestone oracles.

---

## Regulatory posture (US context, design guidance)

Design toward community game / status / memetic coordination. Avoid framing that implies holders are entitled to profits from managerial efforts of others. Prefer:

- Status, access, visual evolution, fee *rebates of one’s own fee*
- Transparent community treasury control after takeover

Not legal advice — engineering constraint derived from caution around securities framing.

---

## Success metric

If people can explain Ave in one sentence, the narrative works:

> **Sell early and you fund the diamond hands. Hold and your fee comes back. The meme grows up without the creator owning it forever.**
