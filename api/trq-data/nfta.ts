export const config = {
  runtime: 'edge',
};

const URLS = {
  Y2Q3: "https://www.eics-scei.gc.ca/report-rapport/TRQ_NFTA-Y2Q3.htm",
  Y2Q2: "https://www.eics-scei.gc.ca/report-rapport/TRQ_NFTA-Y2Q2.htm",
  Y2Q1: "https://www.eics-scei.gc.ca/report-rapport/TRQ_NFTA-Y2Q1.htm",
};

function isValidReportHtml(text: string): boolean {
  return Boolean(
    text &&
    text.length > 500 &&
    (text.includes('<html') || text.includes('<!doctype') || text.includes('<table'))
  );
}

export default async function handler(request: Request) {
  try {
    const url = new URL(request.url);
    const requestedQuarter = (url.searchParams.get('quarter') || '').toUpperCase();

    // If a specific quarter is explicitly requested (e.g. ?quarter=Y2Q2 to keep Y2Q2 running separately)
    if (requestedQuarter === 'Y2Q1' || requestedQuarter === 'Y2Q2' || requestedQuarter === 'Y2Q3') {
      const targetUrl = URLS[requestedQuarter];
      const res = await fetch(targetUrl, { cache: 'no-store' });
      if (!res.ok) {
        return new Response(
          JSON.stringify({
            error: `NFTA ${requestedQuarter} report not available (status ${res.status})`,
            notPublished: res.status === 404,
            quarter: requestedQuarter
          }),
          { status: res.status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } }
        );
      }
      const text = await res.text();
      if (!isValidReportHtml(text)) {
        return new Response(
          JSON.stringify({ error: `Invalid HTML returned for NFTA ${requestedQuarter}` }),
          { status: 502, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } }
        );
      }
      return new Response(text, {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "public, max-age=60, s-maxage=60",
          "X-TRQ-Quarter": requestedQuarter,
          "X-TRQ-Y2Q3-Live": requestedQuarter === 'Y2Q3' ? "true" : "false",
          "X-TRQ-Y2Q2-Live": "true",
          "X-TRQ-Source-URL": targetUrl
        }
      });
    }

    // Auto mode: 1. Probe Y2Q3 (opening Dec 14/15, 2026)
    try {
      const y2q3Res = await fetch(URLS.Y2Q3, { cache: 'no-store' });
      if (y2q3Res.ok) {
        const text = await y2q3Res.text();
        if (isValidReportHtml(text)) {
          return new Response(text, {
            status: 200,
            headers: {
              "Content-Type": "text/html; charset=utf-8",
              "Cache-Control": "public, max-age=60, s-maxage=60",
              "X-TRQ-Quarter": "Y2Q3",
              "X-TRQ-Y2Q3-Live": "true",
              "X-TRQ-Y2Q2-Live": "true",
              "X-TRQ-Source-URL": URLS.Y2Q3
            }
          });
        }
      }
    } catch (e) {
      console.warn("[Edge Proxy] Y2Q3 NFTA probe failed, falling back to Y2Q2:", e);
    }

    // 2. Fallback to active Y2Q2 report (kept running separately until Y2Q3 goes live)
    const y2q2Res = await fetch(URLS.Y2Q2, { cache: 'no-store' });
    if (y2q2Res.ok) {
      const text = await y2q2Res.text();
      if (isValidReportHtml(text)) {
        return new Response(text, {
          status: 200,
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "public, max-age=60, s-maxage=60",
            "X-TRQ-Quarter": "Y2Q2",
            "X-TRQ-Y2Q3-Live": "false",
            "X-TRQ-Y2Q2-Live": "true",
            "X-TRQ-Source-URL": URLS.Y2Q2
          }
        });
      }
    }

    // 3. Final fallback to Y2Q1
    const y2q1Res = await fetch(URLS.Y2Q1);
    if (!y2q1Res.ok) {
      return new Response(
        JSON.stringify({ error: `Failed to fetch NFTA report: ${y2q1Res.status} ${y2q1Res.statusText}` }),
        { status: y2q1Res.status, headers: { "Content-Type": "application/json" } }
      );
    }

    const text = await y2q1Res.text();
    return new Response(text, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "public, max-age=60, s-maxage=60",
        "X-TRQ-Quarter": "Y2Q1",
        "X-TRQ-Y2Q3-Live": "false",
        "X-TRQ-Y2Q2-Live": "false",
        "X-TRQ-Source-URL": URLS.Y2Q1
      }
    });
  } catch (err: any) {
    console.error("[Edge Proxy] Error proxying GAC NFTA data:", err);
    return new Response(
      JSON.stringify({ error: err.message || "Internal server error" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
