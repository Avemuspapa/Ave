# Ave — Living Meme + Conviction Economy

## Summary

Greenfield foundation for **Ave**: protocol design, shared Conviction Economy math (TS + Rust parity), on-chain program skeleton, and a brand landing page with an interactive simulator.

## What shipped

- `docs/PROTOCOL.md` — Living Meme system (Conviction Refund, Diamond Hands weighting, Creator Fee Decay, Bots Pay Humans, Community Takeover, Living Supply / metadata roadmap) with honest scoping vs Bags / Jupiter / Meteora / MemeCore
- `packages/conviction-math` — pure economics library + tests
- `programs/ave-living` — Rust math/state + instruction sketch (compiles without BPF toolchain)
- `apps/web` — Ave landing + conviction loop simulator
- Compatibility-first architecture: fee routing via pool/router + PDAs, not Transfer-Hook tax as the fee engine

## How to try

```bash
npm install
npm test
npm run simulate
npm run dev
```
