import React from 'react';
import { ChevronRightIcon, ExclamationTriangleIcon } from '../components/ui/icons';
import { Button } from '../components/ui/button';
import type { DealRecord } from '../types';

interface DealsPageProps {
  deals: DealRecord[];
  dealsFilter: 'ALL' | 'IN_PROGRESS' | 'INSPECTION' | 'SUCCESSFUL' | 'DISPUTED';
  setDealsFilter: (filter: 'ALL' | 'IN_PROGRESS' | 'INSPECTION' | 'SUCCESSFUL' | 'DISPUTED') => void;
  onManageDeal: (deal: DealRecord) => void;
}

export const DealsPage: React.FC<DealsPageProps> = ({
  deals,
  dealsFilter,
  setDealsFilter,
  onManageDeal,
}) => (
  <div key="deals" className="bg-white rounded-[10px] p-6 sm:p-8 space-y-6 animate-chat-morph">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <h2 className="text-xl sm:text-2xl font-normal text-[#10393b]">Deals</h2>
        <p className="text-xs text-[#777777] font-normal mt-0.5">
          Track device verification stages, campus drop-off handovers, and student dispute resolutions
        </p>
      </div>
    </div>

    {/* KPI Metrics */}
    <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
      <div className="p-4 rounded-[8px] bg-[#eceae2]">
        <span className="block text-[11px] font-normal text-[#777777] uppercase tracking-wider">
          Total Sourced
        </span>
        <span className="text-2xl font-normal text-[#10393b] font-mono mt-1 block">
          {deals.length}
        </span>
      </div>
      <div className="p-4 rounded-[8px] bg-[#eceae2]">
        <span className="block text-[11px] font-normal text-[#777777] uppercase tracking-wider">
          In Inspection
        </span>
        <span className="text-2xl font-normal text-blue-700 font-mono mt-1 block">
          {deals.filter((d) => d.status === 'INSPECTION').length}
        </span>
      </div>
      <div className="p-4 rounded-[8px] bg-[#eceae2]">
        <span className="block text-[11px] font-normal text-[#777777] uppercase tracking-wider">
          Completed
        </span>
        <span className="text-2xl font-normal text-emerald-700 font-mono mt-1 block">
          {deals.filter((d) => d.status === 'SUCCESSFUL' || d.status === 'COMPLETED').length}
        </span>
      </div>
      <div className="p-4 rounded-[8px] bg-[#eceae2]">
        <span className="block text-[11px] font-normal text-[#777777] uppercase tracking-wider">
          Disputed
        </span>
        <span className="text-2xl font-normal text-red-600 font-mono mt-1 block">
          {deals.filter((d) => d.status === 'DISPUTED').length}
        </span>
      </div>
    </div>

    {/* Deals Filter Tabs */}
    <div className="flex flex-wrap items-center gap-2 border-b border-[#eceae2] pb-3">
      {[
        { key: 'ALL', label: `All Deals (${deals.length})` },
        {
          key: 'IN_PROGRESS',
          label: `Sourced / Reserved (${deals.filter((d) => d.status === 'IN_PROGRESS').length})`,
        },
        {
          key: 'INSPECTION',
          label: `In Inspection (${deals.filter((d) => d.status === 'INSPECTION').length})`,
        },
        {
          key: 'SUCCESSFUL',
          label: `Completed (${
            deals.filter((d) => d.status === 'SUCCESSFUL' || d.status === 'COMPLETED').length
          })`,
        },
        {
          key: 'DISPUTED',
          label: `Disputed (${deals.filter((d) => d.status === 'DISPUTED').length})`,
        },
      ].map((tab) => (
        <button
          key={tab.key}
          type="button"
          onClick={() => setDealsFilter(tab.key as any)}
          className={`px-3 py-1.5 rounded-[5px] text-xs font-normal transition-all cursor-pointer ${
            dealsFilter === tab.key
              ? 'bg-[#10393b] text-white'
              : 'bg-[#eceae2] text-[#666666] hover:text-[#10393b]'
          }`}
        >
          {tab.label}
        </button>
      ))}
    </div>

    {/* Deals Data List */}
    <div className="space-y-3">
      {deals
        .filter((d) => {
          if (dealsFilter === 'ALL') return true;
          if (dealsFilter === 'IN_PROGRESS') return d.status === 'IN_PROGRESS';
          if (dealsFilter === 'INSPECTION') return d.status === 'INSPECTION';
          if (dealsFilter === 'SUCCESSFUL')
            return d.status === 'SUCCESSFUL' || d.status === 'COMPLETED';
          if (dealsFilter === 'DISPUTED') return d.status === 'DISPUTED';
          return true;
        })
        .map((deal) => (
          <div
            key={deal.id}
            className="p-4 sm:p-5 rounded-[8px] bg-[#eceae2] hover:bg-[#e4e1d7] transition-all flex flex-col md:flex-row md:items-center justify-between gap-4"
          >
            <div className="space-y-1.5 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-normal text-[#10393b] bg-white px-2 py-0.5 rounded-[3px]">
                  #{deal.offer?.request?.publicToken || deal.id.slice(0, 8)}
                </span>
                <span className="text-sm font-medium text-[#10393b]">
                  {deal.offer?.brand} {deal.offer?.model}
                </span>
                <span className="text-xs text-[#666666]">• {deal.offer?.conditionGrade}</span>
                <span
                  className={`px-2 py-0.5 rounded-[3px] text-[10px] font-normal inline-flex items-center gap-1 ${
                    deal.status === 'SUCCESSFUL' || deal.status === 'COMPLETED'
                      ? 'bg-emerald-100 text-emerald-800'
                      : deal.status === 'DISPUTED'
                      ? 'bg-red-100 text-red-800'
                      : deal.status === 'INSPECTION'
                      ? 'bg-blue-100 text-blue-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      deal.status === 'SUCCESSFUL' || deal.status === 'COMPLETED'
                        ? 'bg-emerald-600'
                        : deal.status === 'DISPUTED'
                        ? 'bg-red-600'
                        : deal.status === 'INSPECTION'
                        ? 'bg-blue-600'
                        : 'bg-amber-600'
                    }`}
                  />
                  <span>
                    {deal.status === 'SUCCESSFUL' || deal.status === 'COMPLETED'
                      ? 'Completed'
                      : deal.status === 'DISPUTED'
                      ? 'Disputed'
                      : deal.status === 'INSPECTION'
                      ? 'Inspection in Progress'
                      : 'Deal Sourced'}
                  </span>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#555555]">
                <span>
                  Student: <strong>{deal.offer?.request?.buyerName}</strong> (
                  {deal.offer?.request?.buyerPhone})
                </span>
                <span>•</span>
                <span>
                  Vendor: <strong>{deal.offer?.seller?.businessName}</strong> (
                  {deal.offer?.seller?.physicalLocation || 'Campus Store'})
                </span>
              </div>

              {deal.status === 'DISPUTED' && deal.disputeReason && (
                <div className="text-xs text-red-700 bg-red-100/60 p-2.5 rounded-[5px] mt-1 flex items-start gap-1.5">
                  <ExclamationTriangleIcon className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>Dispute Reason: &quot;{deal.disputeReason}&quot;</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between md:justify-end gap-4 shrink-0">
              <div className="text-right">
                <span className="block text-[10px] text-[#777777] uppercase font-normal">
                  Agreed Price
                </span>
                <span className="text-base font-normal font-mono text-[#10393b]">
                  ₦{Number(deal.finalAgreedPrice).toLocaleString()}
                </span>
              </div>

              <Button variant="primary" size="sm" onClick={() => onManageDeal(deal)}>
                <span>Manage</span>
                <ChevronRightIcon className="w-3.5 h-3.5 ml-1" />
              </Button>
            </div>
          </div>
        ))}
    </div>
  </div>
);
