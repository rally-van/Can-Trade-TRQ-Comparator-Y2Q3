import express from "express";
import path from "path";
import { GoogleGenAI } from "@google/genai";
import { 
  loadMovementStore, 
  recordQuarterData, 
  generateMovementsCSV 
} from "./services/movementStore";

import { QuarterId } from "./types";

function normalizeQuarter(input?: string): QuarterId {
  const upper = (input || '').toUpperCase();
  if (upper === 'Y2Q1') return 'Y2Q1';
  if (upper === 'Y2Q2') return 'Y2Q2';
  return 'Y2Q3';
}

function parseOptionalQuarter(input?: string): QuarterId | undefined {
  const upper = (input || '').toUpperCase();
  if (upper === 'Y2Q1' || upper === 'Y2Q2' || upper === 'Y2Q3') {
    return upper;
  }
  return undefined;
}

function isValidReportHtml(text: string): boolean {
  return Boolean(
    text &&
    text.length > 500 &&
    (text.includes('<html') || text.includes('<!doctype') || text.includes('<table'))
  );
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Helper to fetch TRQ data prioritizing Y2Q3 (or explicit quarter), falling back to Y2Q2 -> Y2Q1
  async function fetchTRQWithFallback(type: 'FTA' | 'NFTA', requestedQuarter?: QuarterId) {
    const urls: Record<QuarterId, string> = {
      Y2Q3: `https://www.eics-scei.gc.ca/report-rapport/TRQ_${type}-Y2Q3.htm`,
      Y2Q2: `https://www.eics-scei.gc.ca/report-rapport/TRQ_${type}-Y2Q2.htm`,
      Y2Q1: `https://www.eics-scei.gc.ca/report-rapport/TRQ_${type}-Y2Q1.htm`,
    };

    // If a specific quarter is explicitly requested (e.g. ?quarter=Y2Q2 to keep Y2Q2 running separately)
    if (requestedQuarter) {
      const targetUrl = urls[requestedQuarter];
      console.log(`[Backend Proxy] Fetching explicit ${type} ${requestedQuarter} at ${targetUrl}...`);
      const response = await fetch(targetUrl, { cache: 'no-store' });
      if (!response.ok) {
        const err: any = new Error(`${type} ${requestedQuarter} report not available (status ${response.status})`);
        err.status = response.status;
        err.notPublished = response.status === 404;
        err.quarter = requestedQuarter;
        throw err;
      }
      const text = await response.text();
      if (!isValidReportHtml(text)) {
        const err: any = new Error(`Invalid HTML returned for ${type} ${requestedQuarter}`);
        err.status = 502;
        err.quarter = requestedQuarter;
        throw err;
      }
      return {
        text,
        quarter: requestedQuarter,
        isY2Q3Live: requestedQuarter === 'Y2Q3',
        isY2Q2Live: requestedQuarter === 'Y2Q2' || requestedQuarter === 'Y2Q3',
        sourceUrl: targetUrl,
      };
    }

    // Auto mode: 1. Probe Y2Q3 (opening Dec 14/15, 2026)
    try {
      console.log(`[Backend Proxy] Probing ${type} Y2Q3 report at ${urls.Y2Q3}...`);
      const y2q3Response = await fetch(urls.Y2Q3, { cache: 'no-store' });
      if (y2q3Response.ok) {
        const text = await y2q3Response.text();
        if (isValidReportHtml(text)) {
          console.log(`[Backend Proxy] SUCCESS: ${type} Y2Q3 is LIVE! (Content length: ${text.length})`);
          return { text, quarter: 'Y2Q3' as QuarterId, isY2Q3Live: true, isY2Q2Live: true, sourceUrl: urls.Y2Q3 };
        }
      }
      console.log(`[Backend Proxy] ${type} Y2Q3 not yet published (status: ${y2q3Response.status}). Falling back to Y2Q2...`);
    } catch (e: any) {
      console.warn(`[Backend Proxy] Could not reach ${type} Y2Q3, checking Y2Q2 fallback:`, e.message);
    }

    // 2. Fallback to active Y2Q2 report (kept running separately until Y2Q3 goes live)
    try {
      console.log(`[Backend Proxy] Fetching ${type} Y2Q2 report at ${urls.Y2Q2}...`);
      const y2q2Response = await fetch(urls.Y2Q2, { cache: 'no-store' });
      if (y2q2Response.ok) {
        const text = await y2q2Response.text();
        if (isValidReportHtml(text)) {
          return { text, quarter: 'Y2Q2' as QuarterId, isY2Q3Live: false, isY2Q2Live: true, sourceUrl: urls.Y2Q2 };
        }
      }
      console.log(`[Backend Proxy] ${type} Y2Q2 unavailable (status: ${y2q2Response.status}). Falling back to Y2Q1...`);
    } catch (e: any) {
      console.warn(`[Backend Proxy] Could not reach ${type} Y2Q2, checking Y2Q1 fallback:`, e.message);
    }

    // 3. Final fallback to Y2Q1 report
    console.log(`[Backend Proxy] Fetching ${type} Y2Q1 report at ${urls.Y2Q1}...`);
    const y2q1Response = await fetch(urls.Y2Q1);
    if (!y2q1Response.ok) {
      throw new Error(`Failed to fetch ${type} report (tried Y2Q3, Y2Q2, and Y2Q1): ${y2q1Response.status} ${y2q1Response.statusText}`);
    }
    const text = await y2q1Response.text();
    return { text, quarter: 'Y2Q1' as QuarterId, isY2Q3Live: false, isY2Q2Live: false, sourceUrl: urls.Y2Q1 };
  }

  // API Route 1: Proxy GAC FTA (supports ?quarter=Y2Q1|Y2Q2|Y2Q3, or auto Y2Q3 -> Y2Q2 -> Y2Q1)
  app.get("/api/trq-data/fta", async (req, res) => {
    try {
      const requestedQuarter = parseOptionalQuarter(req.query.quarter as string);
      const result = await fetchTRQWithFallback('FTA', requestedQuarter);
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("X-TRQ-Quarter", result.quarter);
      res.setHeader("X-TRQ-Y2Q3-Live", result.isY2Q3Live ? "true" : "false");
      res.setHeader("X-TRQ-Y2Q2-Live", result.isY2Q2Live ? "true" : "false");
      res.setHeader("X-TRQ-Source-URL", result.sourceUrl);
      res.send(result.text);
    } catch (err: any) {
      console.error("[Backend Proxy] Error proxying GAC FTA data:", err);
      res.status(err.status || 500).json({
        error: err.message || "Failed to fetch FTA data",
        notPublished: Boolean(err.notPublished),
        quarter: err.quarter
      });
    }
  });

  // API Route 2: Proxy GAC Non-FTA (NFTA) (supports ?quarter=Y2Q1|Y2Q2|Y2Q3, or auto Y2Q3 -> Y2Q2 -> Y2Q1)
  app.get("/api/trq-data/nfta", async (req, res) => {
    try {
      const requestedQuarter = parseOptionalQuarter(req.query.quarter as string);
      const result = await fetchTRQWithFallback('NFTA', requestedQuarter);
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("X-TRQ-Quarter", result.quarter);
      res.setHeader("X-TRQ-Y2Q3-Live", result.isY2Q3Live ? "true" : "false");
      res.setHeader("X-TRQ-Y2Q2-Live", result.isY2Q2Live ? "true" : "false");
      res.setHeader("X-TRQ-Source-URL", result.sourceUrl);
      res.send(result.text);
    } catch (err: any) {
      console.error("[Backend Proxy] Error proxying GAC NFTA data:", err);
      res.status(err.status || 500).json({
        error: err.message || "Failed to fetch NFTA data",
        notPublished: Boolean(err.notPublished),
        quarter: err.quarter
      });
    }
  });

  // API Route: Check transition and posting status for Y2Q3 & Y2Q2
  app.get("/api/trq-data/status", async (req, res) => {
    try {
      const [ftaQ3Res, nftaQ3Res, ftaQ2Res, nftaQ2Res] = await Promise.all([
        fetch("https://www.eics-scei.gc.ca/report-rapport/TRQ_FTA-Y2Q3.htm", { method: 'HEAD', cache: 'no-store' }).catch(() => null),
        fetch("https://www.eics-scei.gc.ca/report-rapport/TRQ_NFTA-Y2Q3.htm", { method: 'HEAD', cache: 'no-store' }).catch(() => null),
        fetch("https://www.eics-scei.gc.ca/report-rapport/TRQ_FTA-Y2Q2.htm", { method: 'HEAD' }).catch(() => null),
        fetch("https://www.eics-scei.gc.ca/report-rapport/TRQ_NFTA-Y2Q2.htm", { method: 'HEAD' }).catch(() => null),
      ]);

      const ftaY2Q3Live = ftaQ3Res?.ok ?? false;
      const nftaY2Q3Live = nftaQ3Res?.ok ?? false;
      const isY2Q3Live = ftaY2Q3Live && nftaY2Q3Live;

      const ftaY2Q2Live = ftaQ2Res?.ok ?? false;
      const nftaY2Q2Live = nftaQ2Res?.ok ?? false;
      const isY2Q2Live = ftaY2Q2Live || nftaY2Q2Live;

      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.json({
        activeQuarter: isY2Q3Live ? 'Y2Q3' : 'Y2Q2',
        isY2Q3Live,
        ftaY2Q3Live,
        nftaY2Q3Live,
        isY2Q2Live,
        ftaY2Q2Live,
        nftaY2Q2Live,
        expectedPostingDate: 'December 14–15, 2026',
        targetPeriod: 'Quarter 3: December 30, 2026 – March 29, 2027',
        officialHubUrl: 'https://www.international.gc.ca/trade-commerce/controls-controles/steel-acier/trq_data-donnees_tarifaires.aspx?lang=eng',
        urls: {
          y2q3: {
            fta: 'https://www.eics-scei.gc.ca/report-rapport/TRQ_FTA-Y2Q3.htm',
            nfta: 'https://www.eics-scei.gc.ca/report-rapport/TRQ_NFTA-Y2Q3.htm',
          },
          y2q2: {
            fta: 'https://www.eics-scei.gc.ca/report-rapport/TRQ_FTA-Y2Q2.htm',
            nfta: 'https://www.eics-scei.gc.ca/report-rapport/TRQ_NFTA-Y2Q2.htm',
          },
          y2q1: {
            fta: 'https://www.eics-scei.gc.ca/report-rapport/TRQ_FTA-Y2Q1.htm',
            nfta: 'https://www.eics-scei.gc.ca/report-rapport/TRQ_NFTA-Y2Q1.htm',
          }
        }
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // API Route 3: Secure Gemini report generation
  app.post("/api/analyze", async (req, res) => {
    try {
      const { prompt } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;

      if (!apiKey) {
        return res.status(500).json({ error: "Server configuration error: Gemini API Key missing" });
      }

      const ai = new GoogleGenAI({ 
        apiKey: apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          }
        }
      });
      
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
      });

      res.status(200).json({ text: response.text });
    } catch (error: any) {
      console.error("Gemini API Error:", error);
      res.status(500).json({ error: error.message || "Failed to generate report" });
    }
  });

  // API Route 4: GET /api/movements (JSON & CSV export, accessible from any PC)
  app.get("/api/movements", (req, res) => {
    try {
      const quarter = normalizeQuarter(req.query.quarter as string);
      const format = req.query.format as string;
      const isDownload = req.query.download === 'true' || req.query.download === '1';

      if (format === 'csv') {
        const csv = generateMovementsCSV(quarter);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="trq_movements_${quarter.toLowerCase()}.csv"`);
        res.setHeader('Access-Control-Allow-Origin', '*');
        return res.send(csv);
      }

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
      res.json({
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
      console.error("[Server] Error getting movements:", err);
      res.status(500).json({ error: err.message || "Failed to retrieve movements" });
    }
  });

  // API Route 5: POST /api/movements (Persist baselines, beginning numbers, movements, and quota baselines from any PC)
  app.post("/api/movements", (req, res) => {
    try {
      const targetQuarter = normalizeQuarter(req.body?.quarter);
      const dateKey: string = req.body.dateKey || new Date().toISOString().split('T')[0];
      const snapshot: Record<string, number> = req.body.snapshot || {};
      const movements = req.body.movements || [];
      const beginningNumbers = req.body.beginningNumbers || [];
      const quotaSnapshot = req.body.quotaSnapshot;
      const quotaChanges = req.body.quotaChanges;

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
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.json({
        success: true,
        quarter: targetQuarter,
        lastUpdated: updatedStore.lastUpdated,
        baselinesCount: Object.keys(qStore.baselines).length,
        beginningNumbersCount: qStore.beginningNumbers.length,
        movementsCount: qStore.movements.length,
        quotaChangesCount: (qStore.quotaChanges || []).length,
        data: qStore
      });
    } catch (err: any) {
      console.error("[Server] Error saving movements:", err);
      res.status(500).json({ error: err.message || "Failed to save movements" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
