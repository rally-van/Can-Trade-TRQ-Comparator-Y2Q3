export interface CountryUtilization {
  country: string;
  allocation: number; // KGM
  share: number; // %
}

export interface CommodityData {
  id: string;
  name: string;
  category: string;
  fta: {
    quota: number; // Maximum quota (KGM)
    maxCountryShare: number; // Maximum country share (%)
    allocation: number; // Current utilization (KGM)
    utilization: number; // Current utilization (%)
    countries?: CountryUtilization[];
  };
  nonFta: {
    quota: number;
    maxCountryShare: number;
    allocation: number;
    utilization: number;
    countries?: CountryUtilization[];
  };
}

export interface SummaryStats {
  totalQuotaFTA: number;
  totalQuotaNonFTA: number;
  avgUtilizationFTA: number;
  avgUtilizationNonFTA: number;
}

export interface VolumeDelta {
  date: string;
  commodity: string;
  country: string;
  type: 'FTA' | 'Non-FTA';
  delta: number; 
  isBeginningNumber?: boolean;
  initialVolume?: number;
}

export type QuarterId = 'Y2Q1' | 'Y2Q2' | 'Y2Q3';

export interface BeginningNumberRecord {
  commodity: string;
  country: string;
  type: 'FTA' | 'Non-FTA';
  allocation: number; // in KGM
  date: string;
  quarter: QuarterId;
}

export interface QuotaDelta {
  date: string;
  commodity: string;
  type: 'FTA' | 'Non-FTA';
  previousQuota: number; // KGM
  newQuota: number; // KGM
  delta: number; // KGM (newQuota - previousQuota)
  percentChange: number;
  comparisonMode?: 'daily' | 'quarter_vs_prev';
}

export interface MovementsApiResponse {
  quarter: QuarterId;
  lastUpdated: string;
  baselines: Record<string, Record<string, number>>;
  beginningNumbers: VolumeDelta[];
  movements: VolumeDelta[];
  quotaBaselines?: Record<string, Record<string, number>>;
  quotaChanges?: QuotaDelta[];
  source?: string;
}