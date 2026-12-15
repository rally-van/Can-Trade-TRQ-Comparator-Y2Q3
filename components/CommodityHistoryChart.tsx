import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LabelList
} from 'recharts';

export interface MovementPoint {
  date: string;
  country: string;
  volume: number; // in MT
  type: 'FTA' | 'Non-FTA';
}

interface CommodityHistoryChartProps {
  commodityName: string;
  historyData: MovementPoint[];
  type: 'FTA' | 'Non-FTA';
}

const FTA_COLORS = ['#3b82f6', '#10b981', '#6366f1', '#06b6d4', '#f59e0b']; // Blue, Emerald, Indigo, Cyan, Amber
const NON_FTA_COLORS = ['#ef4444', '#f97316', '#ec4899', '#8b5cf6', '#eab308']; // Red, Orange, Pink, Purple, Yellow

export const CommodityHistoryChart: React.FC<CommodityHistoryChartProps> = ({
  commodityName,
  historyData,
  type
}) => {
  const isFta = type === 'FTA';
  const colors = isFta ? FTA_COLORS : NON_FTA_COLORS;
  const bgBadgeColor = isFta ? 'bg-blue-500/20 text-blue-400' : 'bg-red-500/20 text-red-400';
  const textColor = isFta ? 'text-blue-600' : 'text-red-600';
  const dotColor = isFta ? 'bg-blue-500' : 'bg-red-500';

  // 1. Identify country cumulative volume to find top 5 countries
  const countryCumulativeVolume = React.useMemo(() => {
    const volumes: { [key: string]: number } = {};
    historyData.forEach(d => {
      if (d.country && d.country !== 'Total Pool' && !d.country.includes('Pool') && !d.country.includes('Alloc')) {
        volumes[d.country] = (volumes[d.country] || 0) + Math.abs(d.volume);
      }
    });
    return volumes;
  }, [historyData]);

  // Sort and pick top 5
  const top5Countries = React.useMemo(() => {
    return Object.entries(countryCumulativeVolume)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([country]) => country);
  }, [countryCumulativeVolume]);

  // Helper map for country to color
  const countryToColor = React.useMemo(() => {
    const mapping: { [country: string]: string } = {};
    let colorIndex = 0;
    top5Countries.forEach((country) => {
      if (!isFta && country === 'Taiwan') {
        mapping[country] = '#ef4444'; // Red for Taiwan in Non-FTA
      } else if (isFta && (country === 'Korea' || country === 'Korea, Republic of')) {
        mapping[country] = '#ef4444'; // Red for Korea in FTA
      } else {
        let chosenColor = colors[colorIndex % colors.length];
        // If Non-FTA, skip the natural Red color in the palette to prevent duplicate red bars
        if (!isFta && chosenColor === '#ef4444') {
          colorIndex++;
          chosenColor = colors[colorIndex % colors.length];
        }
        mapping[country] = chosenColor;
        colorIndex++;
      }
    });
    return mapping;
  }, [top5Countries, colors, isFta]);

  // 2. Filter historical records for top 5 countries
  const filteredHistoryData = React.useMemo(() => {
    return historyData.filter(d => top5Countries.includes(d.country));
  }, [historyData, top5Countries]);

  // 3. Group by date so identical dates share a single X-axis tick
  const groupedChartData = React.useMemo(() => {
    const groups: { [date: string]: any } = {};
    filteredHistoryData.forEach(d => {
      if (!groups[d.date]) {
        groups[d.date] = {
          date: d.date,
        };
      }
      groups[d.date][d.country] = d.volume;
    });
    return Object.values(groups).sort((a, b) => a.date.localeCompare(b.date));
  }, [filteredHistoryData]);

  return (
    <div className="w-full bg-white p-3 sm:p-6 rounded-xl border border-gray-200 shadow-xs flex flex-col gap-2.5 sm:gap-4 overflow-hidden">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-gray-100 pb-2 sm:pb-4">
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-gray-900 tracking-tight uppercase">
              {type} - Top 5 Countries Allocation Volumes
            </h3>
            <p className="text-[10px] sm:text-xs text-gray-500 mt-0.5">
              Volumes for top 5 countries in <span className="font-semibold text-gray-800">{commodityName}</span> (MT)
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold">
            <span className={`flex items-center gap-1.5 ${textColor}`}>
              <span className={`w-2.5 h-2.5 rounded ${dotColor} inline-block`} />
              <span className="text-[11px] sm:text-xs">{type} Volume</span>
            </span>
          </div>
        </div>

        {/* Legend Panel */}
        {top5Countries.length > 0 && (
          <div className="flex flex-wrap gap-1 sm:gap-2 mt-2 sm:mt-4">
            <span className="text-[9px] sm:text-[10px] font-bold text-gray-400 uppercase tracking-wider self-center mr-0.5 sm:mr-1">Top:</span>
            {top5Countries.map((country) => (
              <div 
                key={country} 
                className="flex items-center gap-1 text-[10px] sm:text-xs text-gray-700 bg-gray-50 border border-gray-200 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full font-medium shadow-2xs hover:bg-gray-100/80 transition-colors"
              >
                <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full shrink-0" style={{ backgroundColor: countryToColor[country] }} />
                <span className="truncate max-w-[85px] sm:max-w-none">{country}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="w-full h-[220px] sm:h-[280px] relative mt-1 sm:mt-2">
        {groupedChartData.length === 0 ? (
          <div className="w-full h-full flex items-center justify-center bg-gray-50/50 rounded-lg border border-dashed border-gray-200">
            <p className="text-xs text-gray-400 italic">No top country {type} allocations found for this commodity.</p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={groupedChartData}
              margin={{ top: 60, right: 10, left: -10, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 10, fill: '#64748b', fontWeight: 500 }}
                tickLine={false}
                axisLine={false}
                dy={8}
              />
              <YAxis
                tick={{ fontSize: 10, fill: '#64748b' }}
                tickLine={false}
                axisLine={false}
                dx={-4}
                label={{ 
                  value: 'Allocated Vol (MT)', 
                  angle: -90, 
                  position: 'insideLeft', 
                  offset: 0,
                  style: { fontSize: '10px', fill: '#64748b', fontWeight: 'bold' } 
                }}
              />
              <Tooltip
                cursor={{ fill: '#f8fafc', opacity: 0.7 }}
                content={({ active, payload, label }) => {
                  if (active && payload && payload.length) {
                    return (
                      <div className="bg-slate-900 text-slate-100 p-3 rounded-lg shadow-lg border border-slate-800 text-xs min-w-[220px] flex flex-col gap-1.5 animate-in fade-in duration-100">
                        <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
                          <span className="font-bold text-[10px] text-slate-400">{label}</span>
                          <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold ${bgBadgeColor}`}>
                            {type}
                          </span>
                        </div>
                        <div className="flex flex-col gap-1.5 mt-1">
                          {payload.map((p) => (
                            <div key={p.name} className="flex items-center justify-between gap-4">
                              <span className="flex items-center gap-1.5 text-slate-300 font-medium text-[11px]">
                                <span className="w-2.5 h-2.5 rounded-xs inline-block" style={{ backgroundColor: p.color }} />
                                {p.name}
                              </span>
                              <span className="font-extrabold text-white text-[11px]">
                                {new Intl.NumberFormat('en-CA', { maximumFractionDigits: 1 }).format(p.value as number)} MT
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              {top5Countries.map((country) => (
                <Bar 
                  key={country}
                  dataKey={country} 
                  name={country}
                  fill={countryToColor[country]}
                  radius={[3, 3, 0, 0]}
                  maxBarSize={30}
                >
                  <LabelList
                    dataKey={country}
                    content={(props: any) => {
                      const { x, y, width, value } = props;
                      if (value === undefined || value === null || value === 0) return null;

                      const formattedVal = new Intl.NumberFormat('en-CA', { maximumFractionDigits: 0 }).format(value);
                      let displayCountry = country;
                      if (displayCountry === 'Korea, Republic of') displayCountry = 'Korea';

                      const labelText = `${displayCountry}: ${formattedVal} MT`;
                      const xCenter = x + width / 2;
                      const yTarget = y - 10;

                      return (
                        <g>
                          <text
                            x={xCenter}
                            y={yTarget}
                            fill="#334155"
                            fontSize="8"
                            fontWeight="700"
                            textAnchor="start"
                            transform={`rotate(-60, ${xCenter}, ${yTarget})`}
                            className="transition-all duration-300 pointer-events-none"
                          >
                            {labelText}
                          </text>
                        </g>
                      );
                    }}
                  />
                </Bar>
              ))}
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
};
