import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';
import { CommodityData } from '../types';

interface ComparisonChartProps {
  data: CommodityData[];
}

export const ComparisonChart: React.FC<ComparisonChartProps> = ({ data }) => {
  const chartData = data.map(item => ({
    name: item.name,
    'FTA Utilization': item.fta.utilization,
    'Non-FTA Utilization': item.nonFta.utilization,
  }));

  // Dynamically calculate width based on number of items to ensure readability (approx 60px per item)
  const minWidth = data.length * 60;

  return (
    <div className="w-full bg-white p-4 rounded-xl shadow-sm border border-gray-100">
      <h3 className="text-lg font-semibold text-gray-800 mb-4">Utilization Rate Comparison (%)</h3>
      <div className="w-full h-[400px] overflow-x-auto custom-scrollbar">
        <div style={{ width: `${Math.max(100, minWidth / 10)}%`, minWidth: '100%', height: '100%' }}>
            <ResponsiveContainer width="100%" height="100%">
            <BarChart
                data={chartData}
                margin={{
                top: 5,
                right: 30,
                left: 20,
                bottom: 80, // Increased bottom margin for labels
                }}
            >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis 
                dataKey="name" 
                angle={-45} 
                textAnchor="end" 
                height={80} 
                interval={0}
                tick={{fontSize: 11, fill: '#64748b'}}
                />
                <YAxis 
                label={{ value: '% Utilization', angle: -90, position: 'insideLeft', fill: '#64748b' }} 
                tick={{fill: '#64748b'}}
                />
                <Tooltip 
                cursor={{fill: '#f1f5f9'}}
                contentStyle={{borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'}}
                />
                <Legend verticalAlign="top" height={36}/>
                <Bar dataKey="FTA Utilization" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Non-FTA Utilization" fill="#ef4444" radius={[4, 4, 0, 0]} />
            </BarChart>
            </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
