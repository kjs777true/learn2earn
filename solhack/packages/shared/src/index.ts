export type SeasonLabel = string; // e.g., "S1-2025H1" or "S2-2025H2"

export type Tier = 0 | 1 | 2 | 3 | 4; // 0 none, 1 bronze, 2 silver, 3 gold, 4 legend

export interface ProfileSummary {
  wallet: string;
  season: SeasonLabel;
  totalAnswers: number;
  highestTier: Tier;
  eligibleTier: Tier;
  redeemedTiers: number[];
}

export const TIER_NAMES: Record<number, string> = {
  0: 'None',
  1: 'Bronze',
  2: 'Silver',
  3: 'Gold',
  4: 'Legend'
};

export const TIER_THRESHOLDS = [0, 1, 5, 10, 20];





