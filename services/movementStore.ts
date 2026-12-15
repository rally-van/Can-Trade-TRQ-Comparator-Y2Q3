import fs from 'fs';
import path from 'path';
import { VolumeDelta, QuarterId, QuotaDelta } from '../types';
import { ACCUMULATED_CHANGES as HISTORICAL_CHANGES } from '../accumulatedMovements';
import { ACCUMULATED_CHANGES_Y2Q2 as Y2Q2_INITIAL_CHANGES } from '../accumulatedMovements_y2q2';
import { ACCUMULATED_CHANGES_Y2Q3 as Y2Q3_INITIAL_CHANGES } from '../accumulatedMovements_y2q3';

export interface QuarterMovementStore {
  baselines: Record<string, Record<string, number>>;
  beginningNumbers: VolumeDelta[];
  movements: VolumeDelta[];
  quotaBaselines?: Record<string, Record<string, number>>;
  quotaChanges?: QuotaDelta[];
}

export interface GlobalMovementData {
  version: number;
  lastUpdated: string;
  quarters: {
    Y2Q1: QuarterMovementStore;
    Y2Q2: QuarterMovementStore;
    Y2Q3: QuarterMovementStore;
  };
}

const DATA_DIR = path.join(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'trq_movements.json');
const TMP_FILE = path.join('/tmp', 'trq_movements.json');

// In-memory fallback
let memoryStore: GlobalMovementData | null = null;

function getInitialStore(): GlobalMovementData {
  return {
    version: 1,
    lastUpdated: new Date().toISOString(),
    quarters: {
      Y2Q1: {
        baselines: {},
        beginningNumbers: [],
        movements: [...HISTORICAL_CHANGES],
        quotaBaselines: {},
        quotaChanges: []
      },
      Y2Q2: {
        baselines: {},
        beginningNumbers: [],
        movements: [...Y2Q2_INITIAL_CHANGES],
        quotaBaselines: {},
        quotaChanges: []
      },
      Y2Q3: {
        baselines: {},
        beginningNumbers: [],
        movements: [...Y2Q3_INITIAL_CHANGES],
        quotaBaselines: {},
        quotaChanges: []
      }
    }
  };
}

export function loadMovementStore(): GlobalMovementData {
  if (memoryStore) {
    return memoryStore;
  }

  try {
    const fileToRead = fs.existsSync(TMP_FILE) && !fs.existsSync(DATA_FILE)
      ? TMP_FILE
      : DATA_FILE;

    if (fs.existsSync(fileToRead)) {
      const raw = fs.readFileSync(fileToRead, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && parsed.quarters) {
        if (!parsed.quarters.Y2Q3) {
          parsed.quarters.Y2Q3 = {
            baselines: {},
            beginningNumbers: [],
            movements: [...Y2Q3_INITIAL_CHANGES],
            quotaBaselines: {},
            quotaChanges: []
          };
        }

        // Clean up any historical beginning numbers mixed into movements
        (['Y2Q1', 'Y2Q2', 'Y2Q3'] as QuarterId[]).forEach((qKey) => {
          const q = parsed.quarters[qKey];
          if (q) {
            if (!q.quotaBaselines) q.quotaBaselines = {};
            if (!q.quotaChanges) q.quotaChanges = [];

            // If movements contain beginning numbers, extract them
            const actualMovements: VolumeDelta[] = [];
            const begList = q.beginningNumbers || [];
            const begKeys = new Set(begList.map((b: VolumeDelta) => `${b.date}|${b.commodity}|${b.type}|${b.country}`));
            
            (q.movements || []).forEach((m: VolumeDelta) => {
              if (m.isBeginningNumber) {
                const k = `${m.date}|${m.commodity}|${m.type}|${m.country}`;
                if (!begKeys.has(k)) {
                  begKeys.add(k);
                  begList.push(m);
                }
              } else {
                actualMovements.push(m);
              }
            });

            // Ensure Y2Q2 has initial accumulated movements
            if (qKey === 'Y2Q2' && actualMovements.length === 0 && Y2Q2_INITIAL_CHANGES.length > 0) {
              actualMovements.push(...Y2Q2_INITIAL_CHANGES);
            }

            q.beginningNumbers = begList;
            q.movements = actualMovements;
          }
        });

        memoryStore = parsed;
        return memoryStore!;
      }
    }
  } catch (err) {
    console.warn('[MovementStore] Could not read trq_movements.json from disk, using initial store:', err);
  }

  memoryStore = getInitialStore();
  persistMovementStore(memoryStore);
  return memoryStore;
}

export function persistMovementStore(data: GlobalMovementData): boolean {
  memoryStore = data;
  data.lastUpdated = new Date().toISOString();

  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
    return true;
  } catch (err) {
    // If running in readonly environment like Vercel serverless /tmp
    try {
      const tmpFile = path.join('/tmp', 'trq_movements.json');
      fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf-8');
      return true;
    } catch (tmpErr) {
      console.warn('[MovementStore] Could not write to disk, saved in memory only:', tmpErr);
      return false;
    }
  }
}

/**
 * Calculates beginning numbers from the initial opening baseline snapshot.
 * When the website starts monitoring or the first posting arrives,
 * any country with allocation >= threshold (or > 0) is captured as a Beginning Number (Opening Allocation).
 */
export function extractBeginningNumbers(
  snapshot: Record<string, number>,
  dateKey: string,
  thresholdKGM: number = 200000 // 200 MT
): VolumeDelta[] {
  const beginningList: VolumeDelta[] = [];

  for (const [key, val] of Object.entries(snapshot)) {
    if (val <= 0) continue;
    const parts = key.split('|');
    if (parts.length < 3) continue;

    const [commodity, typeStr, country] = parts;
    if (country === 'Total' || country.includes('Pool') || country.includes('Alloc')) {
      continue;
    }

    const type = typeStr === 'FTA' ? 'FTA' : 'Non-FTA';

    if (val >= thresholdKGM) {
      beginningList.push({
        date: dateKey,
        commodity,
        country,
        type,
        delta: val,
        isBeginningNumber: true,
        initialVolume: val
      });
    }
  }

  return beginningList;
}

/**
 * Saves or updates baselines, beginning numbers, and movements for a quarter
 */
export function recordQuarterData(
  quarter: QuarterId,
  dateKey: string,
  snapshot: Record<string, number>,
  additionalMovements?: VolumeDelta[],
  customBeginningNumbers?: VolumeDelta[],
  quotaSnapshot?: Record<string, number>,
  customQuotaChanges?: QuotaDelta[]
): GlobalMovementData {
  const store = loadMovementStore();
  const qStore = store.quarters[quarter] || {
    baselines: {},
    beginningNumbers: [],
    movements: [],
    quotaBaselines: {},
    quotaChanges: []
  };
  if (!qStore.quotaBaselines) qStore.quotaBaselines = {};
  if (!qStore.quotaChanges) qStore.quotaChanges = [];

  // 1. Save or update baseline for this date
  const isFirstDateForQuarter = Object.keys(qStore.baselines).length === 0;
  if (Object.keys(snapshot).length > 0) {
    qStore.baselines[dateKey] = snapshot;
  }

  // 2. If it's the very first baseline date or beginning numbers provided, capture Beginning Numbers!
  if (customBeginningNumbers && customBeginningNumbers.length > 0) {
    const seen = new Set(qStore.beginningNumbers.map(b => `${b.date}|${b.commodity}|${b.type}|${b.country}`));
    for (const b of customBeginningNumbers) {
      const k = `${b.date}|${b.commodity}|${b.type}|${b.country}`;
      if (!seen.has(k)) {
        seen.add(k);
        qStore.beginningNumbers.push(b);
      }
    }
  } else if (isFirstDateForQuarter || qStore.beginningNumbers.length === 0) {
    const computedBeginning = extractBeginningNumbers(snapshot, dateKey);
    const seen = new Set(qStore.beginningNumbers.map(b => `${b.date}|${b.commodity}|${b.type}|${b.country}`));
    for (const b of computedBeginning) {
      const k = `${b.date}|${b.commodity}|${b.type}|${b.country}`;
      if (!seen.has(k)) {
        seen.add(k);
        qStore.beginningNumbers.push(b);
      }
    }
  }

  // 3. Merge additional movements (only actual daily movements, never beginning numbers)
  if (additionalMovements && additionalMovements.length > 0) {
    const seen = new Set(qStore.movements.map(m => `${m.date}|${m.commodity}|${m.type}|${m.country}`));
    for (const m of additionalMovements) {
      if (m.isBeginningNumber) continue;
      const k = `${m.date}|${m.commodity}|${m.type}|${m.country}`;
      if (!seen.has(k)) {
        seen.add(k);
        qStore.movements.push(m);
      }
    }
  }

  // 4. Automatically compute and record daily movements from consecutive baseline dates
  const baselineDates = Object.keys(qStore.baselines).sort();
  if (baselineDates.length > 1) {
    const seen = new Set(qStore.movements.map(m => `${m.date}|${m.commodity}|${m.type}|${m.country}`));
    for (let i = 0; i < baselineDates.length - 1; i++) {
      const prevDate = baselineDates[i];
      const currDate = baselineDates[i + 1];
      const prevSnap = qStore.baselines[prevDate] || {};
      const currSnap = qStore.baselines[currDate] || {};
      const allKeys = new Set([...Object.keys(prevSnap), ...Object.keys(currSnap)]);

      for (const k of allKeys) {
        const pVal = prevSnap[k] || 0;
        const cVal = currSnap[k] || 0;
        const delta = cVal - pVal;
        if (Math.abs(delta) >= 200000) { // 200 MT
          const parts = k.split('|');
          if (parts.length >= 3) {
            const commodity = parts[0];
            const type = parts[1] === 'FTA' ? 'FTA' : 'Non-FTA';
            const country = parts[2] === 'Total' ? 'Total Pool' : parts[2];
            const moveKey = `${currDate}|${commodity}|${type}|${country}`;
            if (!seen.has(moveKey)) {
              seen.add(moveKey);
              qStore.movements.push({
                date: currDate,
                commodity,
                country,
                type,
                delta,
                isBeginningNumber: false
              });
            }
          }
        }
      }
    }
  }

  // 5. Track Total TRQ Max Quota snapshots & changes across dates
  if (quotaSnapshot && Object.keys(quotaSnapshot).length > 0) {
    qStore.quotaBaselines[dateKey] = quotaSnapshot;
  }

  if (customQuotaChanges && customQuotaChanges.length > 0) {
    const seenQ = new Set(qStore.quotaChanges.map(qc => `${qc.date}|${qc.commodity}|${qc.type}`));
    for (const qc of customQuotaChanges) {
      const qKey = `${qc.date}|${qc.commodity}|${qc.type}`;
      if (!seenQ.has(qKey)) {
        seenQ.add(qKey);
        qStore.quotaChanges.push(qc);
      }
    }
  }

  const quotaDates = Object.keys(qStore.quotaBaselines).sort();
  if (quotaDates.length > 1) {
    const seenQ = new Set(qStore.quotaChanges.map(qc => `${qc.date}|${qc.commodity}|${qc.type}`));
    for (let i = 0; i < quotaDates.length - 1; i++) {
      const prevDate = quotaDates[i];
      const currDate = quotaDates[i + 1];
      const prevQ = qStore.quotaBaselines[prevDate] || {};
      const currQ = qStore.quotaBaselines[currDate] || {};
      const allQKeys = new Set([...Object.keys(prevQ), ...Object.keys(currQ)]);

      for (const k of allQKeys) {
        const prevVal = prevQ[k] ?? 0;
        const currVal = currQ[k] ?? 0;
        const delta = currVal - prevVal;
        if (Math.abs(delta) >= 100) { // >= 0.1 MT quota qty change
          const parts = k.split('|');
          if (parts.length >= 2) {
            const commodity = parts[0];
            const type = parts[1] === 'FTA' ? 'FTA' : 'Non-FTA';
            const qKey = `${currDate}|${commodity}|${type}`;
            if (!seenQ.has(qKey)) {
              seenQ.add(qKey);
              const percentChange = prevVal > 0 ? (delta / prevVal) * 100 : (currVal > 0 ? 100 : 0);
              qStore.quotaChanges.push({
                date: currDate,
                commodity,
                type,
                previousQuota: prevVal,
                newQuota: currVal,
                delta,
                percentChange,
                comparisonMode: 'daily'
              });
            }
          }
        }
      }
    }
  }

  store.quarters[quarter] = qStore;
  persistMovementStore(store);
  return store;
}

/**
 * Converts movements, beginning numbers, and total TRQ quota changes into a CSV string
 */
export function generateMovementsCSV(quarter: QuarterId): string {
  const store = loadMovementStore();
  const qStore = store.quarters[quarter];
  if (!qStore) return 'Date,Quarter,Commodity,Type,Country,Delta_MT,Record_Type\n';

  const rows = [
    'Date,Quarter,Commodity,Type,Country,Delta_MT,Record_Type'
  ];

  // Beginning Numbers
  for (const b of qStore.beginningNumbers) {
    const deltaMt = (b.delta / 1000).toFixed(1);
    rows.push(`"${b.date}","${quarter}","${b.commodity}","${b.type}","${b.country}","+${deltaMt}","Beginning Number (Opening Allocation)"`);
  }

  // Movements
  for (const m of qStore.movements) {
    const prefix = m.delta >= 0 ? '+' : '';
    const deltaMt = (m.delta / 1000).toFixed(1);
    const typeLabel = m.isBeginningNumber ? 'Beginning Number' : 'Daily Movement';
    rows.push(`"${m.date}","${quarter}","${m.commodity}","${m.type}","${m.country}","${prefix}${deltaMt}","${typeLabel}"`);
  }

  // Total TRQ Quota Qty Changes
  for (const qc of (qStore.quotaChanges || [])) {
    const prefix = qc.delta >= 0 ? '+' : '';
    const deltaMt = (qc.delta / 1000).toFixed(1);
    const prevMt = (qc.previousQuota / 1000).toFixed(1);
    const newMt = (qc.newQuota / 1000).toFixed(1);
    rows.push(`"${qc.date}","${quarter}","${qc.commodity}","${qc.type}","Total Max Quota (${prevMt} -> ${newMt} MT)","${prefix}${deltaMt}","Total TRQ Quota Change"`);
  }

  return rows.join('\n');
}
