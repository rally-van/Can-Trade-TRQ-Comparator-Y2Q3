import React, { useMemo, useEffect, useRef, useState } from 'react';
import { CommodityData, CountryUtilization, VolumeDelta } from '../types';
import { 
  Globe, 
  ShieldAlert, 
  ArrowUpCircle, 
  ChevronUp, 
  ChevronDown, 
  List, 
  Activity, 
  TrendingUp, 
  TrendingDown, 
  ChevronLeft, 
  ChevronRight,
  Maximize2,
  Minimize2,
  Layers,
  Smartphone
} from 'lucide-react';

interface CountryBreakdownProps {
  data: CommodityData[];
  initialCommodityId?: string | null;
  significantChanges?: VolumeDelta[];
}

const HIDDEN_COMMODITIES = ['Carbon Steel Ingots', 'Steel Billets and Blooms'];

export const CountryBreakdown: React.FC<CountryBreakdownProps> = ({ 
  data, 
  initialCommodityId, 
  significantChanges = [] 
}) => {
  const scrollRefs = useRef<{ [key: string]: HTMLDivElement | null }>({});
  const headerRef = useRef<HTMLDivElement>(null);
  
  const [showShortcuts, setShowShortcuts] = useState(false);
  
  // Sorted data excluding hidden commodities
  const sortedData = useMemo(() => {
    return data
      .filter(item => !HIDDEN_COMMODITIES.includes(item.name))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [data]);

  // Selected commodity for focused / mobile fit view
  const [selectedId, setSelectedId] = useState<string>(() => {
    return initialCommodityId || (sortedData[0]?.id ?? '3');
  });

  // Partner selection in focus mode: 'both' | 'fta' | 'nonFta' (defaults to 'both' so mobile shows both as first priority)
  const [partnerType, setPartnerType] = useState<'both' | 'fta' | 'nonFta'>('both');

  // View mode: 'focus' (fits all info on screen without scrolling) vs 'all' (scrolling list of all commodities)
  // Auto-detect mobile screen on load to default to 'focus'
  const [viewMode, setViewMode] = useState<'focus' | 'all'>(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      return 'focus';
    }
    return 'all';
  });

  useEffect(() => {
    if (initialCommodityId) {
      setSelectedId(initialCommodityId);
      if (viewMode === 'all' && scrollRefs.current[initialCommodityId]) {
        const timer = setTimeout(() => {
          scrollRefs.current[initialCommodityId]?.scrollIntoView({
            behavior: 'smooth',
            block: 'start'
          });
        }, 150);
        return () => clearTimeout(timer);
      }
    }
  }, [initialCommodityId, viewMode]);

  const currentIndex = sortedData.findIndex(d => d.id === selectedId);
  const currentItem = sortedData[currentIndex] || sortedData[0];

  const handlePrevCommodity = () => {
    if (currentIndex > 0) {
      setSelectedId(sortedData[currentIndex - 1].id);
    } else {
      setSelectedId(sortedData[sortedData.length - 1].id);
    }
  };

  const handleNextCommodity = () => {
    if (currentIndex < sortedData.length - 1) {
      setSelectedId(sortedData[currentIndex + 1].id);
    } else {
      setSelectedId(sortedData[0].id);
    }
  };

  const formatNumber = (num: number) => new Intl.NumberFormat('en-CA', { maximumFractionDigits: 1 }).format(num / 1000);

  // Compact quota summary header
  const renderColumnHeader = (title: string, icon: React.ReactNode, quota: number, maxSharePercent: number, theme: 'blue' | 'red') => {
    const maxCountryQty = quota * (maxSharePercent / 100);
    const bgClass = theme === 'blue' ? 'bg-blue-100' : 'bg-red-100';
    const textClass = theme === 'blue' ? 'text-blue-700' : 'text-red-700';
    const borderClass = theme === 'blue' ? 'border-blue-100' : 'border-red-100';
    const subBgClass = theme === 'blue' ? 'bg-blue-50' : 'bg-red-50';

    return (
      <div className="mb-2 space-y-1.5 sm:mb-4 sm:space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <div className={`p-1 sm:p-1.5 ${bgClass} ${textClass} rounded-md sm:rounded-lg shrink-0`}>
              {icon}
            </div>
            <div className="min-w-0">
              <h4 className="font-semibold text-gray-900 leading-tight text-xs sm:text-sm truncate">{title}</h4>
              <div className="text-[10px] sm:text-xs text-gray-500">
                Total: <span className="font-mono font-medium text-gray-700">{formatNumber(quota)} MT</span>
              </div>
            </div>
          </div>
          <div className={`${subBgClass} px-2 py-1 rounded-md border ${borderClass} text-[10px] sm:text-xs shrink-0 flex items-center gap-1`}>
            <span className={`${textClass} font-medium hidden sm:inline`}>Max Cap:</span>
            <span className={`${textClass} font-mono font-semibold`}>
              {formatNumber(maxCountryQty)} MT ({maxSharePercent}%)
            </span>
          </div>
        </div>
      </div>
    );
  };

  // Render country table engineered to fit screen width with ZERO horizontal scroll
  const renderCountryList = (
    countries: CountryUtilization[] | undefined, 
    quota: number, 
    totalAllocation: number,
    maxSharePercent: number
  ) => {
    const remainingPool = Math.max(0, quota - totalAllocation);
    const remainingShare = quota > 0 ? (remainingPool / quota) * 100 : 0;
    const countryMaxCap = quota * (maxSharePercent / 100);

    const displayCountries = countries 
      ? [...countries].sort((a, b) => b.allocation - a.allocation) 
      : [];

    if (!countries || countries.length === 0) {
      return (
        <div className="flex flex-col gap-1.5 sm:gap-2">
          <div className="p-2 sm:p-2.5 bg-gray-50 rounded-lg border border-gray-100 flex justify-between items-center text-xs sm:text-sm">
            <span className="text-gray-500 font-medium">Remaining Pool Quota</span>
            <span className="font-mono font-semibold text-gray-700">{formatNumber(remainingPool)} MT</span>
          </div>
          <div className="p-2.5 sm:p-4 text-center text-gray-400 text-xs italic bg-gray-50 rounded-lg">
            No country-specific allocations yet.
          </div>
        </div>
      );
    }

    return (
      <div className="w-full">
        <table className="w-full table-fixed text-[11px] sm:text-sm text-left">
          <thead className="text-[10px] sm:text-xs text-gray-500 uppercase bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="w-[36%] px-2 sm:px-3 py-1.5 sm:py-2 font-semibold">Country</th>
              <th className="w-[23%] px-1 sm:px-2 py-1.5 sm:py-2 font-semibold text-right">Util (MT)</th>
              <th className="w-[17%] px-1 sm:px-2 py-1.5 sm:py-2 font-semibold text-right">Share</th>
              <th className="w-[24%] px-1 sm:px-2 py-1.5 sm:py-2 font-semibold text-right text-indigo-700">Room</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {displayCountries.map((c, idx) => {
              const specificCountryRoom = Math.max(0, countryMaxCap - c.allocation);
              const actualRoom = Math.min(specificCountryRoom, remainingPool);

              let roomDisplay: React.ReactNode = formatNumber(actualRoom);
              let roomStyle = "text-indigo-600 bg-indigo-50/40 font-semibold";

              if (remainingPool <= 0) {
                roomDisplay = <span className="text-[9px] uppercase font-bold text-red-600 bg-red-50 px-1 py-0.5 rounded">Full</span>;
                roomStyle = "";
              } else if (specificCountryRoom <= 0) {
                roomDisplay = <span className="text-[9px] uppercase font-bold text-amber-700 bg-amber-50 px-1 py-0.5 rounded">Cap</span>;
                roomStyle = "";
              }

              return (
                <tr key={idx} className="hover:bg-gray-50/50">
                  <td className="px-2 sm:px-3 py-1.5 sm:py-2 font-medium text-gray-900 truncate" title={c.country}>
                    {c.country}
                  </td>
                  <td className="px-1 sm:px-2 py-1.5 sm:py-2 text-right text-gray-600 font-mono whitespace-nowrap">
                    {formatNumber(c.allocation)}
                  </td>
                  <td className="px-1 sm:px-2 py-1.5 sm:py-2 text-right text-gray-600 font-medium whitespace-nowrap">
                    {c.share.toFixed(1)}%
                  </td>
                  <td className={`px-1 sm:px-2 py-1.5 sm:py-2 text-right font-mono whitespace-nowrap ${roomStyle}`}>
                    {roomDisplay}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot className="bg-gray-50/75 border-t border-gray-200 text-gray-700">
            <tr>
              <td className="px-2 sm:px-3 py-1.5 sm:py-2 font-bold text-gray-800 truncate">
                <span className="sm:hidden">Pool Rem.</span>
                <span className="hidden sm:inline">Total Pool Remaining</span>
              </td>
              <td className="px-1 sm:px-2 py-1.5 sm:py-2 text-right font-mono font-bold text-gray-900 whitespace-nowrap">
                {formatNumber(remainingPool)}
              </td>
              <td className="px-1 sm:px-2 py-1.5 sm:py-2 text-right text-gray-500 font-medium whitespace-nowrap">
                {remainingShare.toFixed(1)}%
              </td>
              <td className="px-1 sm:px-2 py-1.5 sm:py-2 text-right text-[10px] text-emerald-600 font-medium">
                {remainingPool > 0 ? 'Available' : 'Exhausted'}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    );
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // In Focus mode on mobile: renders a single commodity with clean controls that fit the viewport completely
  const renderFocusCommodity = (item: CommodityData) => {
    if (!item) return null;

    const itemChanges = significantChanges
      .filter(m => m.commodity === item.name)
      .sort((a, b) => b.date.localeCompare(a.date));

    return (
      <div className="bg-white rounded-xl shadow-xs border border-gray-200 overflow-hidden flex flex-col">
        {/* Commodity title and recent move banner */}
        <div className="bg-gray-50/90 px-3 py-2 sm:px-5 sm:py-3 border-b border-gray-200">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-600 text-white shrink-0">
                #{item.id}
              </span>
              <h3 className="text-sm sm:text-base font-bold text-gray-900 truncate">
                {item.name}
              </h3>
            </div>
            <span className="text-[10px] font-bold text-gray-400 shrink-0">
              {currentIndex + 1} of {sortedData.length}
            </span>
          </div>

          {itemChanges.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
              {itemChanges.slice(0, 1).map((m, i) => (
                <div 
                  key={i} 
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9px] sm:text-[10px] font-bold uppercase tracking-wider ${
                    m.delta > 0 
                      ? 'bg-red-50 text-red-700 border-red-100' 
                      : 'bg-green-50 text-green-700 border-green-100'
                  }`}
                >
                  <Activity size={10} className={m.delta > 0 ? 'text-red-500' : 'text-green-500'} />
                  <span>{m.type} Move:</span>
                  <span className="font-mono">
                    {m.delta > 0 ? '+' : ''}{formatNumber(m.delta)} MT
                  </span>
                  <span className="opacity-60 font-normal">({m.date})</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Partner segmented selector on mobile / focus view: Both (FTA & Non-FTA) is first priority */}
        <div className="p-2 sm:p-4 bg-white border-b border-gray-100">
          <div className="grid grid-cols-3 gap-1 bg-gray-100 p-1 rounded-lg">
            <button
              onClick={() => setPartnerType('both')}
              className={`py-1.5 px-1 sm:px-2 text-[11px] sm:text-xs font-bold rounded-md transition-all flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer ${
                partnerType === 'both'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200/60'
              }`}
              title="Compare Both FTA & Non-FTA"
            >
              <Layers size={13} className="shrink-0" />
              <span className="truncate">Both</span>
            </button>
            <button
              onClick={() => setPartnerType('fta')}
              className={`py-1.5 px-1 sm:px-2 text-[11px] sm:text-xs font-bold rounded-md transition-all flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer ${
                partnerType === 'fta'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200/60'
              }`}
            >
              <Globe size={13} className="shrink-0" />
              <span className="truncate">FTA ({item.fta.countries?.length || 0})</span>
            </button>
            <button
              onClick={() => setPartnerType('nonFta')}
              className={`py-1.5 px-1 sm:px-2 text-[11px] sm:text-xs font-bold rounded-md transition-all flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer ${
                partnerType === 'nonFta'
                  ? 'bg-red-600 text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200/60'
              }`}
            >
              <ShieldAlert size={13} className="shrink-0" />
              <span className="truncate">Non-FTA ({item.nonFta.countries?.length || 0})</span>
            </button>
          </div>
        </div>

        {/* Content area: fits perfectly without vertical or horizontal scrolling */}
        <div className="p-2 sm:p-4">
          {partnerType === 'both' && (
            <div className="space-y-3 sm:space-y-4 animate-in fade-in duration-200">
              {/* Both Partner Tables side-by-side on desktop, cleanly stacked on mobile */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 divide-y lg:divide-y-0 lg:divide-x divide-gray-200">
                <div className="pb-3 lg:pb-0 lg:pr-3">
                  {renderColumnHeader(
                    'FTA Partners', 
                    <Globe size={14} />, 
                    item.fta.quota, 
                    item.fta.maxCountryShare, 
                    'blue'
                  )}
                  {renderCountryList(
                    item.fta.countries, 
                    item.fta.quota, 
                    item.fta.allocation,
                    item.fta.maxCountryShare
                  )}
                </div>
                <div className="pt-3 lg:pt-0 lg:pl-3">
                  {renderColumnHeader(
                    'Non-FTA Partners', 
                    <ShieldAlert size={14} />, 
                    item.nonFta.quota, 
                    item.nonFta.maxCountryShare, 
                    'red'
                  )}
                  {renderCountryList(
                    item.nonFta.countries, 
                    item.nonFta.quota, 
                    item.nonFta.allocation,
                    item.nonFta.maxCountryShare
                  )}
                </div>
              </div>
            </div>
          )}

          {partnerType === 'fta' && (
            <div className="animate-in fade-in duration-200">
              {renderColumnHeader(
                'FTA Partners', 
                <Globe size={14} />, 
                item.fta.quota, 
                item.fta.maxCountryShare, 
                'blue'
              )}
              {renderCountryList(
                item.fta.countries, 
                item.fta.quota, 
                item.fta.allocation,
                item.fta.maxCountryShare
              )}
            </div>
          )}

          {partnerType === 'nonFta' && (
            <div className="animate-in fade-in duration-200">
              {renderColumnHeader(
                'Non-FTA Partners', 
                <ShieldAlert size={14} />, 
                item.nonFta.quota, 
                item.nonFta.maxCountryShare, 
                'red'
              )}
              {renderCountryList(
                item.nonFta.countries, 
                item.nonFta.quota, 
                item.nonFta.allocation,
                item.nonFta.maxCountryShare
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3 sm:space-y-6 relative">
      {/* Top Header & Navigation Bar */}
      <div 
        ref={headerRef}
        className="bg-white p-2.5 sm:p-4 rounded-xl border border-gray-200 shadow-xs transition-all duration-300"
      >
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <Globe className="text-indigo-600 shrink-0" size={18}/> 
              <h2 className="text-sm sm:text-lg font-bold text-gray-900 truncate">
                Country Analysis
              </h2>
              <span className="text-[10px] text-gray-400 font-medium hidden sm:inline">
                ({sortedData.length} Commodities)
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {/* Toggle between Single-Screen Focus Mode & All List */}
              <button
                onClick={() => setViewMode(viewMode === 'focus' ? 'all' : 'focus')}
                className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-xs font-semibold transition-all shadow-xs cursor-pointer ${
                  viewMode === 'focus'
                    ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                    : 'bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100'
                }`}
                title={viewMode === 'focus' ? 'Switch to list all commodities' : 'Fit single commodity to screen'}
              >
                {viewMode === 'focus' ? (
                  <>
                    <Smartphone size={13} className="text-indigo-600 shrink-0" />
                    <span className="text-[11px]">Screen Fit</span>
                  </>
                ) : (
                  <>
                    <List size={13} className="text-gray-600 shrink-0" />
                    <span className="text-[11px]">List All</span>
                  </>
                )}
              </button>

              {viewMode === 'all' && (
                <button 
                  onClick={() => setShowShortcuts(!showShortcuts)}
                  className="flex items-center gap-1 px-2 py-1 bg-gray-50 hover:bg-gray-100 text-gray-600 rounded-lg border border-gray-200 text-[11px] font-bold uppercase transition-all shadow-xs cursor-pointer"
                >
                  <List size={12} className="shrink-0" />
                  <span className="hidden sm:inline">Shortcuts</span>
                  {showShortcuts ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                </button>
              )}

              {viewMode === 'all' && (
                <button 
                  onClick={scrollToTop}
                  className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-full transition-all cursor-pointer"
                  title="Scroll to top"
                >
                  <ArrowUpCircle size={18} />
                </button>
              )}
            </div>
          </div>

          {/* Quick Commodity Selector dropdown with Prev / Next arrows */}
          {viewMode === 'focus' && (
            <div className="flex items-center gap-1.5 pt-1 border-t border-gray-100">
              <button
                onClick={handlePrevCommodity}
                className="p-1.5 rounded-lg border border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-700 transition-all cursor-pointer shrink-0"
                title="Previous commodity"
              >
                <ChevronLeft size={16} />
              </button>
              
              <div className="flex-1 min-w-0">
                <select
                  value={selectedId}
                  onChange={(e) => setSelectedId(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-300 rounded-lg text-xs sm:text-sm px-2.5 py-1.5 font-semibold text-gray-800 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 truncate cursor-pointer shadow-xs"
                >
                  {sortedData.map(d => (
                    <option key={d.id} value={d.id}>
                      #{d.id} {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <button
                onClick={handleNextCommodity}
                className="p-1.5 rounded-lg border border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-700 transition-all cursor-pointer shrink-0"
                title="Next commodity"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}

          {/* Shortcuts panel when in list mode */}
          {viewMode === 'all' && showShortcuts && (
            <div className="flex flex-wrap items-center gap-1 pt-2 border-t border-gray-100 animate-in fade-in slide-in-from-top-1 duration-200">
              {sortedData.map(d => {
                const moves = significantChanges.filter(m => m.commodity === d.name);
                const hasMove = moves.length > 0;
                
                return (
                  <button
                    key={d.id}
                    onClick={() => {
                      scrollRefs.current[d.id]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap transition-all border shadow-2xs flex items-center gap-1 cursor-pointer ${
                      selectedId === d.id 
                        ? 'bg-indigo-600 text-white border-indigo-400' 
                        : hasMove 
                          ? 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                          : 'bg-white text-gray-600 border-gray-200 hover:border-indigo-300 hover:bg-gray-50'
                    }`}
                  >
                    {hasMove && <Activity size={9} className="shrink-0" />}
                    <span>{d.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Main Display: Focus mode fits cleanly into the screen */}
      {viewMode === 'focus' ? (
        <div className="animate-in fade-in duration-200">
          {renderFocusCommodity(currentItem)}
        </div>
      ) : (
        /* List mode for all commodities: with horizontal scroll-free tables */
        <div className="grid grid-cols-1 gap-4 sm:gap-6">
          {sortedData.map((item) => {
            const itemChanges = significantChanges
              .filter(m => m.commodity === item.name)
              .sort((a, b) => b.date.localeCompare(a.date));

            return (
              <div 
                key={item.id} 
                ref={(el) => { scrollRefs.current[item.id] = el; }}
                className={`bg-white rounded-xl shadow-xs border transition-all duration-300 ${
                  selectedId === item.id ? 'border-indigo-400 ring-2 ring-indigo-100' : 'border-gray-200'
                } overflow-hidden`}
              >
                <div className="bg-gray-50 px-3 py-2.5 sm:px-6 sm:py-4 border-b border-gray-200">
                  <div className="flex flex-col gap-1 sm:gap-2">
                    <div className="flex items-center gap-2">
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                        selectedId === item.id ? 'bg-indigo-600 text-white' : 'bg-gray-200 text-gray-700'
                      }`}>#{item.id}</span>
                      <h3 className="text-sm sm:text-lg font-bold text-gray-900 truncate">{item.name}</h3>
                    </div>

                    {itemChanges.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                        {itemChanges.slice(0, 2).map((m, i) => (
                          <div 
                            key={i} 
                            className={`flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9px] sm:text-[10px] font-bold uppercase tracking-wider ${
                              m.delta > 0 
                                ? 'bg-red-50 text-red-700 border-red-100' 
                                : 'bg-green-50 text-green-700 border-green-100'
                            }`}
                          >
                            <Activity size={10} className={m.delta > 0 ? 'text-red-500' : 'text-green-500'} />
                            <span>{m.type}:</span>
                            <span className="font-mono">
                              {m.delta > 0 ? '+' : ''}{formatNumber(m.delta)} MT
                            </span>
                            <span className="opacity-60 font-normal">({m.date})</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                
                <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-gray-200">
                  <div className="p-2.5 sm:p-4">
                    {renderColumnHeader(
                      'FTA Partners', 
                      <Globe size={14} />, 
                      item.fta.quota, 
                      item.fta.maxCountryShare, 
                      'blue'
                    )}
                    {renderCountryList(
                      item.fta.countries, 
                      item.fta.quota, 
                      item.fta.allocation,
                      item.fta.maxCountryShare
                    )}
                  </div>

                  <div className="p-2.5 sm:p-4">
                    {renderColumnHeader(
                      'Non-FTA Partners', 
                      <ShieldAlert size={14} />, 
                      item.nonFta.quota, 
                      item.nonFta.maxCountryShare, 
                      'red'
                    )}
                    {renderCountryList(
                      item.nonFta.countries, 
                      item.nonFta.quota, 
                      item.nonFta.allocation,
                      item.nonFta.maxCountryShare
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
