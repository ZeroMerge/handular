import React from 'react';
import { XMarkIcon } from '../ui/icons';
import { Button } from '../ui/button';
import type { ReviewItem } from '../../types';

interface ReviewModalProps {
  review: ReviewItem;
  editPrice: number;
  setEditPrice: (price: number) => void;
  editGrade: string;
  setEditGrade: (grade: string) => void;
  showRejectBox: boolean;
  setShowRejectBox: (show: boolean) => void;
  rejectReason: string;
  setRejectReason: (reason: string) => void;
  onClose: () => void;
  onApprove: () => void;
  onReject: () => void;
}

export const ReviewModal: React.FC<ReviewModalProps> = ({
  review,
  editPrice,
  setEditPrice,
  editGrade,
  setEditGrade,
  showRejectBox,
  setShowRejectBox,
  rejectReason,
  setRejectReason,
  onClose,
  onApprove,
  onReject,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-[10px] w-full max-w-4xl max-h-[90vh] overflow-y-auto no-scrollbar p-6 sm:p-7 space-y-5 animate-chat-morph">
        <div className="flex items-center justify-between border-b border-[#eceae2] pb-3">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-normal px-2 py-0.5 rounded-[3px] bg-[#eceae2] text-[#10393b]">
              #{review.requestToken}
            </span>
            <h3 className="text-base font-normal text-[#10393b]">
              Candidate Offer Review: {review.brand} {review.model}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-[4px] hover:bg-[#eceae2] flex items-center justify-center text-[#777777] hover:text-[#10393b] cursor-pointer"
          >
            <XMarkIcon className="w-4 h-4" />
          </button>
        </div>

        {/* 2-Column Side-by-Side: Student Requirements vs Vendor Offer */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* LEFT COLUMN: Student Request Requirements */}
          <div className="p-4 rounded-[8px] bg-[#eceae2] space-y-3 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-[#dcdad2] pb-2">
                <span className="text-[11px] font-normal uppercase tracking-wider text-[#777777]">
                  Student Request
                </span>
                <span className="font-mono text-xs text-[#10393b] font-medium">
                  Max ₦{Number(review.maxBudget || 0).toLocaleString()}
                </span>
              </div>

              <div className="space-y-1">
                <div className="text-xs text-[#777777]">Student Name</div>
                <div className="text-sm font-medium text-[#10393b]">{review.buyerName}</div>
                {review.buyerPhone && (
                  <div className="text-xs font-mono text-[#666666]">{review.buyerPhone}</div>
                )}
              </div>

              <div className="space-y-1">
                <div className="text-xs text-[#777777]">Category</div>
                <div className="text-xs font-medium text-[#10393b]">
                  {review.category || 'LAPTOPS'}
                </div>
              </div>

              {review.targetSpecs && Object.keys(review.targetSpecs).length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-[#dcdad2]">
                  <div className="text-[11px] text-[#777777] uppercase tracking-wider">
                    Target Specifications
                  </div>
                  <div className="p-2.5 rounded-[5px] bg-white text-xs space-y-1 text-[#333333]">
                    {review.targetSpecs.brand && (
                      <div>
                        Brand: <strong>{review.targetSpecs.brand}</strong>
                      </div>
                    )}
                    {review.targetSpecs.useCase && (
                      <div>Use: {review.targetSpecs.useCase}</div>
                    )}
                    {review.targetSpecs.notes && (
                      <div>Notes: {review.targetSpecs.notes}</div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="p-2.5 rounded-[5px] bg-white/70 text-[11px] text-[#666666]">
              Review this device against student budget and quality expectations before approving.
            </div>
          </div>

          {/* RIGHT COLUMN: Vendor Proposed Offer & Extracted Specs */}
          <div className="p-4 rounded-[8px] bg-[#f5f4ef] space-y-3">
            <div className="flex items-center justify-between border-b border-[#dcdad2] pb-2">
              <span className="text-[11px] font-normal uppercase tracking-wider text-[#777777]">
                Vendor Candidate Offer
              </span>
              <span className="text-xs text-emerald-800 font-medium">
                {review.sellerName}
              </span>
            </div>

            <div className="space-y-1">
              <div className="text-sm font-medium text-[#10393b]">
                {review.brand} {review.model}
              </div>
              <div className="text-xs text-[#666666]">
                Vendor Contact: {review.sellerPhone}
              </div>
            </div>

            {/* Specs List */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              {review.specs?.cpu && (
                <div className="p-2 rounded-[5px] bg-white text-[#333333]">
                  <span className="block text-[10px] text-[#888888]">CPU</span>
                  <span className="truncate">{review.specs.cpu}</span>
                </div>
              )}
              {review.specs?.ram && (
                <div className="p-2 rounded-[5px] bg-white text-[#333333]">
                  <span className="block text-[10px] text-[#888888]">RAM</span>
                  <span className="truncate">{review.specs.ram}</span>
                </div>
              )}
              {review.specs?.storage && (
                <div className="p-2 rounded-[5px] bg-white text-[#333333]">
                  <span className="block text-[10px] text-[#888888]">Storage</span>
                  <span className="truncate">{review.specs.storage}</span>
                </div>
              )}
              {review.specs?.batteryHealth && (
                <div className="p-2 rounded-[5px] bg-white text-[#10393b]">
                  <span className="block text-[10px] text-[#888888]">Battery</span>
                  <span>🔋 {review.specs.batteryHealth}</span>
                </div>
              )}
            </div>

            {/* Photo Previews */}
            {review.cloudinaryPhotos && review.cloudinaryPhotos.length > 0 && (
              <div>
                <span className="block text-[10px] text-[#888888] uppercase tracking-wider mb-1">
                  Uploaded Photos ({review.cloudinaryPhotos.length})
                </span>
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
                  {review.cloudinaryPhotos.map((img, i) => (
                    <a
                      key={i}
                      href={img}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 w-16 h-16 rounded-[6px] overflow-hidden bg-white hover:opacity-90 transition-opacity"
                    >
                      <img src={img} alt="" className="w-full h-full object-cover" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Raw messages or voice transcript */}
            {(review.rawMessages?.length > 0 || review.audioTranscript) && (
              <div className="p-2.5 rounded-[5px] bg-white text-xs space-y-1">
                <span className="block text-[10px] text-[#888888] uppercase tracking-wider">
                  Vendor Transcript
                </span>
                {review.rawMessages?.length > 0 && (
                  <p className="text-[#444444] text-[11px] leading-relaxed">
                    {review.rawMessages.join(' ')}
                  </p>
                )}
                {review.audioTranscript && (
                  <p className="text-[#10393b] text-[11px] italic bg-[#30c5ce]/10 p-1.5 rounded-[4px]">
                    🎤 &quot;{review.audioTranscript}&quot;
                  </p>
                )}
              </div>
            )}

            {/* Editable Price & Grade with Live Delta */}
            <div className="pt-2 border-t border-[#dcdad2] space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="block text-xs text-[#555555] mb-1">Price (₦)</span>
                  <input
                    type="number"
                    value={editPrice}
                    onChange={(e) => setEditPrice(Number(e.target.value))}
                    className="w-full h-9 px-3 rounded-[5px] bg-white text-xs font-mono font-medium text-[#10393b] outline-none focus:ring-2 focus:ring-[#30c5ce]/30 border-0"
                  />
                </div>
                <div>
                  <span className="block text-xs text-[#555555] mb-1">Condition</span>
                  <input
                    type="text"
                    value={editGrade}
                    onChange={(e) => setEditGrade(e.target.value)}
                    className="w-full h-9 px-3 rounded-[5px] bg-white text-xs text-[#10393b] outline-none focus:ring-2 focus:ring-[#30c5ce]/30 border-0"
                  />
                </div>
              </div>

              {review.maxBudget && (
                <div className="text-[11px] flex items-center gap-1.5">
                  {editPrice <= review.maxBudget ? (
                    <span className="text-emerald-700 bg-emerald-100/70 px-2 py-0.5 rounded-[3px]">
                      ✓ Fits student budget (₦
                      {(review.maxBudget - editPrice).toLocaleString()} under max)
                    </span>
                  ) : (
                    <span className="text-amber-800 bg-amber-100 px-2 py-0.5 rounded-[3px]">
                      ⚠️ ₦{(editPrice - review.maxBudget).toLocaleString()} above student max budget
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {showRejectBox ? (
          <div className="pt-3 border-t border-[#eceae2] space-y-2.5">
            <span className="block text-xs text-[#555555]">
              Reason for declining (sent to seller via WhatsApp / Telegram):
            </span>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g. Battery health below 80% / Screen scratches / Price exceeds budget"
                className="flex-1 h-9 px-3 rounded-[5px] bg-[#eceae2] text-xs text-[#10393b] outline-none focus:ring-2 focus:ring-red-400/30 border-0"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    onReject();
                  }
                }}
              />
              <div className="flex items-center justify-end gap-2 shrink-0">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowRejectBox(false)}
                  className="text-xs"
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={onReject}
                  className="bg-red-600 hover:bg-red-700 text-white text-xs"
                >
                  Confirm Decline &amp; Notify Seller
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#eceae2]">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowRejectBox(true)}
              className="text-red-600 hover:text-red-700 hover:bg-red-50 text-xs"
            >
              Decline Offer
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={onApprove}
              className="text-xs"
            >
              Approve &amp; Publish to Student
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};
