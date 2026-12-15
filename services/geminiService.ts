import { CommodityData } from "../types";

export const generateComparisonReport = async (data: CommodityData[]) => {
  // Convert data to a string summary for the prompt
  const dataSummary = JSON.stringify(data.map(d => ({
    name: d.name,
    ftaUtil: d.fta.utilization,
    nonFtaUtil: d.nonFta.utilization,
    delta: d.nonFta.utilization - d.fta.utilization
  })));

  const prompt = `
    You are a Trade Policy Analyst.
    Analyze the following Tariff Rate Quota (TRQ) utilization data for Canada.
    Compare the "FTA" (Free Trade Agreement) vs "Non-FTA" (often WTO/Legacy) utilization rates.
    
    Data Summary (Commodity, FTA %, Non-FTA %, Delta):
    ${dataSummary}

    Please provide a concise Executive Summary Report in Markdown format with the following sections:
    1. **Overall Trend**: General observation of FTA vs Non-FTA usage.
    2. **High Performers**: Which commodities have >90% utilization in both categories?
    3. **Underutilized Opportunities**: Which commodities have significant unused quota (<50%) in FTA?
    4. **Key Disparities**: Which commodities show the largest gap between FTA and Non-FTA?
    
    Keep the tone professional and data-driven.
  `;

  try {
    // Call the secure serverless function in /api/analyze.ts
    const response = await fetch('/api/analyze', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ prompt }),
    });

    if (!response.ok) {
      throw new Error('Network response was not ok');
    }

    const data = await response.json();
    return data.text;
  } catch (error) {
    console.error("Report Generation Error:", error);
    return "Unable to generate report at this time. Please try again later.";
  }
};