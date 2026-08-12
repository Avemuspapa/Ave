# Architecture

## Repo layout

```
apps/web/                 Landing + conviction simulator (Vite)
packages/conviction-math/ Shared pure math (TS) — source of truth for UX demos
programs/ave-living/      On-chain program skeleton + Rust math parity tests
docs/PROTOCOL.md          Living Meme + Conviction Economy design
scripts/simulate.ts       CLI game-theory demo
```

## Fee path (MVP)

```
User buy/sell
  → Ave-aware pool / router instruction
    → trading fee collected
      → conviction pending (buyer PDA)
      → creator / community / LP vaults (decay table)
  → HolderPosition updated (reset on sell)
```

Transfer Hooks are **not** the fee engine. Compatibility with wallets/DEX routers comes first.

## Math parity

Keep these synchronized:

- `packages/conviction-math/src/index.ts`
- `programs/ave-living/src/math.rs`

CI / local: `npm test` runs Node tests + `cargo test`.

## Roadmap slices

1. **Now:** protocol spec, math, landing, program state/instruction sketch
2. **Next:** Anchor IDL + localnet buy/sell CPI against a mock pool
3. **Later:** metadata evolution, ATH burns, meme mining indexers, Sybil-resistant spread trees
