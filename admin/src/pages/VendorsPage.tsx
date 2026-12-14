import React from 'react';
import {
  PlusIcon,
  PencilSquareIcon,
  ShieldCheckIcon,
  MapPinIcon,
  DevicePhoneMobileIcon,
  CheckIcon,
  XMarkIcon,
} from '../components/ui/icons';
import type { SellerRecord } from '../types';

interface VendorsPageProps {
  sellers: SellerRecord[];
  onAddSeller: () => void;
  onEditSeller: (seller: SellerRecord) => void;
  onApproveSeller: (sellerId: string) => void;
  onRejectSeller: (sellerId: string) => void;
}

export const VendorsPage: React.FC<VendorsPageProps> = ({
  sellers,
  onAddSeller,
  onEditSeller,
  onApproveSeller,
  onRejectSeller,
}) => (
  <div key="sellers" className="space-y-6 animate-chat-morph">
    <div className="bg-white rounded-[10px] p-6 flex items-center justify-between">
      <div>
        <h2 className="text-xl sm:text-2xl font-normal text-[#10393b]">Vendors</h2>
        <p className="text-xs text-[#777777] font-normal mt-0.5">
          Verified campus vendors, pending applications, and physical stall locations
        </p>
      </div>
      <button
        type="button"
        onClick={onAddSeller}
        className="px-4 py-2.5 sm:py-3 bg-[#10393b] hover:bg-[#154b4d] text-white rounded-[6px] text-xs sm:text-sm font-medium flex items-center gap-1.5 transition-all cursor-pointer shadow-none border-0"
      >
        <PlusIcon className="w-4 h-4" />
        <span>Add Vendor</span>
      </button>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {sellers.map((s) => {
        const isPending = s.verificationStatus === 'PENDING';
        const isSuspended = s.verificationStatus === 'SUSPENDED';

        return (
          <div
            key={s.id}
            className="bg-white rounded-[10px] p-5 transition-all flex flex-col justify-between space-y-4"
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium text-sm text-[#10393b]">{s.businessName}</span>
                <div className="flex items-center gap-1.5">
                  {isPending ? (
                    <span className="text-[11px] font-normal px-2 py-0.5 rounded-[3px] bg-[#ffad24]/15 text-[#b56e04]">
                      Pending
                    </span>
                  ) : isSuspended ? (
                    <span className="text-[11px] font-normal px-2 py-0.5 rounded-[3px] bg-red-100 text-red-700">
                      Suspended
                    </span>
                  ) : (
                    <span className="text-[11px] font-normal px-2 py-0.5 rounded-[3px] bg-emerald-50 text-emerald-800">
                      ★ {s.rating}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onEditSeller(s)}
                    className="p-1.5 rounded-[4px] hover:bg-[#eceae2] text-[#777777] hover:text-[#10393b] transition-colors cursor-pointer"
                    title="Edit Vendor"
                  >
                    <PencilSquareIcon className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Tier Badge & Location */}
              <div className="space-y-1 mb-3">
                <div className="flex items-center gap-1.5 text-xs">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] text-[10px] font-medium ${
                      s.verificationTier === 'TIER_1_VERIFIED'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-[#eceae2] text-[#555555]'
                    }`}
                  >
                    <ShieldCheckIcon className="w-3 h-3 text-emerald-600" />
                    <span>
                      {s.verificationTier === 'TIER_1_VERIFIED'
                        ? 'Tier-1 Verified'
                        : 'Basic Vendor'}
                    </span>
                  </span>
                  <span className="text-[11px] text-[#777777]">{s.completedDeals} deals</span>
                </div>

                {s.physicalLocation && (
                  <div className="flex items-center gap-1 text-[11px] text-[#555555] font-normal">
                    <MapPinIcon className="w-3.5 h-3.5 text-[#10393b]/60 shrink-0" />
                    <span className="truncate">{s.physicalLocation}</span>
                  </div>
                )}
              </div>

              {/* Approve / Reject buttons for Pending vendor applications */}
              {isPending && (
                <div className="flex items-center gap-2 mb-3">
                  <button
                    type="button"
                    onClick={() => onApproveSeller(s.id)}
                    className="flex-1 h-8 rounded-[5px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium flex items-center justify-center gap-1 cursor-pointer transition-colors"
                  >
                    <CheckIcon className="w-3.5 h-3.5" />
                    <span>Approve</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRejectSeller(s.id)}
                    className="flex-1 h-8 rounded-[5px] bg-red-50 hover:bg-red-100 text-red-700 text-xs font-medium flex items-center justify-center gap-1 cursor-pointer transition-colors"
                  >
                    <XMarkIcon className="w-3.5 h-3.5" />
                    <span>Reject</span>
                  </button>
                </div>
              )}

              {/* Vendor Bank Details */}
              <div className="p-2.5 rounded-[6px] bg-[#eceae2]/60 text-xs text-[#555555] space-y-0.5">
                <span className="block text-[10px] text-[#888888] uppercase tracking-wider">
                  Vendor Bank
                </span>
                <div className="font-mono text-[#10393b] text-[11px]">
                  {s.bankName || 'Not provided'} {s.accountNumber ? `• ${s.accountNumber}` : ''}
                </div>
                {s.accountName && (
                  <div className="text-[10px] text-[#666666] truncate">{s.accountName}</div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 bg-[#eceae2] -mx-5 -mb-5 px-5 py-3 rounded-b-[10px]">
              <span className="text-[10px] uppercase font-normal text-[#777777]">
                {s.categories.join(', ')}
              </span>
              <a
                href={`https://wa.me/${s.whatsappNumber.replace(/[^0-9]/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-emerald-700 hover:underline flex items-center gap-1 font-normal"
              >
                <DevicePhoneMobileIcon className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </a>
            </div>
          </div>
        );
      })}
    </div>
  </div>
);
