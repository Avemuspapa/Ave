//! Pure math mirrored with `@ave/conviction-math` (keep in sync).

pub const BPS_DENOM: u64 = 10_000;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct DecayTier {
    pub min_holders: u64,
    pub creator_bps: u16,
    pub community_bps: u16,
    pub lp_bps: u16,
}

pub const DEFAULT_DECAY: [DecayTier; 4] = [
    DecayTier {
        min_holders: 0,
        creator_bps: 7000,
        community_bps: 2000,
        lp_bps: 1000,
    },
    DecayTier {
        min_holders: 10_000,
        creator_bps: 4000,
        community_bps: 4000,
        lp_bps: 2000,
    },
    DecayTier {
        min_holders: 100_000,
        creator_bps: 1000,
        community_bps: 6000,
        lp_bps: 3000,
    },
    DecayTier {
        min_holders: u64::MAX,
        creator_bps: 0,
        community_bps: 6000,
        lp_bps: 4000,
    },
];

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct FeeSplitResult {
    pub pending_conviction: u64,
    pub creator: u64,
    pub community: u64,
    pub lp: u64,
}

pub fn resolve_decay_tier(holders: u64) -> DecayTier {
    let mut current = DEFAULT_DECAY[0];
    for tier in DEFAULT_DECAY {
        if holders >= tier.min_holders {
            current = tier;
        }
    }
    current
}

pub fn fee_from_notional(notional: u64, fee_bps: u16) -> u64 {
    (notional as u128 * fee_bps as u128 / BPS_DENOM as u128) as u64
}

pub fn split_trade_fee(fee_amount: u64, holders: u64, conviction_of_fee_bps: u16) -> FeeSplitResult {
    let pending =
        (fee_amount as u128 * conviction_of_fee_bps as u128 / BPS_DENOM as u128) as u64;
    let remainder = fee_amount.saturating_sub(pending);
    let tier = resolve_decay_tier(holders);
    let creator = (remainder as u128 * tier.creator_bps as u128 / BPS_DENOM as u128) as u64;
    let community =
        (remainder as u128 * tier.community_bps as u128 / BPS_DENOM as u128) as u64;
    let lp = remainder.saturating_sub(creator).saturating_sub(community);
    FeeSplitResult {
        pending_conviction: pending,
        creator,
        community,
        lp,
    }
}

pub fn conviction_score(hold_seconds: i64) -> u64 {
    if hold_seconds >= 7_776_000 {
        100
    } else if hold_seconds >= 2_592_000 {
        50
    } else if hold_seconds >= 604_800 {
        20
    } else if hold_seconds >= 86_400 {
        5
    } else {
        1
    }
}

pub fn refund_percent(hold_seconds: i64) -> u64 {
    if hold_seconds >= 7_776_000 {
        100
    } else if hold_seconds >= 2_592_000 {
        70
    } else if hold_seconds >= 604_800 {
        30
    } else if hold_seconds >= 86_400 {
        10
    } else {
        0
    }
}

pub fn claimable_conviction(pending: u64, hold_seconds: i64) -> u64 {
    pending.saturating_mul(refund_percent(hold_seconds)) / 100
}

pub fn diamond_hands_weight(balance: u64, hold_seconds: i64) -> u128 {
    balance as u128 * conviction_score(hold_seconds) as u128
}

pub fn anti_sniper_fee_bps(seconds_since_launch: i64) -> u16 {
    if seconds_since_launch < 60 {
        800
    } else {
        100
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn decay_moves_value_to_community() {
        assert_eq!(resolve_decay_tier(0).creator_bps, 7000);
        assert_eq!(resolve_decay_tier(10_000).creator_bps, 4000);
        assert_eq!(resolve_decay_tier(100_000).creator_bps, 1000);
    }

    #[test]
    fn refund_schedule() {
        assert_eq!(refund_percent(0), 0);
        assert_eq!(refund_percent(86_400), 10);
        assert_eq!(claimable_conviction(100, 7_776_000), 100);
    }

    #[test]
    fn og_weight_beats_fresh_density() {
        let whale = diamond_hands_weight(1_000_000, 60);
        let og = diamond_hands_weight(50_000, 7_776_000);
        // 1e6*1=1e6 vs 5e4*100=5e6
        assert!(og > whale);
    }

    #[test]
    fn split_conserves() {
        let s = split_trade_fee(10_000, 0, 4000);
        assert_eq!(
            s.pending_conviction + s.creator + s.community + s.lp,
            10_000
        );
    }
}
