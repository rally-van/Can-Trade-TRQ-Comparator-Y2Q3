import React from 'react';

interface SummaryCardProps {
  title: string;
  valueFTA: string;
  valueNonFTA: string;
  icon: React.ReactNode;
}

export const SummaryCard: React.FC<SummaryCardProps> = ({ title, valueFTA, valueNonFTA, icon }) => {
  const isDelta = title.toLowerCase().includes('change');

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 flex flex-col justify-between hover:shadow-md transition-shadow">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide">{title}</h3>
        <div className="p-2 bg-gray-50 rounded-lg text-gray-600">
          {icon}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 border-t border-gray-100 pt-4">
        <div>
          <p className="text-xs text-gray-400 mb-1">FTA (Free Trade)</p>
          <p className={`text-2xl font-bold ${isDelta ? (valueFTA.includes('-') ? 'text-red-500' : 'text-green-500') : 'text-blue-600'}`}>
            {valueFTA}
          </p>
        </div>
        <div className="border-l border-gray-100 pl-4">
          <p className="text-xs text-gray-400 mb-1">Non-FTA (WTO)</p>
          <p className={`text-2xl font-bold ${isDelta ? (valueNonFTA.includes('-') ? 'text-red-500' : 'text-green-500') : 'text-red-600'}`}>
            {valueNonFTA}
          </p>
        </div>
      </div>
    </div>
  );
};