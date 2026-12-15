export const config = {
  runtime: 'edge',
};

export default async function handler(request: Request) {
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

    const data = {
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
    };

    return new Response(JSON.stringify(data), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-cache, no-store, must-revalidate"
      }
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}
