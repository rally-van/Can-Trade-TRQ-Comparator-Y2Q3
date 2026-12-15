import { CommodityData, CountryUtilization, QuarterId } from '../types';
import { TRQ_DATA as FALLBACK_DATA } from '../constants';

export const NFTA_Y2Q3_URL = 'https://www.eics-scei.gc.ca/report-rapport/TRQ_NFTA-Y2Q3.htm';
export const FTA_Y2Q3_URL = 'https://www.eics-scei.gc.ca/report-rapport/TRQ_FTA-Y2Q3.htm';
export const NFTA_Y2Q2_URL = 'https://www.eics-scei.gc.ca/report-rapport/TRQ_NFTA-Y2Q2.htm';
export const FTA_Y2Q2_URL = 'https://www.eics-scei.gc.ca/report-rapport/TRQ_FTA-Y2Q2.htm';
export const NFTA_Y2Q1_URL = 'https://www.eics-scei.gc.ca/report-rapport/TRQ_NFTA-Y2Q1.htm';
export const FTA_Y2Q1_URL = 'https://www.eics-scei.gc.ca/report-rapport/TRQ_FTA-Y2Q1.htm';

// Default probe targets
const NFTA_URL = NFTA_Y2Q3_URL;
const FTA_URL = FTA_Y2Q3_URL;

// Enhanced proxy list with URL builder functions
const PROXIES = [
  // AllOrigins: Supports raw output, generally reliable
  (url: string) => `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
  // CodeTabs: Good alternative for simple GET requests
  (url: string) => `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(url)}`,
  // CorsProxy.io: Often works where others fail
  (url: string) => `https://corsproxy.io/?${encodeURIComponent(url)}`,
  // Fallback: ThingProxy (sometimes unstable, kept as last resort)
  (url: string) => `https://thingproxy.freeboard.io/fetch/${url}`
];

// Helper to parse numeric strings like "1,234" or "45.5%"
const parseNum = (str: string | null | undefined): number => {
  if (!str) return 0;
  // Remove commas, % signs, and all whitespace (including non-breaking spaces and other invisible chars)
  const clean = str.replace(/,/g, '').replace(/%/g, '').replace(/[\s\u00A0\u200B-\u200D\uFEFF]/g, '').trim();
  const val = parseFloat(clean);
  return isNaN(val) ? 0 : val;
};

const fetchWithFallback = async (targetUrl: string): Promise<string> => {
  let lastError = null;

  // Append timestamp to target URL to bust source/proxy cache
  const targetWithCacheBust = `${targetUrl}?t=${Date.now()}`;

  for (const buildProxyUrl of PROXIES) {
    try {
      const proxyUrl = buildProxyUrl(targetWithCacheBust);
      const response = await fetch(proxyUrl);
      
      if (!response.ok) continue;
      
      const text = await response.text();
      
      if (!text || text.length < 500 || (!text.toLowerCase().includes('<html') && !text.toLowerCase().includes('<!doctype'))) {
          throw new Error("Invalid response content (not HTML or empty)");
      }
      
      return text;
    } catch (e) {
      console.warn(`Proxy attempt failed for ${targetUrl} using proxy.`, e);
      lastError = e;
    }
  }
  
  throw lastError || new Error(`All proxies failed for ${targetUrl}`);
};

const fetchHTML = async (
  targetUrl: string,
  requestedQuarter?: QuarterId
): Promise<{ doc: Document; quarter: QuarterId; isY2Q3Live: boolean; isY2Q2Live: boolean; sourceUrl: string }> => {
  let text = '';
  let detectedQuarter: QuarterId = requestedQuarter || 'Y2Q1';
  let isY2Q3Live = false;
  let isY2Q2Live = false;
  let effectiveSourceUrl = targetUrl;

  const isFta = targetUrl.includes('TRQ_FTA');
  const directUrls: Record<QuarterId, string> = {
    Y2Q3: isFta ? FTA_Y2Q3_URL : NFTA_Y2Q3_URL,
    Y2Q2: isFta ? FTA_Y2Q2_URL : NFTA_Y2Q2_URL,
    Y2Q1: isFta ? FTA_Y2Q1_URL : NFTA_Y2Q1_URL,
  };

  try {
    const baseEndpoint = isFta ? '/api/trq-data/fta' : '/api/trq-data/nfta';
    const localEndpoint = requestedQuarter ? `${baseEndpoint}?quarter=${requestedQuarter}` : baseEndpoint;
    console.log(`[DataFetcher] Trying local backend proxy: ${localEndpoint}`);
    const localResponse = await fetch(localEndpoint, { cache: 'no-store' });
    if (!localResponse.ok) {
      let errBody: any = null;
      try {
        errBody = await localResponse.json();
      } catch {
        errBody = null;
      }
      const err: any = new Error(errBody?.error || `Local backend proxy returned status ${localResponse.status}`);
      err.status = localResponse.status;
      err.notPublished = Boolean(errBody?.notPublished || localResponse.status === 404);
      err.quarter = requestedQuarter;
      throw err;
    }
    
    const quarterHeader = localResponse.headers.get('X-TRQ-Quarter');
    const y2q3LiveHeader = localResponse.headers.get('X-TRQ-Y2Q3-Live');
    const y2q2LiveHeader = localResponse.headers.get('X-TRQ-Y2Q2-Live');
    const sourceHeader = localResponse.headers.get('X-TRQ-Source-URL');

    if (quarterHeader === 'Y2Q3' || quarterHeader === 'Y2Q2' || quarterHeader === 'Y2Q1') {
      detectedQuarter = quarterHeader;
    }
    if (y2q3LiveHeader === 'true') {
      isY2Q3Live = true;
      isY2Q2Live = true;
    } else if (y2q2LiveHeader === 'true') {
      isY2Q2Live = true;
    }
    if (sourceHeader) effectiveSourceUrl = sourceHeader;

    text = await localResponse.text();
    console.log(`[DataFetcher] Local backend proxy succeeded! Quarter: ${detectedQuarter}, Length: ${text.length}`);
  } catch (proxyError: any) {
    // If explicitly requested quarter returned 404 (not published yet), do not mask it by hitting public proxies
    if (requestedQuarter && proxyError?.notPublished) {
      throw proxyError;
    }

    console.warn("[DataFetcher] Local backend proxy failed, falling back to public CORS proxies...", proxyError);

    if (requestedQuarter) {
      const explicitUrl = directUrls[requestedQuarter];
      text = await fetchWithFallback(explicitUrl);
      detectedQuarter = requestedQuarter;
      isY2Q3Live = requestedQuarter === 'Y2Q3';
      isY2Q2Live = requestedQuarter === 'Y2Q2' || requestedQuarter === 'Y2Q3';
      effectiveSourceUrl = explicitUrl;
    } else {
      // Auto fallback chain: Y2Q3 -> Y2Q2 -> Y2Q1
      try {
        console.log(`[DataFetcher] Probing Y2Q3 via public proxy: ${directUrls.Y2Q3}`);
        text = await fetchWithFallback(directUrls.Y2Q3);
        detectedQuarter = 'Y2Q3';
        isY2Q3Live = true;
        isY2Q2Live = true;
        effectiveSourceUrl = directUrls.Y2Q3;
      } catch {
        try {
          console.log(`[DataFetcher] Y2Q3 proxy attempt failed, checking Y2Q2: ${directUrls.Y2Q2}`);
          text = await fetchWithFallback(directUrls.Y2Q2);
          detectedQuarter = 'Y2Q2';
          isY2Q3Live = false;
          isY2Q2Live = true;
          effectiveSourceUrl = directUrls.Y2Q2;
        } catch {
          console.log(`[DataFetcher] Y2Q2 proxy attempt failed, falling back to Y2Q1: ${directUrls.Y2Q1}`);
          text = await fetchWithFallback(directUrls.Y2Q1);
          detectedQuarter = 'Y2Q1';
          isY2Q3Live = false;
          isY2Q2Live = false;
          effectiveSourceUrl = directUrls.Y2Q1;
        }
      }
    }
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(text, 'text/html');

  // Also inspect document meta tags directly to confirm quarter identity
  const metaTitle = doc.querySelector('meta[name="Title2EN"]')?.getAttribute('content') || '';
  const pageTitle = doc.querySelector('title')?.textContent || '';
  const combinedTitle = (metaTitle + ' ' + pageTitle).toLowerCase();
  if (combinedTitle.includes('quarter 3') || combinedTitle.includes('y2q3')) {
    detectedQuarter = 'Y2Q3';
    isY2Q3Live = true;
    isY2Q2Live = true;
  } else if (combinedTitle.includes('quarter 2') || combinedTitle.includes('y2q2')) {
    detectedQuarter = 'Y2Q2';
    isY2Q3Live = false;
    isY2Q2Live = true;
  } else if (combinedTitle.includes('quarter 1') || combinedTitle.includes('y2q1')) {
    detectedQuarter = 'Y2Q1';
    isY2Q3Live = false;
    isY2Q2Live = false;
  }

  return { doc, quarter: detectedQuarter, isY2Q3Live, isY2Q2Live, sourceUrl: effectiveSourceUrl };
};

const extractQuarterInfo = (doc: Document): string | null => {
  const metaTitle = doc.querySelector('meta[name="Title2EN"]')?.getAttribute('content');
  if (metaTitle) return metaTitle.trim();
  const pageTitle = doc.querySelector('title')?.textContent;
  return pageTitle ? pageTitle.trim() : null;
};

const extractReportDate = (doc: Document): string | null => {
  const bodyText = (doc.body.textContent || doc.body.innerText || "").replace(/\s+/g, ' ');
  const strictMatch = bodyText.match(/Report executed on\s+([0-9]{2}\/[0-9]{2}\/[0-9]{4}\s+[0-9]{2}:[0-9]{2}:[0-9]{2}\s+[AP]M\s+[A-Z]{3})/i);
  if (strictMatch && strictMatch[0]) return strictMatch[0].trim();
  
  const looseMatch = bodyText.match(/Report executed on.{0,35}/i);
  return looseMatch ? looseMatch[0].trim() : null;
};

const parseSummaryData = (doc: Document): Map<string, any> => {
  const map = new Map<string, any>();
  const tables = doc.querySelectorAll('table');
  
  let summaryTable: HTMLTableElement | null = null;
  tables.forEach(t => {
    const el = t as HTMLElement;
    const text = (el.textContent || el.innerText || "").replace(/\s+/g, ' ');
    if ((text.includes('Product class') || text.includes('Product Category')) && text.includes('Maximum quota')) {
      summaryTable = t as HTMLTableElement;
    }
  });

  if (!summaryTable) return map;

  const rows = (summaryTable as HTMLTableElement).querySelectorAll('tbody tr');
  rows.forEach(row => {
    const cells = row.querySelectorAll('td');
    if (cells.length >= 6) {
      const c0 = cells[0] as HTMLElement;
      const c1 = cells[1] as HTMLElement;
      const c2 = cells[2] as HTMLElement;
      const c3 = cells[3] as HTMLElement;
      const c4 = cells[4] as HTMLElement;
      const c5 = cells[5] as HTMLElement;

      const idRaw = (c0.textContent || c0.innerText || "").trim().replace(/\.$/, '');
      const id = parseInt(idRaw).toString();
      const nameRaw = (c1.textContent || c1.innerText || "").trim();
      
      // Skip the header row or invalid IDs
      if (
        isNaN(parseInt(id)) || 
        nameRaw.toLowerCase().includes('product class') || 
        nameRaw.toLowerCase().includes('product category') || 
        idRaw.toLowerCase().includes('product class') || 
        idRaw.toLowerCase().includes('product category')
      ) {
        return;
      }

      const quotaText = (c2.textContent || c2.innerText).trim();
      const quota = parseNum(quotaText);
      
      const maxShareText = (c3.textContent || c3.innerText).trim();
      const maxCountryShare = parseNum(maxShareText);
      
      const allocationText = (c4.textContent || c4.innerText).trim().toLowerCase();
      const allocation = allocationText.includes('max utilized') ? quota : parseNum(allocationText);
      
      const utilizationText = (c5.textContent || c5.innerText).trim().toLowerCase();
      const utilization = utilizationText.includes('max utilized') ? 100 : parseNum(utilizationText);
      
      const cleanName = nameRaw.replace(/\s+/g, ' ').trim();

      const stats = {
        quota,
        maxCountryShare,
        allocation,
        utilization,
        name: cleanName
      };

      map.set(cleanName, stats);
      map.set(id, stats);
    }
  });

  return map;
};

const parseCountryData = (doc: Document, summaryMap: Map<string, any>): Map<string, CountryUtilization[]> => {
  const map = new Map<string, CountryUtilization[]>();
  const tables = doc.querySelectorAll('table');

  let activeId: string | null = null;
  let activeName: string | null = null;

  tables.forEach(table => {
    const tableText = (table.textContent || table.innerText || "").replace(/\s+/g, ' ').trim();

    // Check if this table has the title of a commodity segment
    // Only parse as title if it is a small, specialized element (length < 3000)
    // to filter out the top-level layout tables.
    if (tableText.length < 3000) {
      const match = tableText.match(/(?:^|\b)(\d+)\.\s+([^:]+):\s*Quarterly\s+Utilization/i);
      if (match) {
        activeId = parseInt(match[1]).toString();
        activeName = match[2].trim();
      }
    }

    // Now check if this table is a country utilization data table
    const tableLower = tableText.toLowerCase();
    
    // Check if it's a country data table (contains 'Share of total utilization' or 'utilization (KGM)')
    const isCountryTable = tableLower.includes('country') && 
                           (tableLower.includes('utilization') || 
                            tableLower.includes('allocation') || 
                            tableLower.includes('share of total'));

    if (isCountryTable && activeId) {
      const summaryStats = summaryMap.get(activeId);
      const quota = summaryStats?.quota || 0;
      const maxShare = summaryStats?.maxCountryShare || 0;
      const countryCap = quota * (maxShare / 100);

      const rows = table.querySelectorAll('tr');
      const countries: CountryUtilization[] = [];
      let headerFound = false;

      rows.forEach(row => {
        const rowText = (row.textContent || row.innerText || "").replace(/\s+/g, ' ').toLowerCase();
        
        // Find header row first
        if (rowText.includes('country') && (rowText.includes('utilization') || rowText.includes('allocation') || rowText.includes('share of total'))) {
          headerFound = true;
          return;
        }

        if (headerFound) {
          const cells = row.querySelectorAll('td');
          if (cells.length >= 2) {
            const c0 = cells[0] as HTMLElement;
            const c1 = cells[1] as HTMLElement;
            const c2 = cells[2] as HTMLElement;

            const country = (c0.textContent || c0.innerText || "").trim();
            // Ignore totals and empty entries
            if (!country || country.toLowerCase() === 'total' || country.toLowerCase().includes('total pool') || country.length > 50) {
              return;
            }

            const allocationText = (c1.textContent || c1.innerText || "").trim().toLowerCase();
            const allocation = allocationText.includes('max utilized') ? countryCap : parseNum(allocationText);
            
            const shareText = (c2?.textContent || c2?.innerText || "").trim().toLowerCase();
            const share = shareText.includes('max utilized') ? maxShare : parseNum(shareText);

            if (country.length > 1) {
              countries.push({ country, allocation, share });
            }
          }
        }
      });

      if (countries.length > 0) {
        const existing = map.get(activeId) || [];
        const uniqueCountries = new Map<string, CountryUtilization>();
        existing.forEach(c => uniqueCountries.set(c.country.toLowerCase(), c));
        countries.forEach(c => uniqueCountries.set(c.country.toLowerCase(), c));
        map.set(activeId, Array.from(uniqueCountries.values()));
        
        if (activeName) {
          const cleanName = activeName.replace(/Quarterly.*/i, '').replace(/\s+/g, ' ').trim();
          map.set(cleanName, Array.from(uniqueCountries.values()));
        }
      }
    }
  });

  return map;
};

export interface FetchLiveTRQResult {
  data: CommodityData[];
  reportDate: string | null;
  quarter: QuarterId;
  quarterTitle: string | null;
  isY2Q3Live: boolean;
  isY2Q2Live: boolean;
  usedFallback?: boolean;
  sourceUrls: {
    fta: string;
    nfta: string;
  };
}

const QUARTER_RANK: Record<QuarterId, number> = {
  Y2Q1: 1,
  Y2Q2: 2,
  Y2Q3: 3,
};

export const fetchLiveTRQData = async (requestedQuarter?: QuarterId): Promise<FetchLiveTRQResult> => {
  try {
    let [nftaResult, ftaResult] = await Promise.all([
      fetchHTML(NFTA_URL, requestedQuarter),
      fetchHTML(FTA_URL, requestedQuarter)
    ]);

    // Safeguard in auto mode: never mix Y2Q3 with Y2Q2 (or Y2Q2 with Y2Q1) if GAC posts one file slightly earlier
    if (!requestedQuarter && nftaResult.quarter !== ftaResult.quarter) {
      const targetQuarter: QuarterId =
        QUARTER_RANK[nftaResult.quarter] < QUARTER_RANK[ftaResult.quarter]
          ? nftaResult.quarter
          : ftaResult.quarter;
      console.warn(
        `[DataFetcher] Partial quarter posting detected (FTA=${ftaResult.quarter}, NFTA=${nftaResult.quarter}). Aligning both to ${targetQuarter}.`
      );
      if (ftaResult.quarter !== targetQuarter) {
        ftaResult = await fetchHTML(FTA_URL, targetQuarter);
      }
      if (nftaResult.quarter !== targetQuarter) {
        nftaResult = await fetchHTML(NFTA_URL, targetQuarter);
      }
    }

    const { doc: nftaDoc, quarter: nftaQuarter, sourceUrl: nftaSourceUrl } = nftaResult;
    const { doc: ftaDoc, quarter: ftaQuarter, sourceUrl: ftaSourceUrl } = ftaResult;

    const nftaDate = extractReportDate(nftaDoc);
    const ftaDate = extractReportDate(ftaDoc);
    const reportDate = nftaDate || ftaDate;

    const quarter: QuarterId =
      requestedQuarter ||
      (QUARTER_RANK[nftaQuarter] <= QUARTER_RANK[ftaQuarter] ? nftaQuarter : ftaQuarter);
    const isY2Q3Live = quarter === 'Y2Q3';
    const isY2Q2Live = quarter === 'Y2Q2' || quarter === 'Y2Q3';
    const quarterTitle = extractQuarterInfo(ftaDoc) || extractQuarterInfo(nftaDoc);

    const nftaSummary = parseSummaryData(nftaDoc);
    const ftaSummary = parseSummaryData(ftaDoc);

    const nftaCountries = parseCountryData(nftaDoc, nftaSummary);
    const ftaCountries = parseCountryData(ftaDoc, ftaSummary);

    // Get all unique IDs from both reports
    const allIds = new Set([
      ...Array.from(nftaSummary.keys()).filter(k => !isNaN(parseInt(k))),
      ...Array.from(ftaSummary.keys()).filter(k => !isNaN(parseInt(k)))
    ]);

    const mergedData: CommodityData[] = Array.from(allIds).map(id => {
      const nftaStats = nftaSummary.get(id) || {};
      const ftaStats = ftaSummary.get(id) || {};
      
      // Prefer the name from FTA summary, then NFTA summary, then fallback
      const name = (ftaStats as any).name || (nftaStats as any).name || `Commodity ${id}`;

      // Ensure defaults
      const nftaFinal = { quota: 0, allocation: 0, utilization: 0, maxCountryShare: 0, ...nftaStats };
      const ftaFinal = { quota: 0, allocation: 0, utilization: 0, maxCountryShare: 0, ...ftaStats };

      // Use ID for country lookup
      const nftaCountryList = nftaCountries.get(id) || [];
      const ftaCountryList = ftaCountries.get(id) || [];

      return {
        id: id,
        name: name,
        category: 'Steel',
        fta: {
            ...ftaFinal,
            countries: ftaCountryList
        },
        nonFta: {
            ...nftaFinal,
            countries: nftaCountryList
        }
      };
    });

    if (mergedData.length === 0) {
        console.warn("Parsed data was empty, reverting to fallback.");
        return { 
          data: FALLBACK_DATA, 
          reportDate: null, 
          quarter: 'Y2Q1', 
          quarterTitle: null, 
          isY2Q3Live: false,
          isY2Q2Live: false,
          usedFallback: true,
          sourceUrls: { fta: ftaSourceUrl, nfta: nftaSourceUrl }
        };
    }

    // Sort by ID numerically
    mergedData.sort((a, b) => parseInt(a.id) - parseInt(b.id));

    return { 
      data: mergedData, 
      reportDate,
      quarter,
      quarterTitle,
      isY2Q3Live,
      isY2Q2Live,
      usedFallback: false,
      sourceUrls: { fta: ftaSourceUrl, nfta: nftaSourceUrl }
    };

  } catch (error) {
    console.error("Error fetching live data:", error);
    throw error;
  }
};