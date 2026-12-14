import React, { useState } from 'react';
import {
  XMarkIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
} from '../ui/icons';
import { Button } from '../ui/button';
import type { DealRecord } from '../../types';

interface DealModalProps {
  deal: DealRecord;
  disputeInput: string;
  setDisputeInput: (value: string) => void;
  showDisputeBox: boolean;
  setShowDisputeBox: (show: boolean) => void;
  onClose: () => void;
  onUpdateStage: (
    dealId: string,
    stage: string,
    disputeReason?: string,
    pickupPin?: string
  ) => void;
}

export const DealModal: React.FC<DealModalProps> = ({
  deal,
  disputeInput,
  setDisputeInput,
  showDisputeBox,
  setShowDisputeBox,
  onClose,
  onUpdateStage,
}) => {
  const [pickupPin, setPickupPin] = useState('');

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-[10px] w-full max-w-2xl max-h-[90vh] overflow-y-auto no-scrollbar p-6 sm:p-7 space-y-5 animate-chat-morph">
        <div className="flex items-center justify-between border-b border-[#eceae2] pb-3">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-normal px-2.5 py-1 rounded-[3px] bg-[#eceae2] text-[#10393b]">
              #{deal.offer?.request?.publicToken || deal.id.slice(0, 8)}
            </span>
            <span
              className={`px-2 py-0.5 rounded-[3px] text-[10px] font-normal ${
                deal.status === 'SUCCESSFUL' || deal.status === 'COMPLETED'
                  ? 'bg-emerald-100 text-emerald-800'
                  : deal.status === 'DISPUTED'
                  ? 'bg-red-100 text-red-800'
                  : deal.status === 'INSPECTION'
                  ? 'bg-blue-100 text-blue-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {deal.status === 'SUCCESSFUL' || deal.status === 'COMPLETED'
                ? 'Completed'
                : deal.status === 'DISPUTED'
                ? 'Disputed'
                : deal.status === 'INSPECTION'
                ? 'Inspection in Progress'
                : 'Deal Sourced'}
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

        {/* Deal Overview Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-[6px] bg-[#eceae2] space-y-1.5">
            <span className="block text-[10px] text-[#777777] uppercase tracking-wider font-medium">
              Student &amp; Device
            </span>
            <div className="text-sm font-medium text-[#10393b]">
              {deal.offer?.brand} {deal.offer?.model}
            </div>
            <div className="text-[#555555]">
              Student: <strong>{deal.offer?.request?.buyerName}</strong> (
              {deal.offer?.request?.buyerPhone})
            </div>
            <div className="font-mono text-base font-normal text-[#10393b] pt-1">
              ₦{Number(deal.finalAgreedPrice).toLocaleString()}
            </div>
          </div>

          <div className="p-4 rounded-[6px] bg-[#eceae2] space-y-1.5">
            <span className="block text-[10px] text-[#777777] uppercase tracking-wider font-medium">
              Vendor Details
            </span>
            <div className="text-sm font-medium text-[#10393b]">
              {deal.offer?.seller?.businessName}
            </div>
            <div className="text-[#555555]">
              Stall: {deal.offer?.seller?.physicalLocation || 'Campus Market'}
            </div>
            {deal.offer?.seller?.bankName && (
              <div className="font-mono text-[11px] text-[#10393b] pt-1">
                {deal.offer.seller.bankName}
                {deal.offer.seller.accountNumber ? ` • ${deal.offer.seller.accountNumber}` : ''}
              </div>
            )}
            {deal.offer?.seller?.accountName && (
              <div className="text-[10px] text-[#777777]">
                Account Name: {deal.offer.seller.accountName}
              </div>
            )}
          </div>
        </div>

        {/* Campus Desk Physical Inspection Checklist */}
        <div className="p-4 rounded-[6px] bg-[#f5f4ef] space-y-2.5">
          <span className="block text-[11px] text-[#10393b] font-medium uppercase tracking-wider">
            Campus Desk Inspection Checklist
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <div className="flex items-center gap-2 p-2 rounded-[5px] bg-white text-[#333333]">
              <CheckCircleIcon className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Battery Health Checked (≥ 80%)</span>
            </div>
            <div className="flex items-center gap-2 p-2 rounded-[5px] bg-white text-[#333333]">
              <CheckCircleIcon className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Display &amp; Keyboard Functional</span>
            </div>
            <div className="flex items-center gap-2 p-2 rounded-[5px] bg-white text-[#333333]">
              <CheckCircleIcon className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>iCloud / Google Lock Unlinked</span>
            </div>
            <div className="flex items-center gap-2 p-2 rounded-[5px] bg-white text-[#333333]">
              <CheckCircleIcon className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>7-Day Campus Warranty Registered</span>
            </div>
          </div>
        </div>

        {/* Dispute Banner if active */}
        {deal.status === 'DISPUTED' && deal.disputeReason && (
          <div className="p-3.5 rounded-[6px] bg-red-100 text-red-800 text-xs space-y-1">
            <div className="font-medium flex items-center gap-1.5">
              <ExclamationTriangleIcon className="w-4 h-4 text-red-600" />
              Active Dispute Reported:
            </div>
            <p className="leading-relaxed">&quot;{deal.disputeReason}&quot;</p>
          </div>
        )}

        {/* Handover PIN verification box during Inspection */}
        {deal.status === 'INSPECTION' && !showDisputeBox && (
          <div className="p-3.5 rounded-[6px] bg-[#eceae2] space-y-2">
            <label className="block text-xs font-medium text-[#10393b]">
              Student 4-Digit Handover PIN
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={pickupPin}
              onChange={(e) => setPickupPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="Enter 4-digit PIN from student's tracker"
              className="w-full sm:w-64 h-9 px-3 rounded-[5px] bg-white text-sm font-mono tracking-widest text-[#10393b] outline-none focus:ring-2 focus:ring-[#30c5ce]/30 border-0"
            />
            <p className="text-[11px] text-[#666666]">
              Ask the student for the 4-digit PIN shown on their deal confirmation page to complete handover.
            </p>
          </div>
        )}

        {/* Dispute Input Drawer */}
        {showDisputeBox && (
          <div className="p-3.5 rounded-[6px] bg-amber-50 space-y-2">
            <span className="block text-xs font-medium text-amber-900">
              Enter Dispute Reason (e.g. Battery degraded, screen backlight flicker):
            </span>
            <textarea
              rows={2}
              value={disputeInput}
              onChange={(e) => setDisputeInput(e.target.value)}
              placeholder="Describe the defect or reason for hold..."
              className="w-full p-2 rounded-[5px] bg-white text-xs text-[#10393b] outline-none focus:ring-2 focus:ring-amber-500/30 border-0"
            />
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="ghost" size="sm" onClick={() => setShowDisputeBox(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => onUpdateStage(deal.id, 'DISPUTED', disputeInput)}
                className="bg-red-600 hover:bg-red-700 text-white"
              >
                Confirm Dispute Hold
              </Button>
            </div>
          </div>
        )}

        {/* Stage Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#eceae2]">
          <div className="flex items-center gap-2">
            {deal.status === 'IN_PROGRESS' && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => onUpdateStage(deal.id, 'INSPECTION')}
              >
                Move to Desk Inspection
              </Button>
            )}

            {deal.status === 'INSPECTION' && (
              <>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={pickupPin.length !== 4}
                  onClick={() => onUpdateStage(deal.id, 'SUCCESSFUL', undefined, pickupPin)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50"
                >
                  <CheckCircleIcon className="w-4 h-4 mr-1.5" />
                  Passed: Mark Deal Completed
                </Button>
                {!showDisputeBox && (
                  <button
                    type="button"
                    onClick={() => setShowDisputeBox(true)}
                    className="h-8 px-3 rounded-[5px] bg-red-100 hover:bg-red-200 text-xs text-red-700 font-medium cursor-pointer transition-colors"
                  >
                    Flag Defect / Dispute
                  </button>
                )}
              </>
            )}

            {deal.status === 'DISPUTED' && (
              <>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => onUpdateStage(deal.id, 'INSPECTION')}
                >
                  Vendor Replaced Unit (Re-inspect)
                </Button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateStage(deal.id, 'CANCELLED', 'Cancelled after failed inspection')
                  }
                  className="h-8 px-3 rounded-[5px] bg-red-100 hover:bg-red-200 text-xs text-red-700 font-medium cursor-pointer transition-colors"
                >
                  Cancel Deal
                </button>
              </>
            )}
          </div>

          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
};
