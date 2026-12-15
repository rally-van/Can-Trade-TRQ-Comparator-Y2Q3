import { CommodityData } from './types';

export const TRQ_DATA: CommodityData[] = [
  {
    id: '1',
    name: 'Carbon Steel Ingots',
    category: 'Steel',
    fta: { quota: 92400, maxCountryShare: 77, allocation: 0, utilization: 0.00 },
    nonFta: { quota: 5600, maxCountryShare: 97, allocation: 0, utilization: 0.00 },
  },
  {
    id: '2',
    name: 'Steel Billets and Blooms',
    category: 'Steel',
    fta: { quota: 17649400, maxCountryShare: 40, allocation: 0, utilization: 0.00 },
    nonFta: { 
      quota: 30472500, maxCountryShare: 70, allocation: 16462, utilization: 0.05,
      countries: [
        { country: 'China', allocation: 16462, share: 0.05 }
      ]
    },
  },
  {
    id: '3',
    name: 'Hot-Rolled Sheet',
    category: 'Steel',
    fta: { 
      quota: 9523100, maxCountryShare: 67, allocation: 1211840, utilization: 12.73,
      countries: [
        { country: 'Korea, Republic of', allocation: 1211840, share: 12.73 }
      ]
    },
    nonFta: { 
      quota: 2370500, maxCountryShare: 41, allocation: 770435, utilization: 32.50,
      countries: [
        { country: 'Taiwan', allocation: 770435, share: 32.50 }
      ]
    },
  },
  {
    id: '4',
    name: 'Floor Plate',
    category: 'Steel',
    fta: { quota: 33400, maxCountryShare: 66, allocation: 0, utilization: 0.00 },
    nonFta: { quota: 2400, maxCountryShare: 98, allocation: 0, utilization: 0.00 },
  },
  {
    id: '5',
    name: 'Steel Plate',
    category: 'Steel',
    fta: { 
      quota: 54354900, maxCountryShare: 30, allocation: 710291, utilization: 1.31,
      countries: [
        { country: 'Australia', allocation: 343077, share: 0.63 },
        { country: 'Austria', allocation: 41540, share: 0.08 },
        { country: 'Germany', allocation: 75681, share: 0.14 },
        { country: 'Malaysia', allocation: 249993, share: 0.46 }
      ]
    },
    nonFta: { 
      quota: 5201200, maxCountryShare: 36, allocation: 2851544, utilization: 54.82,
      countries: [
        { country: 'China', allocation: 909267, share: 17.48 },
        { country: 'Taiwan', allocation: 69845, share: 1.34 },
        { country: 'Türkiye', allocation: 1872432, share: 36.00 }
      ]
    },
  },
  {
    id: '6',
    name: 'Cold-Rolled Sheet',
    category: 'Steel',
    fta: { 
      quota: 1832600, maxCountryShare: 32, allocation: 949949, utilization: 51.84,
      countries: [
        { country: 'Australia', allocation: 584820, share: 31.91 },
        { country: 'Sweden', allocation: 365129, share: 19.92 }
      ]
    },
    nonFta: { quota: 6164400, maxCountryShare: 92, allocation: 0, utilization: 0.00 },
  },
  {
    id: '7',
    name: 'Tin',
    category: 'Steel',
    fta: { quota: 2156400, maxCountryShare: 56, allocation: 0, utilization: 0.00 },
    nonFta: { 
      quota: 382900, maxCountryShare: 84, allocation: 305121, utilization: 79.69,
      countries: [
        { country: 'China', allocation: 186230, share: 48.64 },
        { country: 'Taiwan', allocation: 118891, share: 31.05 }
      ]
    },
  },
  {
    id: '8',
    name: 'Coated Steel Sheet',
    category: 'Steel',
    fta: { 
      quota: 31128200, maxCountryShare: 25, allocation: 8676850, utilization: 27.87,
      countries: [
        { country: 'Australia', allocation: 4071490, share: 13.08 },
        { country: 'Korea, Republic of', allocation: 648340, share: 2.08 },
        { country: 'Malaysia', allocation: 559820, share: 1.80 },
        { country: 'New Zealand', allocation: 3397200, share: 10.91 }
      ]
    },
    nonFta: { 
      quota: 18732800, maxCountryShare: 37, allocation: 1933845, utilization: 10.32,
      countries: [
        { country: 'China', allocation: 20090, share: 0.11 },
        { country: 'Pakistan', allocation: 366224, share: 1.95 },
        { country: 'Saudi Arabia', allocation: 247611, share: 1.32 },
        { country: 'Taiwan', allocation: 975125, share: 5.21 },
        { country: 'United Arab Emirates', allocation: 324795, share: 1.73 }
      ]
    },
  },
  {
    id: '9',
    name: 'Pre-Painted',
    category: 'Steel',
    fta: { 
      quota: 23763800, maxCountryShare: 90, allocation: 23763800, utilization: 100.00,
      countries: [
        { country: 'Korea, Republic of', allocation: 20833613, share: 87.67 },
        { country: 'Vietnam', allocation: 673919, share: 2.84 },
        { country: 'Other Partners', allocation: 2256268, share: 9.49 }
      ]
    },
    nonFta: { 
      quota: 3466000, maxCountryShare: 58, allocation: 2172354, utilization: 62.68,
      countries: [
        { country: 'China', allocation: 162074, share: 4.68 },
        { country: 'Taiwan', allocation: 2010280, share: 58.00 }
      ]
    },
  },
  {
    id: '10',
    name: 'Rebar',
    category: 'Steel',
    fta: { 
      quota: 28710400, maxCountryShare: 45, allocation: 14898199, utilization: 51.89,
      countries: [
        { country: 'Germany', allocation: 4495590, share: 15.66 },
        { country: 'Netherlands', allocation: 201914, share: 0.70 },
        { country: 'Peru', allocation: 26498, share: 0.09 },
        { country: 'Portugal', allocation: 10174197, share: 35.44 }
      ]
    },
    nonFta: { 
      quota: 13445100, maxCountryShare: 29, allocation: 13243413, utilization: 98.50,
      countries: [
        { country: 'Cambodia', allocation: 3899079, share: 29.00 },
        { country: 'China', allocation: 24660, share: 0.18 },
        { country: 'India', allocation: 1006785, share: 7.49 },
        { country: 'Indonesia', allocation: 3899079, share: 29.00 },
        { country: 'Sri Lanka', allocation: 3899079, share: 29.00 },
        { country: 'Taiwan', allocation: 74817, share: 0.56 },
        { country: 'United Arab Emirates', allocation: 439914, share: 3.27 }
      ]
    },
  },
  {
    id: '11',
    name: 'Hot-Rolled Bar',
    category: 'Steel',
    fta: { 
      quota: 8750300, maxCountryShare: 58, allocation: 2302829, utilization: 26.32,
      countries: [
        { country: 'Germany', allocation: 1866017, share: 21.33 },
        { country: 'Italy', allocation: 20579, share: 0.24 },
        { country: 'Korea, Republic of', allocation: 271830, share: 3.11 },
        { country: 'Romania', allocation: 22151, share: 0.25 },
        { country: 'Spain', allocation: 122122, share: 1.40 },
        { country: 'Sweden', allocation: 130, share: 0.00 }
      ]
    },
    nonFta: { 
      quota: 7281700, maxCountryShare: 39, allocation: 870068, utilization: 11.95,
      countries: [
        { country: 'China', allocation: 27401, share: 0.38 },
        { country: 'Taiwan', allocation: 842667, share: 11.57 }
      ]
    },
  },
  {
    id: '12',
    name: 'Wire Rod',
    category: 'Steel',
    fta: { 
      quota: 16514800, maxCountryShare: 59, allocation: 9249014, utilization: 56.00,
      countries: [
        { country: 'Germany', allocation: 317944, share: 1.93 },
        { country: 'Malaysia', allocation: 8931070, share: 54.08 }
      ]
    },
    nonFta: { quota: 1571700, maxCountryShare: 45, allocation: 0, utilization: 0.00 },
  },
  {
    id: '13',
    name: 'Cold Finished Bars',
    category: 'Steel',
    fta: { 
      quota: 6559300, maxCountryShare: 39, allocation: 116202, utilization: 1.77,
      countries: [
        { country: 'Italy', allocation: 21196, share: 0.32 },
        { country: 'Sweden', allocation: 21500, share: 0.33 },
        { country: 'United Kingdom', allocation: 73506, share: 1.12 }
      ]
    },
    nonFta: { 
      quota: 214400, maxCountryShare: 54, allocation: 148718, utilization: 69.36,
      countries: [
        { country: 'Brazil', allocation: 36358, share: 16.96 },
        { country: 'Taiwan', allocation: 16649, share: 7.77 },
        { country: 'Türkiye', allocation: 95711, share: 44.64 }
      ]
    },
  },
  {
    id: '14',
    name: 'Structural Steel',
    category: 'Steel',
    fta: { quota: 3467600, maxCountryShare: 69, allocation: 0, utilization: 0.00 },
    nonFta: { 
      quota: 4674200, maxCountryShare: 55, allocation: 799735, utilization: 17.11,
      countries: [
        { country: 'Taiwan', allocation: 723675, share: 15.48 },
        { country: 'Türkiye', allocation: 76060, share: 1.63 }
      ]
    },
  },
  {
    id: '15',
    name: 'Steel Wire',
    category: 'Steel',
    fta: { 
      quota: 7370100, maxCountryShare: 24, allocation: 308471, utilization: 4.19,
      countries: [
        { country: 'France', allocation: 59293, share: 0.80 },
        { country: 'Japan', allocation: 33231, share: 0.45 },
        { country: 'Korea, Republic of', allocation: 179278, share: 2.43 },
        { country: 'Vietnam', allocation: 36669, share: 0.50 }
      ]
    },
    nonFta: { 
      quota: 4114600, maxCountryShare: 70, allocation: 320197, utilization: 7.78,
      countries: [
        { country: 'Egypt', allocation: 105232, share: 2.56 },
        { country: 'India', allocation: 141476, share: 3.44 },
        { country: 'Thailand', allocation: 73489, share: 1.79 }
      ]
    },
  },
  {
    id: '16',
    name: 'Stainless Steel Ingots',
    category: 'Steel',
    fta: { quota: 1100, maxCountryShare: 83, allocation: 0, utilization: 0.00 },
    nonFta: { quota: 100, maxCountryShare: 75, allocation: 0, utilization: 0.00 },
  },
  {
    id: '17',
    name: 'Stainless Steel Billets and Blooms',
    category: 'Steel',
    fta: { quota: 5800, maxCountryShare: 57, allocation: 0, utilization: 0.00 },
    nonFta: { quota: 892900, maxCountryShare: 99, allocation: 0, utilization: 0.00 },
  },
  {
    id: '18',
    name: 'Line Pipe',
    category: 'Steel',
    fta: { 
      quota: 6248600, maxCountryShare: 45, allocation: 3215980, utilization: 51.47,
      countries: [
        { country: 'Germany', allocation: 100373, share: 1.61 },
        { country: 'Japan', allocation: 511423, share: 8.18 },
        { country: 'Korea, Republic of', allocation: 2604184, share: 41.68 }
      ]
    },
    nonFta: { 
      quota: 2472000, maxCountryShare: 59, allocation: 1556825, utilization: 62.98,
      countries: [
        { country: 'India', allocation: 1458480, share: 59.00 },
        { country: 'Thailand', allocation: 71385, share: 2.89 },
        { country: 'United Arab Emirates', allocation: 26960, share: 1.09 }
      ]
    },
  },
  {
    id: '19',
    name: 'Oil Country Tubular Goods',
    category: 'Steel',
    fta: { 
      quota: 9800800, maxCountryShare: 86, allocation: 933150, utilization: 9.52,
      countries: [
        { country: 'Italy', allocation: 516378, share: 5.27 },
        { country: 'Japan', allocation: 416772, share: 4.25 }
      ]
    },
    nonFta: { 
      quota: 3126500, maxCountryShare: 53, allocation: 628914, utilization: 20.12,
      countries: [
        { country: 'Argentina', allocation: 554452, share: 17.73 },
        { country: 'Thailand', allocation: 74462, share: 2.38 }
      ]
    },
  },
  {
    id: '20',
    name: 'Standard Pipe',
    category: 'Steel',
    fta: { 
      quota: 13489500, maxCountryShare: 58, allocation: 9944405, utilization: 73.72,
      countries: [
        { country: 'Germany', allocation: 76465, share: 0.57 },
        { country: 'Japan', allocation: 274969, share: 2.04 },
        { country: 'Korea, Republic of', allocation: 5870620, share: 43.52 },
        { country: 'Vietnam', allocation: 3722351, share: 27.59 }
      ]
    },
    nonFta: { 
      quota: 10369200, maxCountryShare: 21, allocation: 7942381, utilization: 76.60,
      countries: [
        { country: 'China', allocation: 81626, share: 0.79 },
        { country: 'India', allocation: 2177532, share: 21.00 },
        { country: 'Qatar', allocation: 458768, share: 4.42 },
        { country: 'Taiwan', allocation: 623570, share: 6.01 },
        { country: 'Thailand', allocation: 2092974, share: 20.18 },
        { country: 'Türkiye', allocation: 1984090, share: 19.13 },
        { country: 'United Arab Emirates', allocation: 523821, share: 5.05 }
      ]
    },
  },
  {
    id: '21',
    name: 'Large Diameter Line Pipe',
    category: 'Steel',
    fta: { 
      quota: 10693500, maxCountryShare: 76, allocation: 5877519, utilization: 54.96,
      countries: [
        { country: 'Korea, Republic of', allocation: 5877519, share: 54.96 }
      ]
    },
    nonFta: { quota: 927900, maxCountryShare: 70, allocation: 0, utilization: 0.00 },
  },
  {
    id: '22',
    name: 'Piling Pipe',
    category: 'Steel',
    fta: { quota: 800, maxCountryShare: 77, allocation: 0, utilization: 0.00 },
    nonFta: { 
      quota: 2689800, maxCountryShare: 92, allocation: 1243195, utilization: 46.22,
      countries: [
        { country: 'China', allocation: 1243195, share: 46.22 }
      ]
    },
  },
  {
    id: '23',
    name: 'Hollow Structural Sections',
    category: 'Steel',
    fta: { 
      quota: 2776900, maxCountryShare: 41, allocation: 1324947, utilization: 47.71,
      countries: [
        { country: 'Germany', allocation: 186418, share: 6.71 },
        { country: 'Japan', allocation: 1138529, share: 41.00 }
      ]
    },
    nonFta: { 
      quota: 2398500, maxCountryShare: 40, allocation: 1459489, utilization: 60.85,
      countries: [
        { country: 'China', allocation: 793561, share: 33.09 },
        { country: 'India', allocation: 17055, share: 0.71 },
        { country: 'Taiwan', allocation: 83839, share: 3.50 },
        { country: 'United Arab Emirates', allocation: 565034, share: 23.56 }
      ]
    },
  }
];
