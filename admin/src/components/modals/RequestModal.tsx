import React from 'react';
import {
  XMarkIcon,
  ArrowPathIcon,
  PlusIcon,
  ExclamationTriangleIcon,
} from '../ui/icons';
import { Button } from '../ui/button';
import type { AdminRequestItem, ReviewItem } from '../../types';

interface RequestModalProps {
  request: AdminRequestItem;
  reviews: ReviewItem[];
  getFriendlyStatus: (status: string) => string;
  onClose: () => void;
  onRebroadcast: (requestId: string) => void;
  onSimulateOffer: (requestId: string) => void;
  onOpenReview: (review: ReviewItem) => void;
}

export const RequestModal: React.FC<RequestModalProps> = ({
  request,
  reviews,
  getFriendlyStatus,
  onClose,
  onRebroadcast,
  onSimulateOffer,
  onOpenReview,
}) => {
  const matchingReviews = reviews.filter(
    (r) => r.requestId === request.id || r.requestToken === request.publicToken
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-[10px] w-full max-w-lg p-6 sm:p-7 space-y-5 animate-chat-morph max-h-[90vh] overflow-y-auto no-scrollbar">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-normal px-2.5 py-1 rounded-[3px] bg-[#eceae2] text-[#10393b]">
              {request.publicToken}
            </span>
            <span
              className={`px-2 py-0.5 rounded-[3px] text-[10px] font-normal ${
                request.status === 'OFFERS_READY'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-[#eceae2] text-[#10393b]'
              }`}
            >
              {getFriendlyStatus(request.status)}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-[4px] hover:bg-[#eceae2] flex items-center justify-center text-[#777777] hover:text-[#10393b] cursor-pointer"
          >
            <XMarkIcon className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div className="p-3.5 rounded-[6px] bg-[#eceae2] space-y-1">
            <span className="block text-[11px] text-[#777777] uppercase tracking-wider">
              Buyer Information
            </span>
            <p className="text-sm font-medium text-[#10393b]">{request.buyerName}</p>
            <p className="text-xs font-mono text-[#666666]">{request.buyerPhone}</p>
          </div>

          <div className="p-3.5 rounded-[6px] bg-[#eceae2] space-y-1">
            <span className="block text-[11px] text-[#777777] uppercase tracking-wider">
              Request Requirements
            </span>
            <div className="flex items-center justify-between text-xs text-[#10393b]">
              <span>Category: {request.category}</span>
              <span className="font-mono font-medium">
                Max ₦{Number(request.maxBudget).toLocaleString()}
              </span>
            </div>
            {request.targetSpecs && Object.keys(request.targetSpecs).length > 0 && (
              <div className="text-xs text-[#555555] pt-1 space-y-0.5">
                {request.targetSpecs.brand && (
                  <div>
                    Brand: <strong>{request.targetSpecs.brand}</strong>
                  </div>
                )}
                {request.targetSpecs.useCase && <div>Use case: {request.targetSpecs.useCase}</div>}
                {request.targetSpecs.notes && <div>Notes: {request.targetSpecs.notes}</div>}
              </div>
            )}
          </div>

          <div className="p-3.5 rounded-[6px] bg-[#eceae2] flex items-center justify-between text-xs text-[#555555]">
            <span>Sellers Contacted: {request.sellersBroadcasted}</span>
            <span>Offers Received: {request.offersReceived}</span>
          </div>

          {matchingReviews.length > 0 && (
            <div className="p-3.5 rounded-[6px] bg-[#ffad24]/10 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-[#b56e04] uppercase tracking-wider flex items-center gap-1.5">
                  <ExclamationTriangleIcon className="w-3.5 h-3.5 text-[#b56e04]" />
                  Candidate Offers Awaiting Review
                </span>
                <span className="text-xs font-mono font-medium text-[#b56e04]">
                  {matchingReviews.length}
                </span>
              </div>
              <div className="space-y-1.5">
                {matchingReviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="p-2.5 rounded-[5px] bg-white flex items-center justify-between gap-2"
                  >
                    <div className="text-xs">
                      <span className="font-medium text-[#10393b]">
                        {rev.brand} {rev.model}
                      </span>
                      <span className="text-[#666666]">
                        {' '}
                        • ₦{Number(rev.price).toLocaleString()}
                      </span>
                      <div className="text-[10px] text-[#888888]">{rev.sellerName}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenReview(rev);
                      }}
                      className="h-7 px-2.5 rounded-[4px] bg-[#10393b] text-white hover:bg-[#154b4d] text-xs font-normal cursor-pointer"
                    >
                      Inspect
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-[#eceae2]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onRebroadcast(request.id)}
              className="h-8 px-3 rounded-[5px] bg-[#eceae2] hover:bg-[#e4e1d7] text-xs font-normal text-[#10393b] flex items-center gap-1.5 transition-all cursor-pointer"
              title="Send notification to matching vendors on WhatsApp/Telegram"
            >
              <ArrowPathIcon className="w-3.5 h-3.5" />
              <span>Re-broadcast to Vendors</span>
            </button>
            <button
              type="button"
              onClick={() => onSimulateOffer(request.id)}
              className="h-8 px-3 rounded-[5px] bg-[#10393b] hover:bg-[#154b4d] text-xs font-normal text-white flex items-center gap-1.5 transition-all cursor-pointer"
              title="Simulate incoming offer from a vendor"
            >
              <PlusIcon className="w-3.5 h-3.5" />
              <span>Test Vendor Offer</span>
            </button>
          </div>

          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
};
