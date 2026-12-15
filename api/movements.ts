import { 
  loadMovementStore, 
  recordQuarterData, 
  generateMovementsCSV 
} from '../services/movementStore';
import { VolumeDelta, QuarterId } from '../types';

function normalizeQuarter(val: string | undefined | null, fallback: QuarterId = 'Y2Q3'): QuarterId {
  const upper = (val || '').toUpperCase();
  if (upper === 'Y2Q1') return 'Y2Q1';
  if (upper === 'Y2Q2') return 'Y2Q2';
  if (upper === 'Y2Q3') return 'Y2Q3';
  return fallback;
}

export default async function handler(reqOrRequest: any, resOrNull?: any) {
  // Check if invoked via Node.js Serverless (req, res)
  if (resOrNull && typeof resOrNull.status === 'function') {
    const req = reqOrRequest;
    const res = resOrNull;
    try {
      const quarter = normalizeQuarter(req.query?.quarter as string, 'Y2Q3');
      const format = req.query?.format as string;
      const isDownload = req.query?.download === 'true' || req.query?.download === '1';

      if (format === 'csv') {
        const csv = generateMovementsCSV(quarter);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="trq_movements_${quarter.toLowerCase()}.csv"`);
        res.setHeader('Access-Control-Allow-Origin', '*');
        return res.status(200).send(csv);
      }

      if (req.method === 'POST') {
        const body = req.body || {};
        const targetQuarter = normalizeQuarter(body.quarter, 'Y2Q3');
        const dateKey: string = body.dateKey || new Date().toISOString().split('T')[0];
        const snapshot: Record<string, number> = body.snapshot || {};
        const movements: VolumeDelta[] = body.movements || [];
        const beginningNumbers: VolumeDelta[] = body.beginningNumbers || [];
        const quotaSnapshot: Record<string, number> | undefined = body.quotaSnapshot;
        const quotaChanges = body.quotaChanges;

        const updatedStore = recordQuarterData(
          targetQuarter,
          dateKey,
          snapshot,
          movements,
          beginningNumbers,
          quotaSnapshot,
          quotaChanges
        );

        const qStore = updatedStore.quarters[targetQuarter];
        return res.status(200).json({
          success: true,
          quarter: targetQuarter,
          lastUpdated: updatedStore.lastUpdated,
          baselinesCount: Object.keys(qStore.baselines).length,
          beginningNumbersCount: qStore.beginningNumbers.length,
          movementsCount: qStore.movements.length,
          quotaChangesCount: (qStore.quotaChanges || []).length,
          data: qStore
        });
      }

      // Default GET
      const store = loadMovementStore();
      const qStore = store.quarters[quarter] || {
        baselines: {},
        beginningNumbers: [],
        movements: [],
        quotaBaselines: {},
        quotaChanges: []
      };

      if (isDownload) {
        res.setHeader('Content-Disposition', `attachment; filename="trq_movements_${quarter.toLowerCase()}.json"`);
      }
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Access-Control-Allow-Origin', '*');
      return res.status(200).json({
        quarter,
        lastUpdated: store.lastUpdated,
        baselines: qStore.baselines,
        beginningNumbers: qStore.beginningNumbers,
        movements: qStore.movements,
        quotaBaselines: qStore.quotaBaselines || {},
        quotaChanges: qStore.quotaChanges || [],
        stats: {
          totalBaselines: Object.keys(qStore.baselines).length,
          totalBeginningRecords: qStore.beginningNumbers.length,
          totalMovements: qStore.movements.length,
          totalQuotaChanges: (qStore.quotaChanges || []).length
        },
        exportLinks: {
          json: `/api/movements?quarter=${quarter}`,
          csv: `/api/movements?quarter=${quarter}&format=csv`
        }
      });
    } catch (err: any) {
      console.error('[API /api/movements] Error in Node handler:', err);
      return res.status(500).json({ error: err.message || 'Server error' });
    }
  }

  // Web Standard Request (Edge / Web API)
  const request: Request = reqOrRequest;
  const rawUrl = request.url || '/api/movements';
  const url = new URL(rawUrl, 'http://localhost');
  const quarter = normalizeQuarter(url.searchParams.get('quarter'), 'Y2Q3');
  const format = url.searchParams.get('format');
  const isDownload = url.searchParams.get('download') === 'true' || url.searchParams.get('download') === '1';

  // 1. Handle CSV Export
  if (format === 'csv') {
    const csvContent = generateMovementsCSV(quarter);
    return new Response(csvContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="trq_movements_${quarter.toLowerCase()}.csv"`,
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Access-Control-Allow-Origin': '*'
      }
    });
  }

  // 2. Handle POST: Save / update baselines & movements
  if (request.method === 'POST') {
    try {
      const body = await request.json();
      const targetQuarter = normalizeQuarter(body.quarter, 'Y2Q3');
      const dateKey: string = body.dateKey || new Date().toISOString().split('T')[0];
      const snapshot: Record<string, number> = body.snapshot || {};
      const movements: VolumeDelta[] = body.movements || [];
      const beginningNumbers: VolumeDelta[] = body.beginningNumbers || [];
      const quotaSnapshot: Record<string, number> | undefined = body.quotaSnapshot;
      const quotaChanges = body.quotaChanges;

      const updatedStore = recordQuarterData(
        targetQuarter,
        dateKey,
        snapshot,
        movements,
        beginningNumbers,
        quotaSnapshot,
        quotaChanges
      );

      const qStore = updatedStore.quarters[targetQuarter];
      return new Response(
        JSON.stringify({
          success: true,
          quarter: targetQuarter,
          lastUpdated: updatedStore.lastUpdated,
          baselinesCount: Object.keys(qStore.baselines).length,
          beginningNumbersCount: qStore.beginningNumbers.length,
          movementsCount: qStore.movements.length,
          quotaChangesCount: (qStore.quotaChanges || []).length,
          data: qStore
        }),
        {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*'
          }
        }
      );
    } catch (err: any) {
      console.error('[API /api/movements] Error saving movement data:', err);
      return new Response(
        JSON.stringify({ error: err.message || 'Failed to save movements' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }
  }

  // 3. Handle GET: Return movements, baselines, beginning numbers, and quota baselines
  try {
    const store = loadMovementStore();
    const qStore = store.quarters[quarter] || {
      baselines: {},
      beginningNumbers: [],
      movements: [],
      quotaBaselines: {},
      quotaChanges: []
    };

    const payload = {
      quarter,
      lastUpdated: store.lastUpdated,
      baselines: qStore.baselines,
      beginningNumbers: qStore.beginningNumbers,
      movements: qStore.movements,
      quotaBaselines: qStore.quotaBaselines || {},
      quotaChanges: qStore.quotaChanges || [],
      stats: {
        totalBaselines: Object.keys(qStore.baselines).length,
        totalBeginningRecords: qStore.beginningNumbers.length,
        totalMovements: qStore.movements.length,
        totalQuotaChanges: (qStore.quotaChanges || []).length
      },
      exportLinks: {
        json: `/api/movements?quarter=${quarter}`,
        csv: `/api/movements?quarter=${quarter}&format=csv`
      }
    };

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-cache, no-store, must-revalidate'
    };

    if (isDownload) {
      headers['Content-Disposition'] = `attachment; filename="trq_movements_${quarter.toLowerCase()}.json"`;
    }

    return new Response(JSON.stringify(payload, null, 2), {
      status: 200,
      headers
    });
  } catch (err: any) {
    console.error('[API /api/movements] Error retrieving movements:', err);
    return new Response(
      JSON.stringify({ error: err.message || 'Failed to load movements' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
