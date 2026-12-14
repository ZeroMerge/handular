import React from 'react';
import { ChevronRightIcon, ExclamationTriangleIcon } from '../components/ui/icons';
import { CustomDropdown } from '../components/ui/CustomDropdown';
import type { AdminRequestItem, ReviewItem } from '../types';

const CATEGORY_OPTIONS = [
  { value: 'ALL', label: 'All Categories' },
  { value: 'LAPTOPS', label: 'Laptops' },
  { value: 'PHONES', label: 'Phones' },
  { value: 'ACCESSORIES', label: 'Accessories' },
];

const STATUS_OPTIONS = [
  { value: 'ALL', label: 'All Statuses' },
  { value: 'BROADCASTED', label: 'Waiting for Sellers' },
  { value: 'COLLECTING_OFFERS', label: 'Reviewing' },
  { value: 'OFFERS_READY', label: 'Offers Ready' },
  { value: 'EXPIRED', label: 'Expired' },
];

interface RequestsPageProps {
  requests: AdminRequestItem[];
  filteredRequests: AdminRequestItem[];
  reviews: ReviewItem[];
  isRefreshing: boolean;
  categoryFilter: string;
  setCategoryFilter: (val: string) => void;
  statusFilter: string;
  setStatusFilter: (val: string) => void;
  getFriendlyStatus: (status: string) => string;
  onSelectRequest: (req: AdminRequestItem) => void;
  onOpenReview: (review: ReviewItem) => void;
  onGoToReviews: () => void;
}

export const RequestsPage: React.FC<RequestsPageProps> = ({
  requests,
  filteredRequests,
  reviews,
  isRefreshing,
  categoryFilter,
  setCategoryFilter,
  statusFilter,
  setStatusFilter,
  getFriendlyStatus,
  onSelectRequest,
  onOpenReview,
  onGoToReviews,
}) => (
  <div key="requests" className="bg-white rounded-[10px] p-6 space-y-5 animate-chat-morph">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <h2 className="text-xl sm:text-2xl font-normal text-[#10393b]">Requests</h2>

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="w-40 sm:w-44">
          <CustomDropdown
            options={CATEGORY_OPTIONS}
            value={categoryFilter}
            onChange={setCategoryFilter}
            buttonHeightClass="h-9"
          />
        </div>

        <div className="w-36 sm:w-40">
          <CustomDropdown
            options={STATUS_OPTIONS}
            value={statusFilter}
            onChange={setStatusFilter}
            buttonHeightClass="h-9"
          />
        </div>
      </div>
    </div>

    <div className="space-y-2.5">
      {isRefreshing && requests.length === 0 ? (
        <div className="space-y-2.5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="p-4 rounded-[6px] bg-[#eceae2] animate-pulse space-y-2">
              <div className="h-4 bg-[#e0ded6] rounded-[3px] w-1/4" />
              <div className="h-3 bg-[#e0ded6] rounded-[3px] w-1/2" />
            </div>
          ))}
        </div>
      ) : filteredRequests.length === 0 ? (
        <div className="p-10 text-center text-xs text-[#888888] font-normal">
          No requests match the selected filters.
        </div>
      ) : (
        filteredRequests.map((r) => (
          <div
            key={r.id}
            className="p-4 rounded-[6px] bg-[#eceae2] hover:bg-[#e4e1d7] transition-all"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-normal text-[#10393b]">
                    {r.publicToken}
                  </span>
                  <span className="text-xs font-normal text-[#10393b]">{r.buyerName}</span>
                  <span className="text-[11px] text-[#777777] font-mono">({r.buyerPhone})</span>
                  <span
                    className={`px-2 py-0.5 rounded-[3px] text-[10px] font-normal inline-flex items-center gap-1.5 ${
                      r.status === 'OFFERS_READY'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-white text-[#10393b]'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        r.status === 'OFFERS_READY' ? 'bg-emerald-600' : 'bg-[#ffad24]'
                      }`}
                    />
                    <span>{getFriendlyStatus(r.status)}</span>
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-[#666666] font-normal">
                  <span>{r.category}</span>
                  <span>•</span>
                  <span>Max ₦{Number(r.maxBudget).toLocaleString()}</span>
                  <span>•</span>
                  <span className="text-[#10393b] font-medium">
                    {r.offersReceived} {r.offersReceived === 1 ? 'Offer' : 'Offers'}
                  </span>
                  {r.pendingReviews > 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const rev = reviews.find(
                          (item) => item.requestId === r.id || item.requestToken === r.publicToken
                        );
                        if (rev) onOpenReview(rev);
                        else onGoToReviews();
                      }}
                      className="px-2 py-0.5 rounded-[4px] bg-[#ffad24]/20 text-[#b56e04] hover:bg-[#ffad24]/30 font-medium text-[10px] flex items-center gap-1 cursor-pointer transition-colors"
                      title="Candidate offer waiting for admin review"
                    >
                      <ExclamationTriangleIcon className="w-3 h-3 text-[#b56e04]" />
                      <span>{r.pendingReviews} in Review</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end shrink-0">
                <button
                  type="button"
                  onClick={() => onSelectRequest(r)}
                  className="h-8 px-3 rounded-[5px] bg-white hover:bg-[#FAF9F6] text-xs font-normal text-[#10393b] flex items-center justify-center gap-1.5 transition-all cursor-pointer"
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
);
