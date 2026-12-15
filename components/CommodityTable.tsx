import React, { useState } from 'react';
import { CommodityData, QuotaDelta } from '../types';
import { ExternalLink, LayoutGrid, Table as TableIcon } from 'lucide-react';

interface CommodityTableProps {
  data: CommodityData[];
  onJump?: (id: string) => void;
  quotaChangesByCommodity?: Record<string, { fta?: QuotaDelta; nonFta?: QuotaDelta }>;
  comparisonLabel?: string | null;
}

const EXCLUDED_FROM_ANALYSIS = ['Carbon Steel Ingots', 'Steel Billets and Blooms'];

export const CommodityTable: React.FC<CommodityTableProps> = ({
  data,
  onJump,
  quotaChangesByCommodity = {},
  comparisonLabel
}) => {
  // Convert kg to MT (divide by 1000)
  const formatNumber = (num: number) => new Intl.NumberFormat('en-CA', { maximumFractionDigits: 1 }).format(num / 1000);
  const formatSignedDelta = (deltaKgm: number) => {
    const sign = deltaKgm >= 0 ? '+' : '';
    return `${sign}${formatNumber(deltaKgm)} MT`;
  };

  // Auto-select view mode based on screen width: on mobile default to 'cards', on desktop 'table'
  const [viewMode, setViewMode] = useState<'cards' | 'table'>(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      return 'cards';
    }
    return 'table';
  });

  // Calculate totals for the footer and summary
  const totals = React.useMemo(() => {
    return data.reduce((acc, curr) => ({
      ftaQuota: acc.ftaQuota + curr.fta.quota,
      ftaAlloc: acc.ftaAlloc + curr.fta.allocation,
      nonFtaQuota: acc.nonFtaQuota + curr.nonFta.quota,
      nonFtaAlloc: acc.nonFtaAlloc + curr.nonFta.allocation,
    }), { ftaQuota: 0, ftaAlloc: 0, nonFtaQuota: 0, nonFtaAlloc: 0 });
  }, [data]);

  const ftaUtilTotal = totals.ftaQuota > 0 ? (totals.ftaAlloc / totals.ftaQuota) * 100 : 0;
  const nonFtaUtilTotal = totals.nonFtaQuota > 0 ? (totals.nonFtaAlloc / totals.nonFtaQuota) * 100 : 0;
  const ftaRemainingTotal = totals.ftaQuota - totals.ftaAlloc;
  const nonFtaRemainingTotal = totals.nonFtaQuota - totals.nonFtaAlloc;

  return (
    <div className="space-y-3">
      {/* Mobile-friendly toggle bar & total summary */}
      <div className="flex items-center justify-between gap-2 bg-white p-2.5 sm:p-4 rounded-xl border border-gray-200 shadow-xs">
        <div>
          <h3 className="text-xs sm:text-sm font-bold text-gray-900">Commodity Comparison</h3>
          <p className="text-[10px] text-gray-500">FTA vs Non-FTA allocations for all active commodities</p>
        </div>

        <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-lg shrink-0">
          <button
            onClick={() => setViewMode('cards')}
            className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              viewMode === 'cards'
                ? 'bg-white text-gray-900 shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
            title="Screen-fit card layout"
          >
            <LayoutGrid size={13} />
            <span className="text-[11px]">Cards</span>
          </button>
          <button
            onClick={() => setViewMode('table')}
            className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              viewMode === 'table'
                ? 'bg-white text-gray-900 shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
            title="Full data comparison table"
          >
            <TableIcon size={13} />
            <span className="text-[11px]">Table</span>
          </button>
        </div>
      </div>

      {/* Screen-Fit Mobile Cards View: Zero horizontal scrolling */}
      {viewMode === 'cards' ? (
        <div className="space-y-2.5 sm:space-y-3 animate-in fade-in duration-200">
          {/* Global totals summary card */}
          <div className="bg-gradient-to-r from-slate-900 to-indigo-950 text-white rounded-xl p-3 sm:p-4 shadow-sm">
            <div className="text-[10px] font-bold text-indigo-300 uppercase tracking-wider mb-2">
              All Commodities Aggregate Totals
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-blue-900/40 border border-blue-400/20 p-2 rounded-lg">
                <span className="text-[10px] text-blue-200 font-medium block">FTA Pool</span>
                <span className="font-bold text-sm text-white block">{ftaUtilTotal.toFixed(1)}%</span>
                <span className="text-[10px] text-blue-300 font-mono">
                  {formatNumber(totals.ftaAlloc)} / {formatNumber(totals.ftaQuota)} MT
                </span>
              </div>
              <div className="bg-red-900/40 border border-red-400/20 p-2 rounded-lg">
                <span className="text-[10px] text-red-200 font-medium block">Non-FTA Pool</span>
                <span className="font-bold text-sm text-white block">{nonFtaUtilTotal.toFixed(1)}%</span>
                <span className="text-[10px] text-red-300 font-mono">
                  {formatNumber(totals.nonFtaAlloc)} / {formatNumber(totals.nonFtaQuota)} MT
                </span>
              </div>
            </div>
          </div>

          {/* Cards for each commodity */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-4">
            {data.map((item) => {
              const ftaRemaining = item.fta.quota - item.fta.allocation;
              const nonFtaRemaining = item.nonFta.quota - item.nonFta.allocation;
              const canJump = onJump && !EXCLUDED_FROM_ANALYSIS.includes(item.name);

              return (
                <div key={item.id} className="bg-white rounded-xl border border-gray-200 shadow-xs p-3 sm:p-4">
                  {/* Card Header */}
                  <div className="flex items-center justify-between gap-2 mb-2.5 pb-2 border-b border-gray-100">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-gray-200 text-gray-700 shrink-0">
                        #{item.id}
                      </span>
                      <h4 className="font-bold text-xs sm:text-sm text-gray-900 truncate">
                        {item.name}
                      </h4>
                    </div>

                    {canJump && (
                      <button
                        onClick={() => onJump(item.id)}
                        className="inline-flex items-center gap-1 text-[10px] sm:text-xs text-blue-600 bg-blue-50 hover:bg-blue-100 px-2 py-1 rounded-md font-semibold transition-colors shrink-0 cursor-pointer"
                        title="View Country Breakdown"
                      >
                        <span>Countries</span>
                        <ExternalLink size={11} />
                      </button>
                    )}
                  </div>

                  {/* 2-column comparative display */}
                  <div className="grid grid-cols-2 gap-2">
                    {/* FTA Column */}
                    <div className="bg-blue-50/50 rounded-lg p-2 border border-blue-100 flex flex-col justify-between">
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span className="text-[10px] font-bold text-blue-700 uppercase">FTA</span>
                        <span className={`px-1 py-0.2 rounded text-[9px] font-bold ${
                          item.fta.utilization > 90 ? 'bg-red-100 text-red-700' :
                          item.fta.utilization < 50 ? 'bg-blue-100 text-blue-800' :
                          'bg-amber-100 text-amber-800'
                        }`}>
                          {item.fta.utilization.toFixed(1)}%
                        </span>
                      </div>
                      <div className="space-y-0.5 text-[10px]">
                        <div className="flex justify-between text-gray-500">
                          <span>Quota:</span>
                          <span className="font-mono text-gray-700 font-medium">{formatNumber(item.fta.quota)} MT</span>
                        </div>
                        {quotaChangesByCommodity[item.name]?.fta && (
                          <div className="flex justify-end">
                            <span
                              className={`text-[9px] font-mono font-bold ${
                                quotaChangesByCommodity[item.name]!.fta!.delta >= 0 ? 'text-emerald-700' : 'text-red-700'
                              }`}
                              title={comparisonLabel || 'Quota qty change'}
                            >
                              {formatSignedDelta(quotaChangesByCommodity[item.name]!.fta!.delta)}
                            </span>
                          </div>
                        )}
                        <div className="flex justify-between text-gray-500">
                          <span>Alloc:</span>
                          <span className="font-mono text-blue-700 font-bold">{formatNumber(item.fta.allocation)} MT</span>
                        </div>
                        <div className="flex justify-between text-gray-500 pt-1 border-t border-blue-100/60">
                          <span>Room:</span>
                          <span className="font-mono text-emerald-700 font-bold">{formatNumber(ftaRemaining)} MT</span>
                        </div>
                      </div>
                    </div>

                    {/* Non-FTA Column */}
                    <div className="bg-red-50/50 rounded-lg p-2 border border-red-100 flex flex-col justify-between">
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span className="text-[10px] font-bold text-red-700 uppercase">Non-FTA</span>
                        <span className={`px-1 py-0.2 rounded text-[9px] font-bold ${
                          item.nonFta.utilization > 90 ? 'bg-red-100 text-red-700' :
                          item.nonFta.utilization < 50 ? 'bg-gray-100 text-gray-700' :
                          'bg-amber-100 text-amber-800'
                        }`}>
                          {item.nonFta.utilization.toFixed(1)}%
                        </span>
                      </div>
                      <div className="space-y-0.5 text-[10px]">
                        <div className="flex justify-between text-gray-500">
                          <span>Quota:</span>
                          <span className="font-mono text-gray-700 font-medium">{formatNumber(item.nonFta.quota)} MT</span>
                        </div>
                        {quotaChangesByCommodity[item.name]?.nonFta && (
                          <div className="flex justify-end">
                            <span
                              className={`text-[9px] font-mono font-bold ${
                                quotaChangesByCommodity[item.name]!.nonFta!.delta >= 0 ? 'text-emerald-700' : 'text-red-700'
                              }`}
                              title={comparisonLabel || 'Quota qty change'}
                            >
                              {formatSignedDelta(quotaChangesByCommodity[item.name]!.nonFta!.delta)}
                            </span>
                          </div>
                        )}
                        <div className="flex justify-between text-gray-500">
                          <span>Alloc:</span>
                          <span className="font-mono text-red-700 font-bold">{formatNumber(item.nonFta.allocation)} MT</span>
                        </div>
                        <div className="flex justify-between text-gray-500 pt-1 border-t border-red-100/60">
                          <span>Room:</span>
                          <span className="font-mono text-emerald-700 font-bold">{formatNumber(nonFtaRemaining)} MT</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Full Desktop Table */
        <div className="overflow-hidden bg-white rounded-xl shadow-xs border border-gray-200 animate-in fade-in duration-200">
          <div className="overflow-x-auto custom-scrollbar">
            <table className="min-w-full divide-y divide-gray-200 border-separate border-spacing-0">
              <thead className="bg-gray-50">
                <tr>
                  <th rowSpan={2} scope="col" className="px-4 sm:px-6 py-2.5 text-left text-xs font-bold text-gray-500 uppercase tracking-wider sticky left-0 bg-gray-50 z-20 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)] border-b border-gray-200">
                    Commodity
                  </th>
                  <th colSpan={5} scope="col" className="px-4 py-2 text-center text-xs font-bold text-blue-700 uppercase tracking-wider bg-blue-50 border-b border-blue-100 border-l border-gray-200">
                    Free Trade Agreement (FTA)
                  </th>
                  <th colSpan={5} scope="col" className="px-4 py-2 text-center text-xs font-bold text-red-700 uppercase tracking-wider bg-red-50 border-b border-red-100 border-l border-gray-200">
                    Non-Free Trade Agreement (NFTA)
                  </th>
                </tr>
                <tr>
                  {/* FTA Sub-headers */}
                  <th scope="col" className="px-3 py-1.5 text-right text-xs font-medium text-blue-600 bg-blue-50/30 border-b border-gray-200 border-l border-gray-200">
                    Max Quota<br/>(MT)
                  </th>
                  <th scope="col" className="px-3 py-1.5 text-center text-xs font-medium text-blue-600 bg-blue-50/30 border-b border-gray-200">
                    Max Share<br/>(%)
                  </th>
                  <th scope="col" className="px-3 py-1.5 text-right text-xs font-medium text-blue-600 bg-blue-50/30 border-b border-gray-200">
                    Current Util<br/>(MT)
                  </th>
                  <th scope="col" className="px-3 py-1.5 text-center text-xs font-medium text-blue-600 bg-blue-50/30 border-b border-gray-200">
                    Current Util<br/>(%)
                  </th>
                  <th scope="col" className="px-3 py-1.5 text-right text-xs font-medium text-blue-600 bg-blue-50/30 border-b border-gray-200">
                    Remaining<br/>(MT)
                  </th>

                  {/* Non-FTA Sub-headers */}
                  <th scope="col" className="px-3 py-1.5 text-right text-xs font-medium text-red-600 bg-red-50/30 border-b border-gray-200 border-l border-gray-200">
                    Max Quota<br/>(MT)
                  </th>
                  <th scope="col" className="px-3 py-1.5 text-center text-xs font-medium text-red-600 bg-red-50/30 border-b border-gray-200">
                    Max Share<br/>(%)
                  </th>
                  <th scope="col" className="px-3 py-1.5 text-right text-xs font-medium text-red-600 bg-red-50/30 border-b border-gray-200">
                    Current Util<br/>(MT)
                  </th>
                  <th scope="col" className="px-3 py-1.5 text-center text-xs font-medium text-red-600 bg-red-50/30 border-b border-gray-200">
                    Current Util<br/>(%)
                  </th>
                  <th scope="col" className="px-3 py-1.5 text-right text-xs font-medium text-red-600 bg-red-50/30 border-b border-gray-200">
                    Remaining<br/>(MT)
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {data.map((item, index) => {
                  const ftaRemaining = item.fta.quota - item.fta.allocation;
                  const nonFtaRemaining = item.nonFta.quota - item.nonFta.allocation;
                  const canJump = onJump && !EXCLUDED_FROM_ANALYSIS.includes(item.name);

                  return (
                    <tr key={item.id} className={index % 2 === 0 ? 'bg-white hover:bg-gray-50' : 'bg-gray-50/50 hover:bg-gray-50'}>
                      <td className="px-4 sm:px-6 py-2.5 whitespace-nowrap text-xs sm:text-sm font-medium text-gray-900 sticky left-0 bg-inherit z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)] border-r border-gray-100">
                        <div className="flex items-center gap-2 group">
                          <span className="text-xs text-gray-400 font-mono w-4">{item.id}</span>
                          <span className="max-w-[120px] md:max-w-none truncate">{item.name}</span>
                          {canJump && (
                            <button 
                              onClick={() => onJump(item.id)}
                              className="p-1 text-blue-500 hover:bg-blue-50 rounded opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                              title="View Country Analysis"
                            >
                              <ExternalLink size={13} />
                            </button>
                          )}
                        </div>
                      </td>
                      
                      {/* FTA Data */}
                      <td className="px-3 py-2.5 whitespace-nowrap text-xs text-right text-gray-500 border-l border-gray-100">
                        <div>{formatNumber(item.fta.quota)}</div>
                        {quotaChangesByCommodity[item.name]?.fta && (
                          <div className={`text-[10px] font-mono font-bold ${
                            quotaChangesByCommodity[item.name]!.fta!.delta >= 0 ? 'text-emerald-600' : 'text-red-600'
                          }`}>
                            {formatSignedDelta(quotaChangesByCommodity[item.name]!.fta!.delta)}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-xs text-center text-gray-500">{item.fta.maxCountryShare}%</td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-xs text-right text-gray-500">{formatNumber(item.fta.allocation)}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-xs text-center">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          item.fta.utilization > 90 ? 'bg-green-100 text-green-800' :
                          item.fta.utilization < 50 ? 'bg-yellow-100 text-yellow-800' :
                          'bg-blue-100 text-blue-800'
                        }`}>
                          {item.fta.utilization.toFixed(1)}%
                        </span>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-xs text-right text-gray-400 font-mono">{formatNumber(ftaRemaining)}</td>

                      {/* Non-FTA Data */}
                      <td className="px-3 py-2.5 whitespace-nowrap text-xs text-right text-gray-500 border-l border-gray-100">
                        <div>{formatNumber(item.nonFta.quota)}</div>
                        {quotaChangesByCommodity[item.name]?.nonFta && (
                          <div className={`text-[10px] font-mono font-bold ${
                            quotaChangesByCommodity[item.name]!.nonFta!.delta >= 0 ? 'text-emerald-600' : 'text-red-600'
                          }`}>
                            {formatSignedDelta(quotaChangesByCommodity[item.name]!.nonFta!.delta)}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-xs text-center text-gray-500">{item.nonFta.maxCountryShare}%</td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-xs text-right text-gray-500">{formatNumber(item.nonFta.allocation)}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-xs text-center">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          item.nonFta.utilization > 90 ? 'bg-green-100 text-green-800' :
                          item.nonFta.utilization < 50 ? 'bg-yellow-100 text-yellow-800' :
                          'bg-red-100 text-red-800'
                        }`}>
                          {item.nonFta.utilization.toFixed(1)}%
                        </span>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-xs text-right text-gray-400 font-mono">{formatNumber(nonFtaRemaining)}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="bg-gray-100 font-semibold text-gray-900 border-t-2 border-gray-300">
                <tr>
                  <td className="px-4 sm:px-6 py-2.5 whitespace-nowrap text-xs sm:text-sm sticky left-0 bg-gray-100 z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)] border-r border-gray-200">
                    Totals
                  </td>
                  {/* FTA Totals */}
                  <td className="px-3 py-2.5 whitespace-nowrap text-xs text-right border-l border-gray-200">{formatNumber(totals.ftaQuota)}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap text-xs text-center text-gray-400">-</td>
                  <td className="px-3 py-2.5 whitespace-nowrap text-xs text-right">{formatNumber(totals.ftaAlloc)}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap text-xs text-center">{ftaUtilTotal.toFixed(1)}%</td>
                  <td className="px-3 py-2.5 whitespace-nowrap text-xs text-right text-gray-500">{formatNumber(ftaRemainingTotal)}</td>

                  {/* Non-FTA Totals */}
                  <td className="px-3 py-2.5 whitespace-nowrap text-xs text-right border-l border-gray-200">{formatNumber(totals.nonFtaQuota)}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap text-xs text-center text-gray-400">-</td>
                  <td className="px-3 py-2.5 whitespace-nowrap text-xs text-right">{formatNumber(totals.nonFtaAlloc)}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap text-xs text-center">{nonFtaUtilTotal.toFixed(1)}%</td>
                  <td className="px-3 py-2.5 whitespace-nowrap text-xs text-right text-gray-500">{formatNumber(nonFtaRemainingTotal)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
