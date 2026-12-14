import React from 'react';
import { ChevronRightIcon } from '../components/ui/icons';
import type { AdminRequestItem, DashboardMetrics, ReviewItem, SellerRecord } from '../types';

interface DashboardPageProps {
  metrics: DashboardMetrics | null;
  requests: AdminRequestItem[];
  reviews: ReviewItem[];
  sellers: SellerRecord[];
  isRefreshing: boolean;
  getFriendlyStatus: (status: string) => string;
  onViewAllRequests: () => void;
  onSelectRequest: (req: AdminRequestItem) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  metrics,
  requests,
  reviews,
  sellers,
  isRefreshing,
  getFriendlyStatus,
  onViewAllRequests,
  onSelectRequest,
}) => (
  <div key="dashboard" className="space-y-6 animate-chat-morph">
    <div className="flex items-center justify-between">
      <h1 className="text-xl sm:text-2xl font-normal text-[#10393b]">Dashboard</h1>
    </div>

    {/* KPI Cards */}
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="bg-white rounded-[10px] p-5">
        <span className="block text-xs font-normal text-[#888888] uppercase tracking-wider mb-1">
          Active Requests
        </span>
        <span className="text-3xl font-normal text-[#10393b] font-mono">
          {metrics ? metrics.activeRequests : requests.length}
        </span>
      </div>

      <div className="bg-white rounded-[10px] p-5">
        <span className="block text-xs font-normal text-[#888888] uppercase tracking-wider mb-1">
          Pending Reviews
        </span>
        <span className="text-3xl font-normal text-[#ffad24] font-mono">{reviews.length}</span>
      </div>

      <div className="bg-white rounded-[10px] p-5">
        <span className="block text-xs font-normal text-[#888888] uppercase tracking-wider mb-1">
          Vendors
        </span>
        <span className="text-3xl font-normal text-[#10393b] font-mono">{sellers.length}</span>
      </div>

      <div className="bg-white rounded-[10px] p-5">
        <span className="block text-xs font-normal text-[#888888] uppercase tracking-wider mb-1">
          Total Sales
        </span>
        <span className="text-3xl font-normal text-emerald-600 font-mono">
          ₦{metrics ? Number(metrics.totalVolume).toLocaleString() : '0'}
        </span>
      </div>
    </div>

    {/* Recent Requests Section */}
    <div className="bg-white rounded-[10px] p-6">
      <div className="flex items-center justify-between mb-5">
        <h3 className="text-sm font-normal text-[#10393b]">Recent Requests</h3>
        <button
          onClick={onViewAllRequests}
          className="text-xs text-[#10393b] hover:text-[#154b4d] font-normal flex items-center gap-1 cursor-pointer"
        >
          <span>View all</span>
          <ChevronRightIcon className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="space-y-2.5">
        {isRefreshing && requests.length === 0 ? (
          <div className="space-y-2.5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="p-4 rounded-[6px] bg-[#eceae2] animate-pulse space-y-2">
                <div className="h-4 bg-[#e0ded6] rounded-[3px] w-1/4" />
                <div className="h-3 bg-[#e0ded6] rounded-[3px] w-1/2" />
              </div>
            ))}
          </div>
        ) : (
          requests.slice(0, 5).map((req) => (
            <div
              key={req.id}
              className="p-4 rounded-[6px] bg-[#eceae2] hover:bg-[#e4e1d7] transition-all"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-[6px] bg-white flex items-center justify-center text-sm font-normal text-[#10393b] shrink-0">
                    {req.category === 'LAPTOPS' ? '💻' : '📱'}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-normal text-[#10393b]">
                        {req.publicToken}
                      </span>
                      <span className="text-xs text-[#333333] font-normal truncate">
                        {req.buyerName}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-[3px] bg-white text-[#555555] font-normal">
                        Max ₦{Number(req.maxBudget).toLocaleString()}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-[3px] bg-white text-[#10393b] font-normal">
                        {getFriendlyStatus(req.status)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end shrink-0">
                  <button
                    type="button"
                    onClick={() => onSelectRequest(req)}
                    className="h-8 px-3 rounded-[5px] bg-white hover:bg-[#FAF9F6] text-xs font-normal text-[#10393b] flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    <span>View</span>
                    <ChevronRightIcon className="w-3.5 h-3.5 text-[#777777]" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  </div>
);
