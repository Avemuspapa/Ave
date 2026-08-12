# Ave

**Living Meme + Conviction Economy** on Solana.

> Sell early. Fund the diamond hands. Hold and your fee comes back. The meme evolves. The community owns it.

Ave is a token lifecycle protocol — not a one-off animal coin. Core MVP mechanics:

- **Conviction Refund** — your trading fee pending unlocks with hold time
- **Paper Hands → Diamond Hands** — forfeitures weighted by `balance × hold score`
- **Creator Fee Decay** — creator rent shrinks as the community grows
- **Bots Pay Humans** — launch anti-sniper fees redistribute to retail, not the creator
- **Community Takeover** — built into the contract from block zero

See [docs/PROTOCOL.md](docs/PROTOCOL.md) for the full design and honest novelty scoping vs Bags / Jupiter Studio / Meteora / MemeCore.

## Quickstart

```bash
npm install
npm test
npm run simulate
npm run dev          # landing + interactive simulator
npm run build
```

Rust math/state tests (no Solana BPF toolchain required):

```bash
cargo test --manifest-path programs/ave-living/Cargo.toml
```

## Workspace

| Path | Role |
|------|------|
| `apps/web` | Brand site + simulator |
| `packages/conviction-math` | Pure TS economics |
| `programs/ave-living` | On-chain skeleton |
| `docs/` | Protocol + architecture |

## Principle

Prefer AMM/router fee routing and PDAs over aggressive Token-2022 Transfer Hooks that break venue support. Solana extensions are available for later evolution (dynamic metadata, non-transferable OG badges) — not as the day-one tax hammer.
