import React, { useState, useMemo, useEffect } from 'react';
import { TRQ_DATA as FALLBACK_DATA } from './constants';
import { fetchLiveTRQData } from './services/dataFetcher';
import { CommodityTable } from './components/CommodityTable';
import { CountryBreakdown } from './components/CountryBreakdown';
import { SummaryCard } from './components/SummaryCard';
import { ComparisonChart } from './components/ComparisonChart';
import { CommodityHistoryChart } from './components/CommodityHistoryChart';
import { generateComparisonReport } from './services/geminiService';
import { CommodityData, QuarterId, QuotaDelta, VolumeDelta } from './types';
import { ACCUMULATED_CHANGES } from './accumulatedMovements_y2q1';
import { ACCUMULATED_CHANGES_Y2Q2 } from './accumulatedMovements_y2q2';
import { ACCUMULATED_CHANGES_Y2Q3 } from './accumulatedMovements_y2q3';
import { 
  NFTA_Y2Q3_URL,
  FTA_Y2Q3_URL,
  NFTA_Y2Q2_URL, 
  FTA_Y2Q2_URL, 
  NFTA_Y2Q1_URL, 
  FTA_Y2Q1_URL 
} from './services/dataFetcher';
import { 
  fetchServerMovements, 
  syncMovementDataToServer, 
  calculateBeginningNumbers,
  calculateQuotaDeltas
} from './services/movementSyncService';
import { CloudSyncModal } from './components/CloudSyncModal';
import { 
  BarChart3, 
  FileText, 
  LayoutDashboard, 
  RefreshCcw, 
  Scale, 
  BrainCircuit,
  X,
  Globe,
  Wifi,
  WifiOff,
  Clock,
  AlertCircle,
  Activity,
  History,
  Lock,
  ExternalLink,
  ChevronRight,
  CalendarDays,
  ArrowRight,
  Cloud,
  Database,
  Download,
  Upload,
  Check,
  ShieldAlert,
  ChevronDown,
  TrendingUp
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';

const STORAGE_KEY_BASELINES_Y2Q1 = 'trq_daily_baselines_y2q1'; 
const STORAGE_KEY_BASELINES_Y2Q2 = 'trq_daily_baselines_y2q2'; 
const STORAGE_KEY_BASELINES_Y2Q3 = 'trq_daily_baselines_y2q3';

const STORAGE_KEY_QUOTA_Y2Q1 = 'trq_quota_baselines_y2q1';
const STORAGE_KEY_QUOTA_Y2Q2 = 'trq_quota_baselines_y2q2';
const STORAGE_KEY_QUOTA_Y2Q3 = 'trq_quota_baselines_y2q3';

const getStorageKeyForQuarter = (quarter: QuarterId): string => {
  if (quarter === 'Y2Q3') return STORAGE_KEY_BASELINES_Y2Q3;
  if (quarter === 'Y2Q2') return STORAGE_KEY_BASELINES_Y2Q2;
  return STORAGE_KEY_BASELINES_Y2Q1;
};

const getQuotaStorageKeyForQuarter = (quarter: QuarterId): string => {
  if (quarter === 'Y2Q3') return STORAGE_KEY_QUOTA_Y2Q3;
  if (quarter === 'Y2Q2') return STORAGE_KEY_QUOTA_Y2Q2;
  return STORAGE_KEY_QUOTA_Y2Q1;
};

const getInitialQuarterMode = (): 'auto' | QuarterId => {
  if (typeof window === 'undefined') return 'auto';
  const param = (new URLSearchParams(window.location.search).get('quarter') || '').toUpperCase();
  if (param === 'Y2Q1' || param === 'Y2Q2' || param === 'Y2Q3') {
    return param;
  }
  return 'auto';
};

const EXCLUDED_COMMODITIES = ['Carbon Steel Ingots', 'Steel Billets and Blooms'];

interface CapReachedInfo {
  commodity: string;
  type: 'FTA' | 'Non-FTA';
  entities: string[]; 
}

export default function App() {
  const [activeTab, setActiveTab] = useState<'countries' | 'dashboard' | 'analysis'>('countries');
  const [report, setReport] = useState<string | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);
  const [selectedCommodityId, setSelectedCommodityId] = useState<string | null>(null);
  const [selectedCountry, setSelectedCountry] = useState<string>('All');
  
  // Data State
  const [selectedQuarterMode, setSelectedQuarterMode] = useState<'auto' | QuarterId>(getInitialQuarterMode);
  const [rawData, setRawData] = useState<CommodityData[]>(FALLBACK_DATA);
  const [loadingData, setLoadingData] = useState(true);
  const [usingLiveData, setUsingLiveData] = useState(false);
  const [sourceReportDate, setSourceReportDate] = useState<string | null>(null);
  const [activeQuarter, setActiveQuarter] = useState<QuarterId>(() => {
    const initialMode = getInitialQuarterMode();
    return initialMode === 'auto' ? 'Y2Q2' : initialMode;
  });
  const [isY2Q3Live, setIsY2Q3Live] = useState<boolean>(false);
  const [isY2Q2Live, setIsY2Q2Live] = useState<boolean>(false);
  const [quarterTitle, setQuarterTitle] = useState<string | null>(null);
  const [y2q3StandbyNotice, setY2q3StandbyNotice] = useState<string | null>(null);
  
  // Historical State
  const [allSignificantChanges, setAllSignificantChanges] = useState<VolumeDelta[]>(ACCUMULATED_CHANGES_Y2Q2);
  const [movementFilter, setMovementFilter] = useState<'all' | 'beginning' | 'daily'>('all');
  const [openingLogDate, setOpeningLogDate] = useState<string | null>(null);
  const [inQuarterQuotaChanges, setInQuarterQuotaChanges] = useState<QuotaDelta[]>([]);
  const [quarterVsPrevQuotaChanges, setQuarterVsPrevQuotaChanges] = useState<QuotaDelta[]>([]);
  const [quarterQuotaSummary, setQuarterQuotaSummary] = useState<{
    prevQuarter: QuarterId;
    currQuarter: QuarterId;
    prevFta: number;
    currFta: number;
    prevNonFta: number;
    currNonFta: number;
  } | null>(null);
  const [showQuotaDetails, setShowQuotaDetails] = useState<boolean>(false);
  
  // Universal Cloud Persistence State
  const [isCloudSyncOpen, setIsCloudSyncOpen] = useState<boolean>(false);
  const [syncStatus, setSyncStatus] = useState<{
    lastSynced: string | null;
    isSyncing: boolean;
    baselinesCount: number;
    movementsCount: number;
    beginningNumbersCount: number;
    syncSuccess: boolean | null;
  }>({
    lastSynced: null,
    isSyncing: false,
    baselinesCount: 0,
    movementsCount: 0,
    beginningNumbersCount: 0,
    syncSuccess: null
  });

  // Filter and sort data alphabetically
  const data = useMemo(() => {
    return [...rawData]
      .filter(item => 
        item.id !== 'Product Category' && 
        !item.name.toLowerCase().includes('product category') &&
        !EXCLUDED_COMMODITIES.includes(item.name)
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [rawData]);

  // Helper to ensure we have an active selected commodity for individual analysis
  const currentSelectedId = selectedCommodityId || (data.length > 0 ? data[0].id : null);
  const selectedCommodity = useMemo(() => {
    return data.find(item => item.id === currentSelectedId) || null;
  }, [data, currentSelectedId]);

  const availableCountries = useMemo(() => {
    if (!selectedCommodity) return [];
    const set = new Set<string>();
    selectedCommodity.fta.countries?.forEach(c => {
      if (c.allocation > 0) set.add(c.country);
    });
    selectedCommodity.nonFta.countries?.forEach(c => {
      if (c.allocation > 0) set.add(c.country);
    });
    return Array.from(set).sort();
  }, [selectedCommodity]);

  const selectedCommodityFtaHistory = useMemo(() => {
    if (!selectedCommodity) return [];
    const commodityName = selectedCommodity.name;
    
    // Check actual movements from logs, filtered by type === 'FTA' and excluding general pool/global items
    const actualMovements = allSignificantChanges
      .filter(m => m.commodity === commodityName && m.type === 'FTA' && m.country !== 'Total Pool' && !m.country.includes('Pool') && !m.country.includes('Alloc') && (selectedCountry === 'All' || m.country === selectedCountry))
      .map(m => ({
        date: m.date,
        country: m.country,
        volume: Math.round((Math.abs(m.delta) / 1000) * 10) / 10, // volume in MT
        type: m.type
      }));

    if (actualMovements.length > 0) {
      return actualMovements.sort((a, b) => a.date.localeCompare(b.date));
    }

    return [];
  }, [selectedCommodity, allSignificantChanges, selectedCountry]);

  const selectedCommodityNonFtaHistory = useMemo(() => {
    if (!selectedCommodity) return [];
    const commodityName = selectedCommodity.name;
    
    // Check actual movements from logs, filtered by type === 'Non-FTA' and excluding general pool/global items
    const actualMovements = allSignificantChanges
      .filter(m => m.commodity === commodityName && m.type === 'Non-FTA' && m.country !== 'Total Pool' && !m.country.includes('Pool') && !m.country.includes('Alloc') && (selectedCountry === 'All' || m.country === selectedCountry))
      .map(m => ({
        date: m.date,
        country: m.country,
        volume: Math.round((Math.abs(m.delta) / 1000) * 10) / 10, // volume in MT
        type: m.type
      }));

    if (actualMovements.length > 0) {
      return actualMovements.sort((a, b) => a.date.localeCompare(b.date));
    }

    return [];
  }, [selectedCommodity, allSignificantChanges, selectedCountry]);

  const getESTBaselineKey = () => {
    const now = new Date();
    const estDate = new Date(now.getTime() + (now.getTimezoneOffset() * 60000) - (5 * 3600000));
    if (estDate.getHours() < 1) {
      estDate.setDate(estDate.getDate() - 1);
    }
    return estDate.toISOString().split('T')[0];
  };

  useEffect(() => {
    loadData(selectedQuarterMode);
  }, []);

  const handleQuarterModeChange = (nextMode: 'auto' | QuarterId) => {
    setSelectedQuarterMode(nextMode);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (nextMode === 'auto') {
        url.searchParams.delete('quarter');
      } else {
        url.searchParams.set('quarter', nextMode);
      }
      window.history.replaceState({}, '', url.toString());
    }
    loadData(nextMode);
  };

  const loadData = async (mode: 'auto' | QuarterId = selectedQuarterMode) => {
    setLoadingData(true);
    setY2q3StandbyNotice(null);
    const requestedQuarter: QuarterId | undefined = mode === 'auto' ? undefined : mode;

    try {
      const result = await fetchLiveTRQData(requestedQuarter);
      if (result.usedFallback) {
        throw new Error('Parsed TRQ report returned empty data.');
      }

      setActiveQuarter(result.quarter);
      setIsY2Q3Live(result.isY2Q3Live);
      setIsY2Q2Live(result.isY2Q2Live);
      setQuarterTitle(result.quarterTitle);

      const newData = result.data.filter(item => 
        item.id !== 'Product Category' && 
        !item.name.toLowerCase().includes('product category') &&
        !EXCLUDED_COMMODITIES.includes(item.name)
      );

      // Fetch persistent server movements strictly for this quarter
      const serverMovements = await fetchServerMovements(result.quarter);

      await handleDailyBaseline(newData, result.quarter, serverMovements);
      setRawData(result.data);
      setSourceReportDate(result.reportDate);
      setUsingLiveData(true);
    } catch (error: any) {
      console.error("Failed to load live data:", error);
      setUsingLiveData(false);

      if (requestedQuarter === 'Y2Q3' && error?.notPublished) {
        // Y2Q3 hasn't been posted by GAC yet tonight — keep Y2Q3 clean without writing Y2Q2 or fallback into Y2Q3
        setActiveQuarter('Y2Q3');
        setIsY2Q3Live(false);
        setQuarterTitle('Year 2, Quarter 3 (Awaiting GAC Publication Tonight)');
        setSourceReportDate(null);
        setRawData([]);
        setOpeningLogDate(null);
        setInQuarterQuotaChanges([]);
        setQuarterVsPrevQuotaChanges([]);
        setQuarterQuotaSummary(null);
        setY2q3StandbyNotice('Y2Q3 reports are not published on Global Affairs Canada yet (404). Y2Q2 remains running separately with all logs preserved.');
        const serverMovements = await fetchServerMovements('Y2Q3');
        const savedY2Q3 = [
          ...(serverMovements?.movements || []),
          ...(serverMovements?.beginningNumbers || []),
          ...ACCUMULATED_CHANGES_Y2Q3,
        ];
        setAllSignificantChanges(savedY2Q3);
        setSyncStatus(prev => ({
          ...prev,
          lastSynced: serverMovements?.lastUpdated || null,
          baselinesCount: Object.keys(serverMovements?.baselines || {}).length,
          movementsCount: (serverMovements?.movements || []).length,
          beginningNumbersCount: (serverMovements?.beginningNumbers || []).length,
        }));
      } else {
        const fallbackQuarter: QuarterId = requestedQuarter || (activeQuarter === 'Y2Q3' ? 'Y2Q2' : activeQuarter);
        setActiveQuarter(fallbackQuarter);
        setRawData(FALLBACK_DATA);
        const serverMovements = await fetchServerMovements(fallbackQuarter);
        if (fallbackQuarter === 'Y2Q3') {
          // Never write static fallback data into Y2Q3 baselines/logs
          setAllSignificantChanges([
            ...(serverMovements?.movements || []),
            ...(serverMovements?.beginningNumbers || []),
            ...ACCUMULATED_CHANGES_Y2Q3,
          ]);
        } else {
          await handleDailyBaseline(FALLBACK_DATA, fallbackQuarter, serverMovements);
        }
      }
    } finally {
      setLoadingData(false);
    }
  };

  const handleDailyBaseline = async (
    currentData: CommodityData[], 
    quarter: QuarterId = 'Y2Q2',
    serverData?: any
  ) => {
    const storageKey = getStorageKeyForQuarter(quarter);
    const baselinesStr = localStorage.getItem(storageKey);
    let baselines: Record<string, Record<string, number>> = {};
    try {
      if (baselinesStr) baselines = JSON.parse(baselinesStr);
    } catch (e) { baselines = {}; }

    // Merge in server baselines if available so history is retained across PCs
    if (serverData && serverData.baselines) {
      baselines = { ...serverData.baselines, ...baselines };
    }
    
    const currentKey = getESTBaselineKey();

    // Register current day's snapshot with latest live allocations
    const currentSnapshot: Record<string, number> = {};
    currentData.forEach(item => {
      currentSnapshot[`${item.name}|FTA|Total`] = item.fta.allocation;
      item.fta.countries?.forEach(c => { currentSnapshot[`${item.name}|FTA|${c.country}`] = c.allocation; });
      currentSnapshot[`${item.name}|Non-FTA|Total`] = item.nonFta.allocation;
      item.nonFta.countries?.forEach(c => { currentSnapshot[`${item.name}|Non-FTA|${c.country}`] = c.allocation; });
    });
    baselines[currentKey] = currentSnapshot;
    const keys = Object.keys(baselines).sort();
    if (keys.length > 120) delete baselines[keys[0]]; 
    localStorage.setItem(storageKey, JSON.stringify(baselines));
    
    const sortedDates = Object.keys(baselines).sort().reverse();
    
    const quarterRanges: Record<QuarterId, { startDate: Date; endDate: Date; cutoffDate: string; baseAccumulated: VolumeDelta[] }> = {
      Y2Q3: {
        startDate: new Date('2026-12-14'),
        endDate: new Date('2027-04-05'),
        cutoffDate: '2026-12-13',
        baseAccumulated: ACCUMULATED_CHANGES_Y2Q3,
      },
      Y2Q2: {
        startDate: new Date('2026-09-15'),
        endDate: new Date('2026-12-30'),
        cutoffDate: '2026-09-14',
        baseAccumulated: ACCUMULATED_CHANGES_Y2Q2,
      },
      Y2Q1: {
        startDate: new Date('2026-06-12'),
        endDate: new Date('2026-09-29'),
        cutoffDate: '2026-06-11',
        baseAccumulated: ACCUMULATED_CHANGES,
      },
    };
    const { startDate, endDate, cutoffDate, baseAccumulated } = quarterRanges[quarter];
    
    const allMovements: VolumeDelta[] = [];
    const threshold = 200000; // Track countries at +/-200MT (200,000 KGM)

    // 1. Extract movements from history between consecutive postings
    for (let i = 0; i < sortedDates.length - 1; i++) {
      const dateKey = sortedDates[i];
      const dDate = new Date(dateKey);
      
      // Ensure current date is within range
      if (dDate < startDate || dDate > endDate) continue;

      const prevDateKey = sortedDates[i+1];
      const prevDate = new Date(prevDateKey);
      if (prevDate < startDate || prevDate > endDate) continue;

      const currentSnap = baselines[dateKey] || {};
      const prevSnap = baselines[prevDateKey] || {};

      const allKeys = new Set([...Object.keys(currentSnap), ...Object.keys(prevSnap)]);
      allKeys.forEach(key => {
        const parts = key.split('|');
        if (parts.length < 3) return;
        const [commodity, typeStr, rawCountry] = parts;
        if (EXCLUDED_COMMODITIES.includes(commodity)) return;

        const type = typeStr === 'FTA' ? 'FTA' : 'Non-FTA';
        const country = rawCountry === 'Total' ? 'Total Pool' : rawCountry;

        const currentVal = currentSnap[key] || 0;
        const prevVal = prevSnap[key] || 0;
        const delta = currentVal - prevVal;

        // Ignore specific ghost deltas
        if (Math.abs(delta) === 23763800) return;

        if (Math.abs(delta) >= threshold) {
          allMovements.push({ 
            date: dateKey, 
            commodity, 
            country, 
            type, 
            delta,
            isBeginningNumber: false 
          });
        }
      });
    }

    // 2. CRITICAL FEATURE: Beginning Numbers Monitoring
    // When website is starting or initial posting arrives, capture opening baseline allocations as Beginning Numbers
    const calculatedBeginningNumbers: VolumeDelta[] = [];
    if (sortedDates.length > 0) {
      const oldestDateKey = sortedDates[sortedDates.length - 1];
      setOpeningLogDate(oldestDateKey);
      const oldestSnap = baselines[oldestDateKey] || currentSnapshot;
      if (oldestSnap) {
        Object.entries(oldestSnap).forEach(([key, val]) => {
          const parts = key.split('|');
          if (parts.length < 3) return;
          const [commodity, typeStr, country] = parts;
          if (EXCLUDED_COMMODITIES.includes(commodity)) return;
          if (country === 'Total' || country.includes('Pool') || country.includes('Alloc')) return;

          const type = typeStr === 'FTA' ? 'FTA' : 'Non-FTA';
          if (val >= threshold) {
            calculatedBeginningNumbers.push({
              date: oldestDateKey,
              commodity,
              country,
              type,
              delta: val,
              isBeginningNumber: true,
              initialVolume: val
            });
          }
        });
      }
    }

    // 2b. Total TRQ Max Quota Monitoring (within quarter AND vs previous quarter)
    const quotaStorageKey = getQuotaStorageKeyForQuarter(quarter);
    let quotaBaselines: Record<string, Record<string, number>> = {};
    try {
      const qStr = localStorage.getItem(quotaStorageKey);
      if (qStr) quotaBaselines = JSON.parse(qStr);
    } catch {
      quotaBaselines = {};
    }
    if (serverData && serverData.quotaBaselines) {
      quotaBaselines = { ...serverData.quotaBaselines, ...quotaBaselines };
    }

    const currentQuotaSnapshot: Record<string, number> = {};
    currentData.forEach(item => {
      if (EXCLUDED_COMMODITIES.includes(item.name)) return;
      currentQuotaSnapshot[`${item.name}|FTA`] = item.fta.quota;
      currentQuotaSnapshot[`${item.name}|Non-FTA`] = item.nonFta.quota;
    });
    quotaBaselines[currentKey] = currentQuotaSnapshot;
    const qKeys = Object.keys(quotaBaselines).sort();
    if (qKeys.length > 120) delete quotaBaselines[qKeys[0]];
    localStorage.setItem(quotaStorageKey, JSON.stringify(quotaBaselines));

    // Calculate daily / in-quarter quota revisions
    const sortedQuotaDates = Object.keys(quotaBaselines).sort();
    const dailyQuotaChangesMap = new Map<string, QuotaDelta>();
    if (serverData && Array.isArray(serverData.quotaChanges)) {
      serverData.quotaChanges.forEach((qc: QuotaDelta) => {
        dailyQuotaChangesMap.set(`${qc.date}|${qc.commodity}|${qc.type}`, qc);
      });
    }
    for (let i = 0; i < sortedQuotaDates.length - 1; i++) {
      const prevDate = sortedQuotaDates[i];
      const currDate = sortedQuotaDates[i + 1];
      const deltas = calculateQuotaDeltas(
        quotaBaselines[prevDate] || {},
        quotaBaselines[currDate] || {},
        currDate,
        'daily'
      );
      deltas.forEach(qc => {
        dailyQuotaChangesMap.set(`${qc.date}|${qc.commodity}|${qc.type}`, qc);
      });
    }
    const mergedDailyQuotaChanges = Array.from(dailyQuotaChangesMap.values()).sort(
      (a, b) => b.date.localeCompare(a.date) || Math.abs(b.delta) - Math.abs(a.delta)
    );
    setInQuarterQuotaChanges(mergedDailyQuotaChanges);

    // Compare current quarter Total TRQ Max Quotas vs previous quarter (Y2Q3 vs Y2Q2, or Y2Q2 vs Y2Q1)
    const prevQuarter: QuarterId | null =
      quarter === 'Y2Q3' ? 'Y2Q2' : quarter === 'Y2Q2' ? 'Y2Q1' : null;
    if (!prevQuarter) {
      setQuarterVsPrevQuotaChanges([]);
      setQuarterQuotaSummary(null);
    } else {
      (async () => {
        try {
          let prevQuotaSnap: Record<string, number> | null = null;
          const prevQStorageKey = getQuotaStorageKeyForQuarter(prevQuarter);
          try {
            const localPrevStr = localStorage.getItem(prevQStorageKey);
            if (localPrevStr) {
              const parsedPrev = JSON.parse(localPrevStr);
              const prevDates = Object.keys(parsedPrev || {}).sort();
              if (prevDates.length > 0) {
                prevQuotaSnap = parsedPrev[prevDates[prevDates.length - 1]];
              }
            }
          } catch {
            prevQuotaSnap = null;
          }

          if (!prevQuotaSnap) {
            const prevServer = await fetchServerMovements(prevQuarter);
            const serverQDates = Object.keys(prevServer?.quotaBaselines || {}).sort();
            if (serverQDates.length > 0 && prevServer?.quotaBaselines) {
              prevQuotaSnap = prevServer.quotaBaselines[serverQDates[serverQDates.length - 1]];
              localStorage.setItem(prevQStorageKey, JSON.stringify(prevServer.quotaBaselines));
            }
          }

          if (!prevQuotaSnap) {
            try {
              const prevLive = await fetchLiveTRQData(prevQuarter);
              if (!prevLive.usedFallback && prevLive.data.length > 0) {
                const snap: Record<string, number> = {};
                prevLive.data.forEach(item => {
                  if (item.id === 'Product Category' || item.name.toLowerCase().includes('product category') || EXCLUDED_COMMODITIES.includes(item.name)) return;
                  snap[`${item.name}|FTA`] = item.fta.quota;
                  snap[`${item.name}|Non-FTA`] = item.nonFta.quota;
                });
                prevQuotaSnap = snap;
                localStorage.setItem(prevQStorageKey, JSON.stringify({ [currentKey]: snap }));
                // Persist ONLY quotaSnapshot for prevQuarter (without touching its baselines/movements/beginningNumbers)
                syncMovementDataToServer(prevQuarter, currentKey, {}, [], [], snap);
              }
            } catch {
              // Silent fallback when previous quarter live endpoint is unreachable
            }
          }

          if (!prevQuotaSnap && prevQuarter === 'Y2Q1') {
            const snap: Record<string, number> = {};
            FALLBACK_DATA.forEach(item => {
              if (EXCLUDED_COMMODITIES.includes(item.name)) return;
              snap[`${item.name}|FTA`] = item.fta.quota;
              snap[`${item.name}|Non-FTA`] = item.nonFta.quota;
            });
            prevQuotaSnap = snap;
          }

          if (prevQuotaSnap) {
            const qoqChanges = calculateQuotaDeltas(
              prevQuotaSnap,
              currentQuotaSnapshot,
              currentKey,
              'quarter_vs_prev'
            ).sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

            let prevFta = 0;
            let currFta = 0;
            let prevNonFta = 0;
            let currNonFta = 0;
            Object.entries(prevQuotaSnap).forEach(([k, val]) => {
              if (k.endsWith('|FTA')) prevFta += val;
              else if (k.endsWith('|Non-FTA')) prevNonFta += val;
            });
            Object.entries(currentQuotaSnapshot).forEach(([k, val]) => {
              if (k.endsWith('|FTA')) currFta += val;
              else if (k.endsWith('|Non-FTA')) currNonFta += val;
            });

            setQuarterVsPrevQuotaChanges(qoqChanges);
            setQuarterQuotaSummary({
              prevQuarter,
              currQuarter: quarter,
              prevFta,
              currFta,
              prevNonFta,
              currNonFta,
            });
          } else {
            setQuarterVsPrevQuotaChanges([]);
            setQuarterQuotaSummary(null);
          }
        } catch (err) {
          console.warn('[QuotaComparison] Could not compare against previous quarter:', err);
        }
      })();
    }

        // Merge live baseline calculations with accumulated changes with deduplication
    const seen = new Set<string>();
    const uniqueMovements: VolumeDelta[] = [];
    
    // 1. Merge server-persisted daily movements
    if (serverData && serverData.movements) {
      serverData.movements.forEach((m: VolumeDelta) => {
        if (m.isBeginningNumber) return;
        const key = `${m.date}|${m.commodity}|${m.type}|${m.country}`;
        if (!seen.has(key)) {
          seen.add(key);
          uniqueMovements.push({ ...m, isBeginningNumber: false });
        }
      });
    }

    // 2. Prioritize static accumulated daily movements
    baseAccumulated.forEach(m => {
      const key = `${m.date}|${m.commodity}|${m.type}|${m.country}`;
      if (!seen.has(key)) {
        seen.add(key);
        uniqueMovements.push({ ...m, isBeginningNumber: false });
      }
    });

    // 3. Pull in dynamically detected baseline daily movements
    allMovements.forEach(m => {
      if (m.date <= cutoffDate) return;

      const key = `${m.date}|${m.commodity}|${m.type}|${m.country}`;
      if (!seen.has(key)) {
        seen.add(key);
        uniqueMovements.push({ ...m, isBeginningNumber: false });
      }
    });

    // 4. Merge server-persisted beginning numbers
    if (serverData && serverData.beginningNumbers) {
      serverData.beginningNumbers.forEach((m: VolumeDelta) => {
        const key = `${m.date}|${m.commodity}|${m.type}|${m.country}`;
        if (!seen.has(key)) {
          seen.add(key);
          uniqueMovements.push({ ...m, isBeginningNumber: true });
        }
      });
    }

    // 5. Add dynamically calculated beginning numbers
    calculatedBeginningNumbers.forEach(m => {
      const key = `${m.date}|${m.commodity}|${m.type}|${m.country}`;
      if (!seen.has(key)) {
        seen.add(key);
        uniqueMovements.push({ ...m, isBeginningNumber: true });
      }
    });

    setAllSignificantChanges(uniqueMovements);

    // 6. Persist everything to Vercel/Server so data is never lost when changing PC!
    try {
      const synced = await syncMovementDataToServer(
        quarter,
        currentKey,
        currentSnapshot,
        uniqueMovements.filter(m => !m.isBeginningNumber),
        uniqueMovements.filter(m => m.isBeginningNumber),
        currentQuotaSnapshot,
        mergedDailyQuotaChanges
      );
      setSyncStatus({
        lastSynced: new Date().toISOString(),
        isSyncing: false,
        baselinesCount: Object.keys(baselines).length,
        movementsCount: uniqueMovements.filter(m => !m.isBeginningNumber).length,
        beginningNumbersCount: uniqueMovements.filter(m => m.isBeginningNumber).length,
        syncSuccess: synced
      });
    } catch (e) {
      console.warn('[handleDailyBaseline] Server sync failed:', e);
    }
  };

    const groupedMovements = useMemo<Record<string, VolumeDelta[]>>(() => {
    const map: Record<string, VolumeDelta[]> = {};
    allSignificantChanges.forEach(m => {
      if (movementFilter === 'beginning' && !m.isBeginningNumber) return;
      if (movementFilter === 'daily' && m.isBeginningNumber) return;
      if (!map[m.commodity]) map[m.commodity] = [];
      map[m.commodity].push(m);
    });
    // Sort within groups by date descending
    Object.keys(map).forEach(key => {
      map[key].sort((a, b) => b.date.localeCompare(a.date));
    });
    // Sort keys alphabetically and reconstruct the map to ensure stable iteration order
    return Object.keys(map).sort().reduce((acc: Record<string, VolumeDelta[]>, key) => {
      acc[key] = map[key];
      return acc;
    }, {} as Record<string, VolumeDelta[]>);
  }, [allSignificantChanges, movementFilter]);

  const movementCounts = useMemo(() => {
    const total = allSignificantChanges.length;
    const beginning = allSignificantChanges.filter(m => m.isBeginningNumber).length;
    const daily = total - beginning;
    return { total, beginning, daily };
  }, [allSignificantChanges]);

  const quotaChangesByCommodity = useMemo(() => {
    const map: Record<string, { fta?: QuotaDelta; nonFta?: QuotaDelta }> = {};
    // First populate quarter-over-quarter changes (e.g. Y2Q3 vs Y2Q2), then override with any daily mid-quarter quota changes
    quarterVsPrevQuotaChanges.forEach(qc => {
      if (!map[qc.commodity]) map[qc.commodity] = {};
      if (qc.type === 'FTA') map[qc.commodity].fta = qc;
      else map[qc.commodity].nonFta = qc;
    });
    inQuarterQuotaChanges.forEach(qc => {
      if (!map[qc.commodity]) map[qc.commodity] = {};
      if (qc.type === 'FTA') map[qc.commodity].fta = qc;
      else map[qc.commodity].nonFta = qc;
    });
    return map;
  }, [quarterVsPrevQuotaChanges, inQuarterQuotaChanges]);

  const handleExportLocalBackup = () => {
    const storageKey = getStorageKeyForQuarter(activeQuarter);
    const quotaStorageKey = getQuotaStorageKeyForQuarter(activeQuarter);
    const baselinesStr = localStorage.getItem(storageKey);
    const quotaBaselinesStr = localStorage.getItem(quotaStorageKey);
    const backupObj = {
      version: 2,
      exportDate: new Date().toISOString(),
      quarter: activeQuarter,
      baselines: baselinesStr ? JSON.parse(baselinesStr) : {},
      quotaBaselines: quotaBaselinesStr ? JSON.parse(quotaBaselinesStr) : {},
      quotaChanges: inQuarterQuotaChanges,
      movements: allSignificantChanges
    };
    const blob = new Blob([JSON.stringify(backupObj, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `trq_movements_${activeQuarter.toLowerCase()}_backup.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = (jsonStr: string): boolean => {
    try {
      const parsed = JSON.parse(jsonStr);
      if (!parsed || (!parsed.baselines && !parsed.movements)) return false;
      const targetQuarter: QuarterId =
        parsed.quarter === 'Y2Q1' || parsed.quarter === 'Y2Q2' || parsed.quarter === 'Y2Q3'
          ? parsed.quarter
          : activeQuarter;
      const storageKey = getStorageKeyForQuarter(targetQuarter);
      const quotaStorageKey = getQuotaStorageKeyForQuarter(targetQuarter);
      
      if (parsed.baselines) {
        localStorage.setItem(storageKey, JSON.stringify(parsed.baselines));
      }
      if (parsed.quotaBaselines) {
        localStorage.setItem(quotaStorageKey, JSON.stringify(parsed.quotaBaselines));
      }
      if (parsed.movements && Array.isArray(parsed.movements)) {
        setAllSignificantChanges(parsed.movements);
      }
      if (parsed.quotaChanges && Array.isArray(parsed.quotaChanges)) {
        setInQuarterQuotaChanges(parsed.quotaChanges);
      }
      
      const currentKey = getESTBaselineKey();
      const snapshot = parsed.baselines?.[currentKey] || {};
      const quotaSnapshot = parsed.quotaBaselines?.[currentKey] || {};
      syncMovementDataToServer(
        targetQuarter,
        currentKey,
        snapshot,
        parsed.movements || [],
        (parsed.movements || []).filter((m: VolumeDelta) => m.isBeginningNumber),
        quotaSnapshot,
        parsed.quotaChanges || []
      );

      return true;
    } catch (e) {
      console.error('Failed to import backup:', e);
      return false;
    }
  };

  const triggerManualSync = async () => {
    setSyncStatus(prev => ({ ...prev, isSyncing: true }));
    try {
      const serverMovements = await fetchServerMovements(activeQuarter);
      if (serverMovements) {
        if (activeQuarter === 'Y2Q3' && y2q3StandbyNotice) {
          setAllSignificantChanges([
            ...(serverMovements.movements || []),
            ...(serverMovements.beginningNumbers || []),
            ...ACCUMULATED_CHANGES_Y2Q3,
          ]);
        } else {
          await handleDailyBaseline(data, activeQuarter, serverMovements);
        }
      }
    } finally {
      setSyncStatus(prev => ({ ...prev, isSyncing: false }));
    }
  };

  const jumpToCountryAnalysis = (id: string) => {
    setSelectedCommodityId(id);
    setSelectedCountry('All');
    setActiveTab('countries');
  };

  const stats = useMemo(() => {
    const alerts: CommodityData[] = [];
    const capReachedMap: Record<string, CapReachedInfo> = {};

    let totalQuotaFTA = 0;
    let totalAllocFTA = 0;
    let totalQuotaNonFTA = 0;
    let totalAllocNonFTA = 0;

    data.forEach(d => {
      totalQuotaFTA += d.fta.quota;
      totalAllocFTA += d.fta.allocation;
      totalQuotaNonFTA += d.nonFta.quota;
      totalAllocNonFTA += d.nonFta.allocation;

      if (d.fta.utilization > 90 || d.nonFta.utilization > 90) alerts.push(d);

      const processCap = (type: 'FTA' | 'Non-FTA') => {
        const key = `${d.name}-${type}`;
        const quotaData = type === 'FTA' ? d.fta : d.nonFta;
        const reachedEntities: string[] = [];

        if (quotaData.utilization >= 100) reachedEntities.push('Total Pool');
        const cap = quotaData.quota * (quotaData.maxCountryShare / 100);
        quotaData.countries?.forEach(c => {
          if (c.allocation >= cap && cap > 0) reachedEntities.push(c.country);
        });

        if (reachedEntities.length > 0) {
          capReachedMap[key] = { commodity: d.name, type, entities: reachedEntities };
        }
      };

      processCap('FTA');
      processCap('Non-FTA');
    });

    const avgUtilizationFTA = totalQuotaFTA > 0 ? (totalAllocFTA / totalQuotaFTA) * 100 : 0;
    const avgUtilizationNonFTA = totalQuotaNonFTA > 0 ? (totalAllocNonFTA / totalQuotaNonFTA) * 100 : 0;
    const totalRemainingFTA = Math.max(0, totalQuotaFTA - totalAllocFTA);
    const totalRemainingNonFTA = Math.max(0, totalQuotaNonFTA - totalAllocNonFTA);

    return { 
      alerts, 
      capReached: Object.values(capReachedMap), 
      count: data.length,
      totalQuotaFTA,
      totalQuotaNonFTA,
      avgUtilizationFTA,
      avgUtilizationNonFTA,
      totalRemainingFTA,
      totalRemainingNonFTA
    };
  }, [data]);

  const handleGenerateReport = async () => {
    setLoadingReport(true);
    setReport(null);
    try {
      const result = await generateComparisonReport(data);
      setReport(result || "No analysis available.");
    } catch (e) { setReport("Error generating report."); } finally { setLoadingReport(false); }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <nav className="bg-white border-b border-gray-200 sticky top-0 z-50 shadow-xs">
        <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8">
          <div className="flex justify-between h-14 sm:h-18 md:h-20 items-center">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <div className="bg-red-600 p-1.5 sm:p-2.5 rounded-lg sm:rounded-xl text-white shadow-xs shrink-0">
                <Scale size={20} className="sm:w-[24px] sm:h-[24px]" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <h1 className="text-sm sm:text-lg md:text-xl font-bold text-gray-950 tracking-tight truncate">
                    <span className="sm:hidden">CanTrade TRQ</span>
                    <span className="hidden sm:inline">CanTrade TRQ Comparator</span>
                  </h1>
                  {activeQuarter === 'Y2Q3' ? (
                    isY2Q3Live ? (
                      <span className="bg-emerald-100 text-emerald-800 text-[9px] sm:text-[10px] font-bold px-1.5 sm:px-2 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-1 shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                        <span className="sm:hidden">Y2 Q3</span>
                        <span className="hidden sm:inline">Y2 Q3 Active (Live)</span>
                      </span>
                    ) : (
                      <span className="bg-amber-100 text-amber-900 text-[9px] sm:text-[10px] font-bold px-1.5 sm:px-2 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-1 border border-amber-200 shrink-0" title="Awaiting GAC publication for Year 2 Quarter 3 tonight">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                        <span className="sm:hidden">Q3 Wait</span>
                        <span className="hidden sm:inline">Y2 Q3 Awaiting Post</span>
                      </span>
                    )
                  ) : activeQuarter === 'Y2Q2' ? (
                    selectedQuarterMode === 'Y2Q2' ? (
                      <span className="bg-blue-100 text-blue-800 text-[9px] sm:text-[10px] font-bold px-1.5 sm:px-2 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-1 border border-blue-200 shrink-0" title="Running Year 2 Quarter 2 separately with preserved logs">
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse"></span>
                        <span className="sm:hidden">Y2 Q2</span>
                        <span className="hidden sm:inline">Y2 Q2 Isolated (Live)</span>
                      </span>
                    ) : (
                      <span className="bg-amber-100 text-amber-900 text-[9px] sm:text-[10px] font-bold px-1.5 sm:px-2 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-1 border border-amber-200 shrink-0" title="Year 2 Quarter 3 auto-transition armed; serving live Y2 Q2 until both Y2 Q3 reports are posted">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                        <span className="sm:hidden">Y2 Q2</span>
                        <span className="hidden sm:inline">Y2 Q3 Standby &bull; Y2 Q2 Active</span>
                      </span>
                    )
                  ) : (
                    <span className="bg-gray-100 text-gray-700 text-[9px] sm:text-[10px] font-bold px-1.5 sm:px-2 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-1 border border-gray-200 shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-gray-500"></span>
                      <span className="sm:hidden">Y2 Q1</span>
                      <span className="hidden sm:inline">Y2 Q1 Archive</span>
                    </span>
                  )}
                </div>
                <p className="hidden sm:block text-xs text-gray-500 mt-0.5 truncate">Global Affairs Canada &bull; Secure AI-Powered Analytics</p>
              </div>
            </div>
            
            <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
               <button 
                 onClick={() => setIsCloudSyncOpen(true)}
                 className="bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200/90 p-1.5 sm:px-3 sm:py-1.5 rounded-lg text-xs font-semibold transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer"
                 title="Universal Cloud Sync - Access from any PC"
               >
                 <Cloud size={14} className="text-indigo-600 shrink-0" />
                 <span className="hidden sm:inline">Cloud Sync</span>
                 <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse hidden sm:inline-block"></span>
               </button>

               <div className={`hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                 usingLiveData ? 'bg-green-50 text-green-700 border-green-200' : 'bg-gray-100 text-gray-600 border-gray-200'
               }`}>
                  {usingLiveData ? <Wifi size={12} /> : <WifiOff size={12} />}
                  <span>{usingLiveData ? 'Live Connection' : 'Offline / Cached'}</span>
               </div>
               
               <button onClick={() => loadData(selectedQuarterMode)} disabled={loadingData} className="bg-blue-600 hover:bg-blue-700 text-white p-1.5 sm:px-4 sm:py-2 rounded-lg text-xs sm:text-sm font-medium transition-all shadow-xs flex items-center gap-1.5 cursor-pointer">
                <RefreshCcw size={14} className={`shrink-0 ${loadingData ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">{loadingData ? 'Refreshing...' : 'Refresh'}</span>
              </button>
              
              <div className="hidden lg:flex items-center gap-1.5 text-xs text-gray-500 font-medium">
                 <Clock size={12} className="text-gray-400" />
                 <span>{sourceReportDate || (y2q3StandbyNotice ? "Awaiting Y2Q3" : "Syncing...")}</span>
              </div>
            </div>
          </div>
        </div>
      </nav>

      <main className="flex-1 max-w-7xl mx-auto px-2 sm:px-6 lg:px-8 py-2 sm:py-6 lg:py-8 w-full">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-2.5 sm:mb-6">
          <div className="grid grid-cols-3 sm:flex sm:space-x-1 bg-gray-200 p-1 sm:p-1.5 rounded-xl w-full sm:w-fit shadow-inner border border-gray-300/40">
            <button 
              id="tab-countries"
              onClick={() => { setActiveTab('countries'); setSelectedCommodityId(null); }} 
              className={`flex items-center justify-center gap-1.5 sm:gap-2 px-2 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold rounded-lg transition-all duration-200 whitespace-nowrap cursor-pointer ${activeTab === 'countries' ? 'bg-white text-gray-900 shadow-xs ring-1 ring-black/5' : 'text-gray-600 hover:text-gray-950 hover:bg-gray-50/50'}`}
            >
              <Globe size={14} className="shrink-0" />
              <span className="sm:hidden">Country</span>
              <span className="hidden sm:inline">Country Analysis</span>
            </button>
            <button 
              id="tab-dashboard"
              onClick={() => setActiveTab('dashboard')} 
              className={`flex items-center justify-center gap-1.5 sm:gap-2 px-2 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold rounded-lg transition-all duration-200 whitespace-nowrap cursor-pointer ${activeTab === 'dashboard' ? 'bg-white text-gray-900 shadow-xs ring-1 ring-black/5' : 'text-gray-600 hover:text-gray-950 hover:bg-gray-50/50'}`}
            >
              <LayoutDashboard size={14} className="shrink-0" />
              <span>Dashboard</span>
            </button>
            <button 
              id="tab-analysis"
              onClick={() => setActiveTab('analysis')} 
              className={`flex items-center justify-center gap-1.5 sm:gap-2 px-2 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold rounded-lg transition-all duration-200 whitespace-nowrap cursor-pointer ${activeTab === 'analysis' ? 'bg-white text-gray-900 shadow-xs ring-1 ring-black/5' : 'text-gray-600 hover:text-gray-950 hover:bg-gray-50/50'}`}
            >
              <BarChart3 size={14} className="shrink-0" />
              <span className="sm:hidden">Table</span>
              <span className="hidden sm:inline">Commodity Breakdown</span>
            </button>
          </div>

          {/* Isolated Quarter Switcher (Auto / Y2 Q3 / Y2 Q2 / Y2 Q1) */}
          <div className="grid grid-cols-4 sm:flex sm:items-center gap-1 bg-gray-200/80 p-1 rounded-xl w-full sm:w-fit shadow-inner border border-gray-300/40">
            {([
              { id: 'auto', label: 'Auto' },
              { id: 'Y2Q3', label: 'Y2 Q3' },
              { id: 'Y2Q2', label: 'Y2 Q2' },
              { id: 'Y2Q1', label: 'Y2 Q1' },
            ] as const).map((qOpt) => {
              const isSelected = selectedQuarterMode === qOpt.id;
              return (
                <button
                  key={qOpt.id}
                  onClick={() => handleQuarterModeChange(qOpt.id)}
                  className={`flex items-center justify-center gap-1 px-2 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? 'bg-white text-gray-950 shadow-xs ring-1 ring-black/5'
                      : 'text-gray-600 hover:text-gray-950 hover:bg-gray-50/50'
                  }`}
                  title={
                    qOpt.id === 'auto'
                      ? 'Auto-switch to Y2Q3 as soon as both Y2Q3 reports go live'
                      : `Run ${qOpt.label} with isolated baselines & logs`
                  }
                >
                  {qOpt.id === 'Y2Q3' && (
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isY2Q3Live ? 'bg-emerald-500' : 'bg-amber-500'}`}></span>
                  )}
                  {qOpt.id === 'Y2Q2' && (
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0"></span>
                  )}
                  <span>{qOpt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {y2q3StandbyNotice && (
          <div className="mb-3 sm:mb-5 p-3 sm:p-4 bg-amber-50 border border-amber-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-900">
            <div className="flex items-start sm:items-center gap-2">
              <AlertCircle size={16} className="text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
              <span>{y2q3StandbyNotice}</span>
            </div>
            <button
              onClick={() => handleQuarterModeChange('Y2Q2')}
              className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-semibold rounded-lg text-xs shrink-0 transition-colors cursor-pointer self-start sm:self-auto"
            >
              Switch to Y2 Q2 (Live)
            </button>
          </div>
        )}

        {activeTab === 'countries' && <CountryBreakdown data={data} initialCommodityId={selectedCommodityId} significantChanges={allSignificantChanges} />}

        {activeTab === 'dashboard' && (
          <div className="space-y-4 sm:space-y-6 animate-in fade-in duration-500">
            {/* Welcome Hero - responsive padding */}
            <div className="bg-gradient-to-r from-blue-900 to-indigo-950 rounded-xl sm:rounded-2xl p-3.5 sm:p-6 md:p-8 text-white shadow-md relative overflow-hidden">
              <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none hidden sm:block">
                 <Scale size={200} />
              </div>
              <div className="relative z-10 max-w-3xl">
                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 sm:px-3 sm:py-1 rounded-full text-[10px] sm:text-xs font-bold uppercase tracking-wider bg-indigo-500/30 text-indigo-200 border border-indigo-400/20 mb-1.5 sm:mb-3">
                   <Activity size={12} />
                   {activeQuarter === 'Y2Q3'
                     ? (isY2Q3Live ? 'Advanced Y2 Q3 Live Dashboard' : 'Y2 Q3 Standby (Awaiting Opening)')
                     : activeQuarter === 'Y2Q2'
                       ? (selectedQuarterMode === 'Y2Q2' ? 'Y2 Q2 Isolated Live Stream' : 'Y2 Q3 Armed • Y2 Q2 Active')
                       : 'Y2 Q1 Archive'}
                </div>
                <h2 className="text-lg sm:text-2xl md:text-3xl font-extrabold tracking-tight">Canada TRQ Comparative Analysis</h2>
                <p className="text-xs sm:text-sm text-indigo-100/95 mt-1 sm:mt-2 leading-relaxed">
                   {activeQuarter === 'Y2Q3'
                     ? 'Year 2 Quarter 3 (Y2 Q3) tracking for the December 30, 2026 – March 29, 2027 quota term. Opening numbers and daily movements are stored separately from Y2 Q2.'
                     : activeQuarter === 'Y2Q2'
                       ? 'Year 2 Quarter 2 (Y2 Q2) live allocations for the September 30 – December 29, 2026 quota term. All Y2 Q2 baselines and movement logs stay preserved separately from Y2 Q3.'
                       : 'Year 2 Quarter 1 (Y2 Q1) archived quota utilization and historical movement logs.'}
                </p>
              </div>
            </div>

            {/* Total TRQ Max Quota Qty Change Alert & Quarter Comparison Bar */}
            {!y2q3StandbyNotice && (inQuarterQuotaChanges.length > 0 || quarterQuotaSummary !== null) && (() => {
              const hasDailyRevision = inQuarterQuotaChanges.length > 0;
              const prevCombined = quarterQuotaSummary ? (quarterQuotaSummary.prevFta + quarterQuotaSummary.prevNonFta) : 0;
              const currCombined = quarterQuotaSummary ? (quarterQuotaSummary.currFta + quarterQuotaSummary.currNonFta) : 0;
              const combinedDelta = currCombined - prevCombined;
              const ftaDelta = quarterQuotaSummary ? (quarterQuotaSummary.currFta - quarterQuotaSummary.prevFta) : 0;
              const nonFtaDelta = quarterQuotaSummary ? (quarterQuotaSummary.currNonFta - quarterQuotaSummary.prevNonFta) : 0;
              const combinedPct = prevCombined > 0 ? (combinedDelta / prevCombined) * 100 : 0;
              const hasQoqDiff = quarterVsPrevQuotaChanges.length > 0;

              const fmtMt = (kgm: number, signed = false) => {
                const prefix = signed && kgm > 0 ? '+' : '';
                return `${prefix}${new Intl.NumberFormat('en-CA', { maximumFractionDigits: 1 }).format(kgm / 1000)} MT`;
              };

              return (
                <div className={`rounded-xl border shadow-2xs overflow-hidden transition-all ${
                  hasDailyRevision
                    ? 'bg-amber-50/90 border-amber-200'
                    : hasQoqDiff
                      ? 'bg-indigo-50/80 border-indigo-200'
                      : 'bg-white border-gray-200'
                }`}>
                  <button
                    type="button"
                    onClick={() => setShowQuotaDetails(prev => !prev)}
                    className="w-full px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-left cursor-pointer hover:bg-black/2"
                  >
                    <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                      <TrendingUp size={15} className={`shrink-0 ${hasDailyRevision ? 'text-amber-600' : 'text-indigo-600'}`} />
                      <span className="text-xs sm:text-sm font-bold text-gray-900 truncate">
                        {hasDailyRevision
                          ? `Total TRQ Qty Revised (${inQuarterQuotaChanges.length})`
                          : quarterQuotaSummary
                            ? `Total TRQ Qty (${quarterQuotaSummary.currQuarter} vs ${quarterQuotaSummary.prevQuarter})`
                            : 'Total TRQ Qty Monitor'}
                      </span>
                      {quarterQuotaSummary && (
                        <span className={`px-1.5 py-0.5 rounded text-[10px] sm:text-xs font-mono font-bold whitespace-nowrap ${
                          Math.abs(combinedDelta) < 100
                            ? 'bg-gray-100 text-gray-700'
                            : combinedDelta > 0
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-red-100 text-red-800'
                        }`}>
                          {Math.abs(combinedDelta) < 100
                            ? `No change (${fmtMt(currCombined)})`
                            : `${fmtMt(combinedDelta, true)} (${combinedPct >= 0 ? '+' : ''}${combinedPct.toFixed(1)}%)`}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-xs shrink-0">
                      {quarterQuotaSummary && Math.abs(combinedDelta) >= 100 && (
                        <span className="hidden md:inline font-mono text-gray-600">
                          FTA: <strong className={ftaDelta >= 0 ? 'text-emerald-700' : 'text-red-700'}>{fmtMt(ftaDelta, true)}</strong>
                          {' • '}
                          Non-FTA: <strong className={nonFtaDelta >= 0 ? 'text-emerald-700' : 'text-red-700'}>{fmtMt(nonFtaDelta, true)}</strong>
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded bg-white/80 border border-gray-200 text-gray-700 font-semibold flex items-center gap-1">
                        <span>{showQuotaDetails ? 'Hide' : `${hasDailyRevision || hasQoqDiff ? 'Details' : 'Totals'}`}</span>
                        <ChevronDown size={12} className={`transition-transform ${showQuotaDetails ? 'rotate-180' : ''}`} />
                      </span>
                    </div>
                  </button>

                  {showQuotaDetails && (
                    <div className="px-3 sm:px-5 pb-3.5 pt-2.5 border-t border-gray-200/70 bg-white space-y-3 animate-in fade-in duration-150">
                      {quarterQuotaSummary && (
                        <div className="grid grid-cols-3 gap-1.5 sm:gap-3 text-[10px] sm:text-xs">
                          <div className="p-2 rounded-lg bg-slate-50 border border-slate-200">
                            <div className="text-gray-500 font-semibold">Combined TRQ</div>
                            <div className="font-mono font-bold text-gray-900 mt-0.5">{fmtMt(currCombined)}</div>
                            <div className={`font-mono font-bold mt-0.5 ${combinedDelta >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                              {fmtMt(combinedDelta, true)}
                            </div>
                          </div>
                          <div className="p-2 rounded-lg bg-blue-50/70 border border-blue-200/80">
                            <div className="text-blue-700 font-semibold">FTA Total</div>
                            <div className="font-mono font-bold text-blue-950 mt-0.5">{fmtMt(quarterQuotaSummary.currFta)}</div>
                            <div className={`font-mono font-bold mt-0.5 ${ftaDelta >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                              {fmtMt(ftaDelta, true)}
                            </div>
                          </div>
                          <div className="p-2 rounded-lg bg-red-50/70 border border-red-200/80">
                            <div className="text-red-700 font-semibold">Non-FTA Total</div>
                            <div className="font-mono font-bold text-red-950 mt-0.5">{fmtMt(quarterQuotaSummary.currNonFta)}</div>
                            <div className={`font-mono font-bold mt-0.5 ${nonFtaDelta >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                              {fmtMt(nonFtaDelta, true)}
                            </div>
                          </div>
                        </div>
                      )}

                      {inQuarterQuotaChanges.length > 0 && (
                        <div>
                          <div className="text-[10px] font-bold uppercase tracking-wider text-amber-800 mb-1">
                            Mid-Quarter Total TRQ Revisions ({activeQuarter})
                          </div>
                          <table className="w-full table-fixed text-[10px] sm:text-xs text-left border border-amber-200 rounded-lg overflow-hidden">
                            <thead className="bg-amber-50 text-amber-900 font-semibold">
                              <tr>
                                <th className="px-2 py-1 w-20 sm:w-24">Date</th>
                                <th className="px-1.5 py-1">Commodity</th>
                                <th className="px-1.5 py-1 w-14">Type</th>
                                <th className="px-2 py-1 text-right w-24 sm:w-32">Change</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-amber-100">
                              {inQuarterQuotaChanges.map((qc, i) => (
                                <tr key={i} className="hover:bg-amber-50/40">
                                  <td className="px-2 py-1 font-mono text-gray-500 truncate">{qc.date}</td>
                                  <td className="px-1.5 py-1 font-medium text-gray-900 truncate">{qc.commodity}</td>
                                  <td className="px-1.5 py-1">
                                    <span className={`px-1 py-0.2 rounded text-[9px] font-bold ${qc.type === 'FTA' ? 'bg-blue-50 text-blue-700' : 'bg-red-50 text-red-700'}`}>
                                      {qc.type}
                                    </span>
                                  </td>
                                  <td className={`px-2 py-1 text-right font-mono font-bold whitespace-nowrap ${qc.delta >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                                    {fmtMt(qc.delta, true)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {quarterVsPrevQuotaChanges.length > 0 && quarterQuotaSummary && (
                        <div>
                          <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-800 mb-1">
                            Commodity Quota Changes ({quarterQuotaSummary.currQuarter} vs {quarterQuotaSummary.prevQuarter})
                          </div>
                          <div className="max-h-56 overflow-y-auto custom-scrollbar border border-gray-200 rounded-lg">
                            <table className="w-full table-fixed text-[10px] sm:text-xs text-left">
                              <thead className="bg-gray-50 text-gray-600 font-semibold sticky top-0">
                                <tr>
                                  <th className="px-2 py-1.5">Commodity</th>
                                  <th className="px-1.5 py-1.5 w-14 sm:w-16">Type</th>
                                  <th className="px-1.5 py-1.5 text-right hidden sm:table-cell w-24">{quarterQuotaSummary.prevQuarter} (MT)</th>
                                  <th className="px-1.5 py-1.5 text-right w-20 sm:w-24">{quarterQuotaSummary.currQuarter} (MT)</th>
                                  <th className="px-2 py-1.5 text-right w-24 sm:w-28">Change</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-gray-100">
                                {quarterVsPrevQuotaChanges.map((qc, i) => (
                                  <tr key={i} className="hover:bg-gray-50">
                                    <td className="px-2 py-1 font-medium text-gray-900 truncate">{qc.commodity}</td>
                                    <td className="px-1.5 py-1">
                                      <span className={`px-1 py-0.2 rounded text-[9px] font-bold ${qc.type === 'FTA' ? 'bg-blue-50 text-blue-700' : 'bg-red-50 text-red-700'}`}>
                                        {qc.type}
                                      </span>
                                    </td>
                                    <td className="px-1.5 py-1 text-right font-mono text-gray-500 hidden sm:table-cell">
                                      {new Intl.NumberFormat('en-CA', { maximumFractionDigits: 1 }).format(qc.previousQuota / 1000)}
                                    </td>
                                    <td className="px-1.5 py-1 text-right font-mono text-gray-800">
                                      {new Intl.NumberFormat('en-CA', { maximumFractionDigits: 1 }).format(qc.newQuota / 1000)}
                                    </td>
                                    <td className={`px-2 py-1 text-right font-mono font-bold whitespace-nowrap ${qc.delta >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                                      {fmtMt(qc.delta, true)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Commodity Selector Panel */}
            <div className="bg-white rounded-xl shadow-xs border border-gray-200 p-3 sm:p-6">
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 sm:gap-4">
                <div>
                  <h3 className="text-sm sm:text-lg font-bold text-gray-900 tracking-tight">Commodity Performance Analyzer</h3>
                  <p className="text-[10px] sm:text-xs text-gray-500 mt-0.5">Inspect utilization metrics and remaining quota pool capacity by commodity and country.</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full xl:w-auto shrink-0">
                  <div className="w-full sm:w-64">
                    <label htmlFor="commodity-select" className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-0.5">Commodity</label>
                    <select 
                      id="commodity-select"
                      value={currentSelectedId || ''} 
                      onChange={(e) => {
                        setSelectedCommodityId(e.target.value);
                        setSelectedCountry('All');
                      }}
                      className="w-full bg-gray-50 border border-gray-300 rounded-lg text-xs sm:text-sm px-2.5 py-1.5 sm:py-2 font-semibold text-gray-800 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all cursor-pointer shadow-2xs select-btn truncate"
                    >
                      {data.map(item => (
                        <option key={item.id} value={item.id}>{item.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="w-full sm:w-44">
                    <label htmlFor="country-select" className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-0.5">Country Filter</label>
                    <select 
                      id="country-select"
                      value={selectedCountry} 
                      onChange={(e) => setSelectedCountry(e.target.value)}
                      className="w-full bg-gray-50 border border-gray-300 rounded-lg text-xs sm:text-sm px-2.5 py-1.5 sm:py-2 font-semibold text-gray-800 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all cursor-pointer shadow-2xs select-btn truncate"
                    >
                      <option value="All">All Countries</option>
                      {availableCountries.map(countryName => (
                        <option key={countryName} value={countryName}>{countryName}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {selectedCommodity && (
                <div className="grid grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-6 mt-3 sm:mt-6 border-t border-gray-100 pt-3 sm:pt-6 animate-in fade-in duration-300">
                  {/* Card 1: FTA (Mobile Col 1 - Priority) */}
                  <div className="bg-blue-50/60 rounded-xl border border-blue-200/80 p-2.5 sm:p-5 flex flex-col justify-between shadow-2xs">
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-[10px] sm:text-xs font-bold text-blue-700 uppercase tracking-wider flex items-center gap-1">
                          <Globe size={11} className="shrink-0" />
                          <span>FTA</span>
                        </span>
                        <span className="text-[9px] sm:text-[10px] font-bold text-blue-800 bg-blue-100/90 px-1.5 py-0.2 rounded">{selectedCommodity.fta.utilization.toFixed(1)}%</span>
                      </div>
                      <div className="text-base sm:text-2xl font-black text-blue-900 font-mono">
                        {new Intl.NumberFormat('en-CA', { maximumFractionDigits: 1 }).format(selectedCommodity.fta.allocation / 1000)} MT
                      </div>
                      <p className="text-[9px] sm:text-[11px] text-blue-700 font-medium truncate mt-0.5">
                        Alloc of {new Intl.NumberFormat('en-CA', { maximumFractionDigits: 0 }).format(selectedCommodity.fta.quota / 1000)} MT
                      </p>
                    </div>
                    <div className="mt-2 sm:mt-4">
                      <div className="w-full bg-blue-200/60 rounded-full h-1.5 sm:h-2">
                        <div 
                          className="bg-blue-600 h-1.5 sm:h-2 rounded-full transition-all duration-300" 
                          style={{ width: `${Math.min(100, selectedCommodity.fta.utilization)}%` }} 
                        />
                      </div>
                    </div>
                  </div>

                  {/* Card 2: Non-FTA (Mobile Col 2 - Priority) */}
                  <div className="bg-red-50/60 rounded-xl border border-red-200/80 p-2.5 sm:p-5 flex flex-col justify-between shadow-2xs">
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-[10px] sm:text-xs font-bold text-red-700 uppercase tracking-wider flex items-center gap-1">
                          <ShieldAlert size={11} className="shrink-0" />
                          <span>Non-FTA</span>
                        </span>
                        <span className="text-[9px] sm:text-[10px] font-bold text-red-800 bg-red-100/90 px-1.5 py-0.2 rounded">{selectedCommodity.nonFta.utilization.toFixed(1)}%</span>
                      </div>
                      <div className="text-base sm:text-2xl font-black text-red-900 font-mono">
                        {new Intl.NumberFormat('en-CA', { maximumFractionDigits: 1 }).format(selectedCommodity.nonFta.allocation / 1000)} MT
                      </div>
                      <p className="text-[9px] sm:text-[11px] text-red-700 font-medium truncate mt-0.5">
                        Alloc of {new Intl.NumberFormat('en-CA', { maximumFractionDigits: 0 }).format(selectedCommodity.nonFta.quota / 1000)} MT
                      </p>
                    </div>
                    <div className="mt-2 sm:mt-4">
                      <div className="w-full bg-red-200/60 rounded-full h-1.5 sm:h-2">
                        <div 
                          className="bg-red-500 h-1.5 sm:h-2 rounded-full transition-all duration-300" 
                          style={{ width: `${Math.min(100, selectedCommodity.nonFta.utilization)}%` }} 
                        />
                      </div>
                    </div>
                  </div>

                  {/* Card 3: Quota Room Remaining (Full width on mobile, 3rd column on desktop) */}
                  <div className="col-span-2 lg:col-span-1 bg-indigo-50/50 rounded-xl border border-indigo-100 p-2.5 sm:p-5 flex flex-col justify-between shadow-2xs">
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-[10px] sm:text-xs font-bold text-indigo-700 uppercase tracking-wider">Remaining Room</span>
                        <span className="text-[9px] sm:text-[10px] font-bold text-indigo-600 bg-indigo-100/80 px-1.5 py-0.2 rounded">Available</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 sm:gap-4 mt-1">
                        <div>
                          <p className="text-[9px] sm:text-[10px] text-gray-500 uppercase font-semibold">FTA Room</p>
                          <div className="text-sm sm:text-lg font-black text-indigo-950 font-mono">
                            {new Intl.NumberFormat('en-CA', { maximumFractionDigits: 1 }).format(Math.max(0, selectedCommodity.fta.quota - selectedCommodity.fta.allocation) / 1000)} MT
                          </div>
                        </div>
                        <div className="border-l border-indigo-100 pl-2 sm:pl-4">
                          <p className="text-[9px] sm:text-[10px] text-gray-500 uppercase font-semibold">Non-FTA Room</p>
                          <div className="text-sm sm:text-lg font-black text-indigo-950 font-mono">
                            {new Intl.NumberFormat('en-CA', { maximumFractionDigits: 1 }).format(Math.max(0, selectedCommodity.nonFta.quota - selectedCommodity.nonFta.allocation) / 1000)} MT
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="mt-2 sm:mt-4 text-[9px] sm:text-[10px] text-indigo-600 font-medium flex items-center gap-1">
                      <Clock size={10} /> 
                      <span className="truncate">
                        {quarterTitle || (
                          activeQuarter === 'Y2Q3'
                            ? 'Dec 30, 2026 – Mar 29, 2027 Term'
                            : activeQuarter === 'Y2Q2'
                              ? 'Sep 30 – Dec 29, 2026 Term'
                              : 'Y2 Q1 Term'
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Side-by-side Visuals with Movement Graphs */}
            <div className="space-y-6">
              {selectedCommodity && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <CommodityHistoryChart 
                    commodityName={selectedCommodity.name} 
                    historyData={selectedCommodityFtaHistory} 
                    type="FTA"
                  />
                  <CommodityHistoryChart 
                    commodityName={selectedCommodity.name} 
                    historyData={selectedCommodityNonFtaHistory} 
                    type="Non-FTA"
                  />
                </div>
              )}
              {/* Collapsible Cross-commodity reference */}
              <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
                <details className="group">
                  <summary className="text-xs font-bold text-gray-500 hover:text-gray-800 cursor-pointer flex items-center justify-between outline-none">
                    <span>Show Global Commodity Utilization Rates Comparison Chart (%)</span>
                    <ChevronRight size={14} className="transform group-open:rotate-90 transition-transform" />
                  </summary>
                  <div className="mt-4">
                    <ComparisonChart data={data} />
                  </div>
                </details>
              </div>
            </div>

            {/* AI Intelligence and Historical Logs Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Gemini Intelligence */}
              <div className="bg-slate-900 rounded-xl p-6 text-white shadow-lg flex flex-col h-full justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <BrainCircuit className="text-indigo-400" />
                    <h3 className="text-lg font-semibold">Gemini Intelligence</h3>
                  </div>
                  {!report ? (
                    <div className="space-y-4">
                      <p className="text-xs text-slate-300">Run a complete comparative analysis of your active trade quotas. Gemini will evaluate disparities, analyze historical thresholds, and generate localized reports instantly.</p>
                      <button onClick={handleGenerateReport} disabled={loadingReport} className="w-full bg-indigo-600 text-white py-3 rounded-lg font-semibold hover:bg-indigo-500 transition-all flex items-center justify-center gap-2 shadow-sm">
                        {loadingReport ? <RefreshCcw className="animate-spin" size={18} /> : <FileText size={18} />} 
                        {loadingReport ? 'Generating Insights...' : 'Generate Analysis Report'}
                      </button>
                    </div>
                  ) : (
                    <div className="mt-2 text-left relative">
                      <div className="overflow-y-auto custom-scrollbar bg-white/5 rounded-lg p-5 text-xs leading-relaxed text-slate-300 max-h-[350px] border border-white/10">
                        <div className="prose prose-invert prose-xs">
                          <ReactMarkdown>{report}</ReactMarkdown>
                        </div>
                      </div>
                      <button onClick={() => setReport(null)} className="absolute top-2 right-2 p-1.5 hover:bg-white/10 rounded-full text-slate-400 hover:text-white transition-colors" title="Clear analysis">
                        <X size={14} />
                      </button>
                    </div>
                  )}
                </div>
                <div className="mt-6 pt-4 border-t border-white/10">
                   <p className="text-[10px] text-slate-500 italic text-center">AI analysis compares usage gaps and predicts potential cap risks based on historical trajectory.</p>
                </div>
              </div>

              {/* Historical Movements Log */}
              <div className="bg-white rounded-xl shadow-xs border border-gray-200 overflow-hidden flex flex-col">
                <div className="px-3 sm:px-6 py-2.5 sm:py-4 border-b border-gray-100 bg-indigo-50 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-bold text-gray-900 text-xs sm:text-base">
                    <CalendarDays className="text-indigo-600 shrink-0" size={16} />
                    <h3 className="truncate">Movements &amp; Beginning Numbers (±200MT)</h3>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setIsCloudSyncOpen(true)}
                      className="px-2 py-0.5 sm:px-2.5 sm:py-1 bg-white hover:bg-indigo-100/70 border border-indigo-200 text-indigo-700 text-[11px] sm:text-xs font-semibold rounded-lg flex items-center gap-1 transition-colors shadow-2xs cursor-pointer"
                      title="Direct links and sync settings for any computer"
                    >
                      <Cloud size={12} className="text-indigo-600 shrink-0" />
                      <span>Links</span>
                    </button>
                    <span className="text-[9px] sm:text-[10px] text-indigo-500 font-bold uppercase tracking-wider hidden sm:inline">
                      {activeQuarter === 'Y2Q3'
                        ? 'Dec 14, 2026 – Mar 29, 2027'
                        : activeQuarter === 'Y2Q2'
                          ? 'Sep 15 – Dec 29, 2026'
                          : 'Jun 28 – Sep 29, 2026'}
                    </span>
                  </div>
                </div>

                {/* Filter Sub-Bar: Beginning Numbers vs Daily Shifts */}
                <div className="px-3 sm:px-6 py-2 bg-gray-50/80 border-b border-gray-100 flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1 text-[11px] sm:text-xs">
                    <button
                      onClick={() => setMovementFilter('all')}
                      className={`px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md font-medium transition-all cursor-pointer ${
                        movementFilter === 'all' 
                          ? 'bg-indigo-600 text-white shadow-2xs' 
                          : 'text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      All ({movementCounts.total})
                    </button>
                    <button
                      onClick={() => setMovementFilter('beginning')}
                      className={`px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md font-medium transition-all flex items-center gap-1 cursor-pointer ${
                        movementFilter === 'beginning' 
                          ? 'bg-purple-700 text-white shadow-2xs' 
                          : 'text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-purple-400"></span>
                      Beginning ({movementCounts.beginning})
                    </button>
                    <button
                      onClick={() => setMovementFilter('daily')}
                      className={`px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md font-medium transition-all cursor-pointer ${
                        movementFilter === 'daily' 
                          ? 'bg-indigo-600 text-white shadow-2xs' 
                          : 'text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      Daily ({movementCounts.daily})
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[9px] sm:text-[10px] font-mono text-purple-800 bg-purple-100/80 border border-purple-200 px-1.5 py-0.5 rounded">
                      {openingLogDate
                        ? `Opening (${openingLogDate}): ${movementCounts.beginning} logged`
                        : `Opening: ${movementCounts.beginning} logged`}
                    </span>
                    <span className="text-[9px] sm:text-[10px] text-gray-500 font-mono hidden sm:inline">
                      Threshold: ±200 MT
                    </span>
                  </div>
                </div>

                <div className="max-h-[380px] overflow-y-auto custom-scrollbar divide-y divide-gray-100">
                  {Object.keys(groupedMovements).length > 0 ? (Object.entries(groupedMovements) as [string, VolumeDelta[]][]).map(([commodity, movements]) => (
                    <div key={commodity} className="p-2.5 sm:p-4 first:pt-3">
                       <div className="font-bold text-xs text-gray-800 flex items-center justify-between mb-1.5">
                          <span className="truncate pr-2">{commodity}</span>
                          <span className="text-[9px] sm:text-[10px] text-gray-400 font-normal shrink-0">{movements.length} Record(s)</span>
                       </div>
                       <table className="w-full table-fixed text-[10px] sm:text-[11px] text-left">
                         <tbody>
                           {movements.map((m, idx) => (
                             <tr key={idx} className={`hover:bg-gray-50/50 ${m.isBeginningNumber ? 'bg-purple-50/20' : ''}`}>
                               <td className="py-1 text-gray-500 font-mono w-18 sm:w-24 shrink-0 text-[9px] sm:text-[10px] truncate">{m.date}</td>
                               <td className="px-1 py-1 w-10 sm:w-14">
                                  <span className={`px-1 py-0.2 rounded text-[8px] font-bold ${m.type === 'FTA' ? 'bg-blue-50 text-blue-600 border border-blue-100' : 'bg-red-50 text-red-600 border border-red-100'}`}>{m.type}</span>
                               </td>
                               <td className="px-1 py-1 text-gray-700 truncate">
                                 <div className="flex items-center gap-1 min-w-0 truncate">
                                   <span className="truncate">{m.country}</span>
                                   {m.isBeginningNumber && (
                                     <span className="px-1 py-0.2 rounded text-[7px] sm:text-[8px] font-bold bg-purple-100 text-purple-800 border border-purple-200 shrink-0">
                                       Opening
                                     </span>
                                   )}
                                 </div>
                               </td>
                               <td className={`px-1 py-1 text-right font-mono font-bold whitespace-nowrap w-20 sm:w-28 ${m.isBeginningNumber ? 'text-purple-700' : (m.delta >= 0 ? 'text-green-600' : 'text-red-600')}`}>
                                  {m.delta >= 0 ? '+' : ''}{new Intl.NumberFormat('en-CA', { maximumFractionDigits: 1 }).format(m.delta / 1000)} MT
                                </td>
                             </tr>
                           ))}
                         </tbody>
                       </table>
                    </div>
                  )) : (
                    <div className="p-8 text-center text-gray-400 text-xs italic">
                      {movementFilter === 'beginning' 
                        ? 'No beginning numbers recorded yet. They are captured automatically on Day 1.'
                        : 'No major movements recorded matching the current filter.'}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Official Source Links */}
            <div className="pt-4 sm:pt-8 border-t border-gray-200">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3 sm:p-6 bg-white rounded-xl border border-gray-200 shadow-xs">
                <div className="flex items-center gap-2 sm:gap-3">
                  <div className="p-1.5 sm:p-2 bg-gray-100 rounded-full text-gray-500 shrink-0"><Activity size={16} /></div>
                  <div className="min-w-0">
                    <h4 className="text-xs sm:text-sm font-bold text-gray-900 truncate">Official Data Sources &amp; Quarter 3 Hub</h4>
                    <p className="text-[9px] sm:text-[10px] text-gray-500 truncate">Global Affairs Canada &bull; Export and Import Controls System (EICS)</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  <a 
                    href={FTA_Y2Q3_URL} 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className={`flex-1 sm:flex-initial px-2.5 py-1.5 text-xs font-semibold rounded-lg border flex items-center justify-center gap-1.5 transition-all ${
                      isY2Q3Live 
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100' 
                        : 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100'
                    }`}
                  >
                    <span>FTA (WTO-Y2Q3) Report</span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded font-bold bg-white/70">
                      {isY2Q3Live ? 'Live' : 'Opening Tonight'}
                    </span>
                    <ExternalLink size={12} />
                  </a>
                  <a 
                    href={NFTA_Y2Q3_URL} 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className={`px-3 py-2 text-xs font-semibold rounded-lg border flex items-center gap-2 transition-all ${
                      isY2Q3Live 
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100' 
                        : 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100'
                    }`}
                  >
                    <span>Non-FTA (WTO-Y2Q3) Report</span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded font-bold bg-white/70">
                      {isY2Q3Live ? 'Live' : 'Opening Tonight'}
                    </span>
                    <ExternalLink size={12} />
                  </a>
                  <a 
                    href={FTA_Y2Q2_URL} 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="px-3 py-2 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 flex items-center gap-2 transition-all"
                  >
                    <span>Y2Q2 FTA</span>
                    <ExternalLink size={12} />
                  </a>
                  <a 
                    href={NFTA_Y2Q2_URL} 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="px-3 py-2 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 flex items-center gap-2 transition-all"
                  >
                    <span>Y2Q2 Non-FTA</span>
                    <ExternalLink size={12} />
                  </a>
                  <a 
                    href={FTA_Y2Q1_URL} 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="px-3 py-2 text-xs font-semibold text-gray-600 bg-gray-50 border border-gray-200 rounded-lg hover:bg-gray-100 flex items-center gap-2 transition-all"
                  >
                    <span>Y2Q1 Archive</span>
                    <ExternalLink size={12} />
                  </a>
                  <a 
                    href="https://www.international.gc.ca/trade-commerce/controls-controles/steel-acier/trq_data-donnees_tarifaires.aspx?lang=eng" 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="px-3 py-2 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 flex items-center gap-2 transition-all"
                  >
                    <span>GAC Steel TRQ Hub</span>
                    <ExternalLink size={12} />
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'analysis' && (
          <CommodityTable
            data={data}
            onJump={jumpToCountryAnalysis}
            quotaChangesByCommodity={quotaChangesByCommodity}
            comparisonLabel={quarterQuotaSummary ? `${quarterQuotaSummary.currQuarter} vs ${quarterQuotaSummary.prevQuarter}` : null}
          />
        )}
      </main>

      {/* Universal Cloud Sync & Links Modal */}
      <CloudSyncModal
        isOpen={isCloudSyncOpen}
        onClose={() => setIsCloudSyncOpen(false)}
        activeQuarter={activeQuarter}
        syncStatus={syncStatus}
        onTriggerSync={triggerManualSync}
        onExportLocalBackup={handleExportLocalBackup}
        onImportBackup={handleImportBackup}
      />
    </div>
  );
}