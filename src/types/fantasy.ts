export interface Participant {
  id: string;
  name: string;
  fantasyName?: string;
  avatar: string;
  active?: boolean;
  leftAfterJourney?: number;
}

export interface PenaltyRule {
  position: number;
  label: string;
  amount: number;
  badge: string;
}

export interface Rules {
  penalties: PenaltyRule[];
  safePositionsLabel: string;
  journeyPot: number;
  estimatedFinalPot: number;
}

export type JourneyStatus = 'completed' | 'paused' | 'pending';

export interface JourneyRecord {
  journey: number;
  date?: string;
  completed: boolean;
  status?: JourneyStatus;
  pausedReason?: string;
  rescheduledDate?: string;
  penalties: Record<string, number>;
}


export interface SettlementBlock {
  id: string;
  label: string;
  startJourney: number;
  endJourney: number;
  paidStatus: Record<string, boolean>;
}

export interface LeagueData {
  title: string;
  season: string;
  totalJourneys: number;
  rules: Rules;
  participants: Participant[];
  journeys: JourneyRecord[];
  settlements?: SettlementBlock[];
}

export interface PenaltyCounts {
  p3: number;
  p2: number;
  p1: number;
  p05: number;
}

export interface ParticipantStats {
  id: string;
  name: string;
  fantasyName?: string;
  avatar: string;
  active: boolean;
  leftAfterJourney?: number;
  totalPaid: number;
  percentageOfPot: number;
  rank: number;
  honorificTitle: string;
  badge: string;
  penaltyCounts: PenaltyCounts;
  history: number[];
  cumulativeHistory: number[];
  totalSettledPaid: number;
  totalSettledPending: number;
  isUpToDate: boolean;
}

export interface LeaderSummary {
  name: string;
  amount: number;
  avatar: string;
}

export interface GlobalStats {
  totalPot: number;
  estimatedFinalPot: number;
  computedJourneys: number;
  remainingJourneys: number;
  totalJourneysCount: number;
  averagePerJourney: number;
  progressPercent: number;
  totalCollectedInBank: number;
  totalPendingCollection: number;
  leader: LeaderSummary | null;
  ratas: LeaderSummary[];
  lastUpdatedJourney: number;
  pausedJourneys: number[];
}

export interface SettlementPlayerDetail {
  id: string;
  name: string;
  fantasyName?: string;
  avatar: string;
  active: boolean;
  leftAfterJourney?: number;
  debtInBlock: number;
  paid: boolean;
}

export interface CalculatedSettlement {
  id: string;
  label: string;
  startJourney: number;
  endJourney: number;
  isCompleted: boolean;
  isInProgress: boolean;
  totalBlockDebt: number;
  totalBlockCollected: number;
  totalBlockPending: number;
  players: SettlementPlayerDetail[];
}

export interface CalculatedStats {
  ranking: ParticipantStats[];
  globalStats: GlobalStats;
  journeyData: JourneyRecord[];
  settlements: CalculatedSettlement[];
}
