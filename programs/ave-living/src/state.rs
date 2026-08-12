//! Account state sketches for Ave Living Meme.

use crate::math::DecayTier;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct LivingMintConfig {
    pub mint: [u8; 32],
    pub creator: [u8; 32],
    pub community_authority: [u8; 32],
    pub trade_fee_bps: u16,
    pub conviction_of_fee_bps: u16,
    pub sniper_window_secs: i64,
    pub sniper_fee_bps: u16,
    pub takeover_inactivity_secs: i64,
    pub creator_last_active_ts: i64,
    pub community_takeover: bool,
    pub form_id: u8,
    pub holder_count: u64,
    pub launch_ts: i64,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct HolderPosition {
    pub owner: [u8; 32],
    pub mint: [u8; 32],
    pub balance_hint: u64,
    pub pending_conviction: u64,
    pub last_reset_ts: i64,
    pub first_buy_ts: i64,
    pub og_score: u64,
}

#[derive(Clone, Debug, PartialEq, Eq, Default)]
pub struct FeeVaults {
    pub creator: u64,
    pub community: u64,
    pub lp: u64,
    pub conviction_bank: u64,
    pub sniper_escrow: u64,
    pub diamond_hands_pool: u64,
}

#[derive(Clone, Debug, PartialEq, Eq, Default)]
pub struct EvolutionState {
    pub burned_milestones_mask: u32,
    pub form_id: u8,
    pub last_ath_mc: u64,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum DevMilestone {
    OrganicHolders10k = 0,
    Liquidity1m = 1,
    ConcentrationOk = 2,
    SustainedOps = 3,
    CommunityApproved = 4,
}

impl LivingMintConfig {
    pub fn active_decay(&self) -> DecayTier {
        crate::math::resolve_decay_tier(self.holder_count)
    }

    pub fn maybe_takeover(&mut self, now: i64) -> bool {
        if self.community_takeover {
            return true;
        }
        if now.saturating_sub(self.creator_last_active_ts) >= self.takeover_inactivity_secs {
            self.community_takeover = true;
            true
        } else {
            false
        }
    }
}
