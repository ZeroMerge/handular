import React from 'react';
import { CheckCircleIcon, ChevronRightIcon } from '../components/ui/icons';
import { Button } from '../components/ui/button';
import type { ReviewItem } from '../types';

interface ReviewsPageProps {
  reviews: ReviewItem[];
  onOpenReview: (review: ReviewItem) => void;
}

export const ReviewsPage: React.FC<ReviewsPageProps> = ({ reviews, onOpenReview }) => (
  <div key="reviews" className="space-y-6 animate-chat-morph">
    <div className="bg-white rounded-[10px] p-6">
      <h2 className="text-xl sm:text-2xl font-normal text-[#10393b]">Review Offers</h2>
    </div>

    {reviews.length === 0 ? (
      <div className="bg-white rounded-[10px] p-12 text-center">
        <CheckCircleIcon className="w-10 h-10 text-emerald-500 mx-auto mb-3" />
        <h3 className="text-base font-normal text-[#10393b]">No pending reviews</h3>
      </div>
    ) : (
      <div className="grid grid-cols-1 gap-4">
        {reviews.map((rev) => (
          <div key={rev.id} className="bg-white rounded-[10px] p-6 transition-all">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-normal px-2 py-0.5 rounded-[3px] bg-[#ffad24]/10 text-[#ffad24]">
                  {rev.requestToken}
                </span>
                <span className="text-xs text-[#555555] font-normal">
                  {rev.sellerName} ({rev.sellerPhone})
                </span>
              </div>

              <Button
                variant="primary"
                size="sm"
                onClick={() => onOpenReview(rev)}
                className="text-xs"
              >
                <span>Review</span>
                <ChevronRightIcon className="w-3.5 h-3.5 ml-1" />
              </Button>
            </div>

            <div className="flex items-start gap-4">
              <div className="w-16 h-16 rounded-[6px] bg-[#eceae2] overflow-hidden flex-shrink-0">
                {rev.cloudinaryPhotos[0] && (
                  <img
                    src={rev.cloudinaryPhotos[0]}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
              <div>
                <h4 className="text-sm font-normal text-[#10393b]">
                  {rev.brand} {rev.model} — ₦{Number(rev.price).toLocaleString()}
                </h4>
                {rev.flagReason && (
                  <p className="text-xs text-[#ffad24] bg-[#ffad24]/10 px-2 py-0.5 rounded-[3px] inline-block mt-1 font-normal">
                    {rev.flagReason}
                  </p>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    )}
  </div>
);
