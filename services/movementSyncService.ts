import { VolumeDelta, CommodityData, MovementsApiResponse, QuarterId, QuotaDelta } from '../types';

/**
 * Fetches server-persisted movements, baselines, beginning numbers, and quota baselines.
 * This ensures that when the user switches to any PC or mobile device,
 * all movement history and opening baselines are instantly loaded.
 */
export async function fetchServerMovements(quarter: QuarterId): Promise<MovementsApiResponse | null> {
  try {
    const res = await fetch(`/api/movements?quarter=${quarter}`, {
      headers: {
        'Accept': 'application/json'
      },
      cache: 'no-store'
    });

    if (!res.ok) {
      console.warn(`[SyncService] Failed to load server movements (HTTP ${res.status})`);
      return null;
    }

    const data: MovementsApiResponse = await res.json();
    return data;
  } catch (err) {
    console.warn('[SyncService] Could not reach /api/movements endpoint:', err);
    return null;
  }
}

/**
 * Persists baseline snapshots, beginning numbers, calculated movements, and total TRQ quota baselines to the server.
 */
export async function syncMovementDataToServer(
  quarter: QuarterId,
  dateKey: string,
  snapshot: Record<string, number>,
  movements: VolumeDelta[],
  beginningNumbers: VolumeDelta[],
  quotaSnapshot?: Record<string, number>,
  quotaChanges?: QuotaDelta[]
): Promise<boolean> {
  try {
    const res = await fetch('/api/movements', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        quarter,
        dateKey,
        snapshot,
        movements,
        beginningNumbers,
        quotaSnapshot,
        quotaChanges
      })
    });

    return res.ok;
  } catch (err) {
    console.warn('[SyncService] Failed to persist data to server:', err);
    return false;
  }
}

/**
 * Compares two Total TRQ Max Quota snapshots (keyed as `${commodity}|FTA` or `${commodity}|Non-FTA`)
 * and returns every commodity/type whose maximum quota changed by >= 100 KGM (0.1 MT).
 */
export function calculateQuotaDeltas(
  prevQuotas: Record<string, number>,
  currQuotas: Record<string, number>,
  dateKey: string,
  comparisonMode: 'daily' | 'quarter_vs_prev' = 'daily'
): QuotaDelta[] {
  const changes: QuotaDelta[] = [];
  const allKeys = new Set([...Object.keys(prevQuotas), ...Object.keys(currQuotas)]);

  allKeys.forEach(k => {
    const prevVal = prevQuotas[k] ?? 0;
    const currVal = currQuotas[k] ?? 0;
    const delta = currVal - prevVal;
    if (Math.abs(delta) >= 100) {
      const parts = k.split('|');
      if (parts.length >= 2) {
        const commodity = parts[0];
        const type = parts[1] === 'FTA' ? 'FTA' : 'Non-FTA';
        const percentChange = prevVal > 0 ? (delta / prevVal) * 100 : (currVal > 0 ? 100 : 0);
        changes.push({
          date: dateKey,
          commodity,
          type,
          previousQuota: prevVal,
          newQuota: currVal,
          delta,
          percentChange,
          comparisonMode
        });
      }
    }
  });

  return changes;
}

/**
 * Extracts beginning numbers (opening allocations) from current commodity data.
 * This captures all beginning numbers >= threshold (default 200MT / 200,000 KGM)
 * when the website starts monitoring a new quota period or initial posting.
 */
export function calculateBeginningNumbers(
  data: CommodityData[],
  dateKey: string,
  thresholdKGM: number = 200000
): VolumeDelta[] {
  const beginningList: VolumeDelta[] = [];

  data.forEach(item => {
    // Exclude general non-steel or excluded
    if (item.id === 'Product Category' || item.name.toLowerCase().includes('product category')) return;

    // FTA Countries
    item.fta.countries?.forEach(c => {
      if (c.allocation >= thresholdKGM && c.country !== 'Total Pool' && !c.country.includes('Pool')) {
        beginningList.push({
          date: dateKey,
          commodity: item.name,
          country: c.country,
          type: 'FTA',
          delta: c.allocation,
          isBeginningNumber: true,
          initialVolume: c.allocation
        });
      }
    });

    // Non-FTA Countries
    item.nonFta.countries?.forEach(c => {
      if (c.allocation >= thresholdKGM && c.country !== 'Total Pool' && !c.country.includes('Pool')) {
        beginningList.push({
          date: dateKey,
          commodity: item.name,
          country: c.country,
          type: 'Non-FTA',
          delta: c.allocation,
          isBeginningNumber: true,
          initialVolume: c.allocation
        });
      }
    });
  });

  return beginningList;
}
