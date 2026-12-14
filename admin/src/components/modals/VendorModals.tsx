import React from 'react';
import { XMarkIcon } from '../ui/icons';
import { Button } from '../ui/button';
import { CustomDropdown } from '../ui/CustomDropdown';
import type { SellerRecord } from '../../types';

const MODAL_CATEGORY_OPTIONS = [
  { value: 'LAPTOPS', label: 'Laptops' },
  { value: 'PHONES', label: 'Phones' },
  { value: 'ACCESSORIES', label: 'Accessories' },
];

const TIER_OPTIONS = [
  { value: 'TIER_1_VERIFIED', label: 'Tier-1 Verified' },
  { value: 'BASIC', label: 'Basic Vendor' },
];

interface AddVendorModalProps {
  newSellerName: string;
  setNewSellerName: (v: string) => void;
  newSellerContact: string;
  setNewSellerContact: (v: string) => void;
  newSellerPhone: string;
  setNewSellerPhone: (v: string) => void;
  newSellerCategory: 'LAPTOPS' | 'PHONES' | 'ACCESSORIES';
  setNewSellerCategory: (v: 'LAPTOPS' | 'PHONES' | 'ACCESSORIES') => void;
  newSellerTier: 'BASIC' | 'TIER_1_VERIFIED';
  setNewSellerTier: (v: 'BASIC' | 'TIER_1_VERIFIED') => void;
  newSellerLocation: string;
  setNewSellerLocation: (v: string) => void;
  newSellerStallPhoto: string;
  newSellerBankName: string;
  setNewSellerBankName: (v: string) => void;
  newSellerAccountNumber: string;
  setNewSellerAccountNumber: (v: string) => void;
  newSellerAccountName: string;
  setNewSellerAccountName: (v: string) => void;
  uploadingPhoto: boolean;
  onUploadPhoto: (file: File, target: 'new' | 'edit', sellerId?: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export const AddVendorModal: React.FC<AddVendorModalProps> = ({
  newSellerName,
  setNewSellerName,
  newSellerContact,
  setNewSellerContact,
  newSellerPhone,
  setNewSellerPhone,
  newSellerCategory,
  setNewSellerCategory,
  newSellerTier,
  setNewSellerTier,
  newSellerLocation,
  setNewSellerLocation,
  newSellerStallPhoto,
  newSellerBankName,
  setNewSellerBankName,
  newSellerAccountNumber,
  setNewSellerAccountNumber,
  newSellerAccountName,
  setNewSellerAccountName,
  uploadingPhoto,
  onUploadPhoto,
  onSubmit,
  onClose,
}) => (
  <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
    <form
      onSubmit={onSubmit}
      className="bg-white rounded-[10px] w-full max-w-lg max-h-[90vh] overflow-y-auto no-scrollbar p-6 sm:p-7 space-y-4 animate-chat-morph"
    >
      <div className="flex items-center justify-between border-b border-[#eceae2] pb-2">
        <h3 className="text-base font-normal text-[#10393b]">Add Verified Campus Vendor</h3>
        <button
          type="button"
          onClick={onClose}
          className="w-7 h-7 rounded-[4px] hover:bg-[#eceae2] flex items-center justify-center text-[#777777] hover:text-[#10393b] cursor-pointer"
        >
          <XMarkIcon className="w-4 h-4" />
        </button>
      </div>

      <div>
        <span className="block text-xs font-normal text-[#555555] mb-1.5">
          Business / Store Name
        </span>
        <input
          required
          type="text"
          placeholder="e.g. Apex Gadgets Hub"
          value={newSellerName}
          onChange={(e) => setNewSellerName(e.target.value)}
          className="w-full h-10 px-3 rounded-[6px] bg-[#eceae2] focus:bg-white text-sm text-[#10393b] outline-none focus:ring-2 focus:ring-[#30c5ce]/30 font-normal border-0"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <span className="block text-xs font-normal text-[#555555] mb-1.5">Contact Person</span>
          <input
            required
            type="text"
            placeholder="e.g. Samuel"
            value={newSellerContact}
            onChange={(e) => setNewSellerContact(e.target.value)}
            className="w-full h-10 px-3 rounded-[6px] bg-[#eceae2] focus:bg-white text-sm text-[#10393b] outline-none focus:ring-2 focus:ring-[#30c5ce]/30 font-normal border-0"
          />
        </div>
        <div>
          <span className="block text-xs font-normal text-[#555555] mb-1.5">WhatsApp Phone</span>
          <input
            required
            type="text"
            placeholder="e.g. 2348012345678"
            value={newSellerPhone}
            onChange={(e) => setNewSellerPhone(e.target.value)}
            className="w-full h-10 px-3 rounded-[6px] bg-[#eceae2] focus:bg-white text-sm text-[#10393b] outline-none focus:ring-2 focus:ring-[#30c5ce]/30 font-normal border-0"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <span className="block text-xs font-normal text-[#555555] mb-1.5">Category</span>
          <CustomDropdown
            options={MODAL_CATEGORY_OPTIONS}
            value={newSellerCategory}
            onChange={(val) => setNewSellerCategory(val as any)}
          />
        </div>
        <div>
          <span className="block text-xs font-normal text-[#555555] mb-1.5">
            Verification Tier
          </span>
          <CustomDropdown
            options={TIER_OPTIONS}
            value={newSellerTier}
            onChange={(val) => setNewSellerTier(val as any)}
          />
        </div>
      </div>

      <div>
        <span className="block text-xs font-normal text-[#555555] mb-1.5">
          Physical Stall Location
        </span>
        <input
          type="text"
          placeholder="e.g. Shop 14, Main Campus Market Complex"
          value={newSellerLocation}
          onChange={(e) => setNewSellerLocation(e.target.value)}
          className="w-full h-10 px-3 rounded-[6px] bg-[#eceae2] focus:bg-white text-sm text-[#10393b] outline-none focus:ring-2 focus:ring-[#30c5ce]/30 font-normal border-0"
        />
      </div>

      <div>
        <span className="block text-xs font-normal text-[#555555] mb-1.5">
          Stall / Shopfront Photo
        </span>
        <div className="flex items-center gap-3">
          {newSellerStallPhoto && (
            <img
              src={newSellerStallPhoto}
              alt="Stall preview"
              className="w-12 h-12 rounded-[6px] object-cover bg-[#eceae2] shrink-0"
            />
          )}
          <label className="h-9 px-3 rounded-[6px] bg-[#eceae2] hover:bg-[#e4e1d7] text-xs text-[#10393b] flex items-center cursor-pointer transition-colors">
            <span>{uploadingPhoto ? 'Uploading...' : 'Upload Photo'}</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={uploadingPhoto}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onUploadPhoto(f, 'new');
              }}
            />
          </label>
        </div>
      </div>

      <div className="p-3.5 rounded-[8px] bg-[#eceae2] space-y-3">
        <span className="block text-[11px] font-medium text-[#777777] uppercase tracking-wider">
          Vendor Bank Details (Optional)
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <span className="block text-[11px] text-[#555555] mb-1">Bank Name</span>
            <input
              type="text"
              placeholder="e.g. Kuda Bank / OPay"
              value={newSellerBankName}
              onChange={(e) => setNewSellerBankName(e.target.value)}
              className="w-full h-9 px-3 rounded-[5px] bg-white text-xs text-[#10393b] outline-none focus:ring-2 focus:ring-[#30c5ce]/30 border-0"
            />
          </div>
          <div>
            <span className="block text-[11px] text-[#555555] mb-1">Account Number</span>
            <input
              type="text"
              placeholder="e.g. 2019481920"
              value={newSellerAccountNumber}
              onChange={(e) => setNewSellerAccountNumber(e.target.value)}
              className="w-full h-9 px-3 rounded-[5px] bg-white text-xs font-mono text-[#10393b] outline-none focus:ring-2 focus:ring-[#30c5ce]/30 border-0"
            />
          </div>
        </div>
        <div>
          <span className="block text-[11px] text-[#555555] mb-1">Account Name</span>
          <input
            type="text"
            placeholder="e.g. Samuel Apex Enterprise"
            value={newSellerAccountName}
            onChange={(e) => setNewSellerAccountName(e.target.value)}
            className="w-full h-9 px-3 rounded-[5px] bg-white text-xs text-[#10393b] outline-none focus:ring-2 focus:ring-[#30c5ce]/30 border-0"
          />
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#eceae2]">
        <Button type="button" variant="ghost" size="sm" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" size="sm">
          Register Verified Vendor
        </Button>
      </div>
    </form>
  </div>
);

interface EditVendorModalProps {
  seller: SellerRecord;
  editSellerName: string;
  setEditSellerName: (v: string) => void;
  editSellerContact: string;
  setEditSellerContact: (v: string) => void;
  editSellerPhone: string;
  setEditSellerPhone: (v: string) => void;
  editSellerCategory: 'LAPTOPS' | 'PHONES' | 'ACCESSORIES';
  setEditSellerCategory: (v: 'LAPTOPS' | 'PHONES' | 'ACCESSORIES') => void;
  editSellerTier: 'BASIC' | 'TIER_1_VERIFIED';
  setEditSellerTier: (v: 'BASIC' | 'TIER_1_VERIFIED') => void;
  editSellerLocation: string;
  setEditSellerLocation: (v: string) => void;
  editSellerStallPhoto: string;
  editSellerBankName: string;
  setEditSellerBankName: (v: string) => void;
  editSellerAccountNumber: string;
  setEditSellerAccountNumber: (v: string) => void;
  editSellerAccountName: string;
  setEditSellerAccountName: (v: string) => void;
  uploadingPhoto: boolean;
  onUploadPhoto: (file: File, target: 'new' | 'edit', sellerId?: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onDelete: (sellerId: string) => void;
  onClose: () => void;
}

export const EditVendorModal: React.FC<EditVendorModalProps> = ({
  seller,
  editSellerName,
  setEditSellerName,
  editSellerContact,
  setEditSellerContact,
  editSellerPhone,
  setEditSellerPhone,
  editSellerCategory,
  setEditSellerCategory,
  editSellerTier,
  setEditSellerTier,
  editSellerLocation,
  setEditSellerLocation,
  editSellerStallPhoto,
  editSellerBankName,
  setEditSellerBankName,
  editSellerAccountNumber,
  setEditSellerAccountNumber,
  editSellerAccountName,
  setEditSellerAccountName,
  uploadingPhoto,
  onUploadPhoto,
  onSubmit,
  onDelete,
  onClose,
}) => (
  <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
    <form
      onSubmit={onSubmit}
      className="bg-white rounded-[10px] w-full max-w-lg max-h-[90vh] overflow-y-auto no-scrollbar p-6 sm:p-7 space-y-4 animate-chat-morph"
    >
      <div className="flex items-center justify-between border-b border-[#eceae2] pb-2">
        <h3 className="text-base font-normal text-[#10393b]">
          Edit Vendor: {seller.businessName}
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="w-7 h-7 rounded-[4px] hover:bg-[#eceae2] flex items-center justify-center text-[#777777] hover:text-[#10393b] cursor-pointer"
        >
          <XMarkIcon className="w-4 h-4" />
        </button>
      </div>

      <div>
        <span className="block text-xs font-normal text-[#555555] mb-1.5">Business Name</span>
        <input
          required
          type="text"
          value={editSellerName}
          onChange={(e) => setEditSellerName(e.target.value)}
          className="w-full h-10 px-3 rounded-[6px] bg-[#eceae2] focus:bg-white text-sm text-[#10393b] outline-none focus:ring-2 focus:ring-[#30c5ce]/30 font-normal border-0"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <span className="block text-xs font-normal text-[#555555] mb-1.5">Contact Person</span>
          <input
            required
            type="text"
            value={editSellerContact}
            onChange={(e) => setEditSellerContact(e.target.value)}
            className="w-full h-10 px-3 rounded-[6px] bg-[#eceae2] focus:bg-white text-sm text-[#10393b] outline-none focus:ring-2 focus:ring-[#30c5ce]/30 font-normal border-0"
          />
        </div>
        <div>
          <span className="block text-xs font-normal text-[#555555] mb-1.5">WhatsApp Phone</span>
          <input
            required
            type="text"
            value={editSellerPhone}
            onChange={(e) => setEditSellerPhone(e.target.value)}
            className="w-full h-10 px-3 rounded-[6px] bg-[#eceae2] focus:bg-white text-sm text-[#10393b] outline-none focus:ring-2 focus:ring-[#30c5ce]/30 font-normal border-0"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <span className="block text-xs font-normal text-[#555555] mb-1.5">Category</span>
          <CustomDropdown
            options={MODAL_CATEGORY_OPTIONS}
            value={editSellerCategory}
            onChange={(val) => setEditSellerCategory(val as any)}
          />
        </div>
        <div>
          <span className="block text-xs font-normal text-[#555555] mb-1.5">
            Verification Tier
          </span>
          <CustomDropdown
            options={TIER_OPTIONS}
            value={editSellerTier}
            onChange={(val) => setEditSellerTier(val as any)}
          />
        </div>
      </div>

      <div>
        <span className="block text-xs font-normal text-[#555555] mb-1.5">
          Physical Stall Location
        </span>
        <input
          type="text"
          value={editSellerLocation}
          onChange={(e) => setEditSellerLocation(e.target.value)}
          className="w-full h-10 px-3 rounded-[6px] bg-[#eceae2] focus:bg-white text-sm text-[#10393b] outline-none focus:ring-2 focus:ring-[#30c5ce]/30 font-normal border-0"
        />
      </div>

      <div>
        <span className="block text-xs font-normal text-[#555555] mb-1.5">
          Stall / Shopfront Photo
        </span>
        <div className="flex items-center gap-3">
          {editSellerStallPhoto && (
            <img
              src={editSellerStallPhoto}
              alt="Stall preview"
              className="w-12 h-12 rounded-[6px] object-cover bg-[#eceae2] shrink-0"
            />
          )}
          <label className="h-9 px-3 rounded-[6px] bg-[#eceae2] hover:bg-[#e4e1d7] text-xs text-[#10393b] flex items-center cursor-pointer transition-colors">
            <span>{uploadingPhoto ? 'Uploading...' : 'Upload New Photo'}</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={uploadingPhoto}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onUploadPhoto(f, 'edit', seller.id);
              }}
            />
          </label>
        </div>
      </div>

      <div className="p-3.5 rounded-[8px] bg-[#eceae2] space-y-3">
        <span className="block text-[11px] font-medium text-[#777777] uppercase tracking-wider">
          Vendor Bank Details (Optional)
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <span className="block text-[11px] text-[#555555] mb-1">Bank Name</span>
            <input
              type="text"
              value={editSellerBankName}
              onChange={(e) => setEditSellerBankName(e.target.value)}
              className="w-full h-9 px-3 rounded-[5px] bg-white text-xs text-[#10393b] outline-none focus:ring-2 focus:ring-[#30c5ce]/30 border-0"
            />
          </div>
          <div>
            <span className="block text-[11px] text-[#555555] mb-1">Account Number</span>
            <input
              type="text"
              value={editSellerAccountNumber}
              onChange={(e) => setEditSellerAccountNumber(e.target.value)}
              className="w-full h-9 px-3 rounded-[5px] bg-white text-xs font-mono text-[#10393b] outline-none focus:ring-2 focus:ring-[#30c5ce]/30 border-0"
            />
          </div>
        </div>
        <div>
          <span className="block text-[11px] text-[#555555] mb-1">Account Name</span>
          <input
            type="text"
            value={editSellerAccountName}
            onChange={(e) => setEditSellerAccountName(e.target.value)}
            className="w-full h-9 px-3 rounded-[5px] bg-white text-xs text-[#10393b] outline-none focus:ring-2 focus:ring-[#30c5ce]/30 border-0"
          />
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#eceae2]">
        <button
          type="button"
          onClick={() => onDelete(seller.id)}
          className="h-8 px-3 rounded-[5px] text-xs text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
        >
          Remove Vendor
        </button>
        <div className="flex items-center gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="sm">
            Update Vendor Profile
          </Button>
        </div>
      </div>
    </form>
  </div>
);
