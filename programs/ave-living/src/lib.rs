//! Ave Living Meme — on-chain program skeleton (Anchor-compatible layout).
//!
//! This crate compiles as a library with `no-entrypoint` for local math/state
//! verification without requiring Solana BPF tooling in CI.
//! Enable the `anchor` feature when building with Anchor/Solana toolchain.

#![allow(dead_code)]

pub mod math;
pub mod state;

pub use math::*;
pub use state::*;

/// Program instruction discriminators (stable ABI sketch).
#[repr(u8)]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum AveInstruction {
    InitializeLivingMint = 0,
    RecordBuy = 1,
    RecordSell = 2,
    ClaimConviction = 3,
    ClaimDiamondHands = 4,
    ReleaseSniperEscrow = 5,
    UpdateFeeSplitFromHolders = 6,
    TriggerCommunityTakeover = 7,
    UnlockDevMilestone = 8,
    ExecuteAthBurn = 9,
    EvolveMetadata = 10,
}
