import React, { useState } from 'react';
import {
  CheckCircleIcon,
  ExclamationCircleIcon,
  DevicePhoneMobileIcon,
  MapPinIcon,
} from './ui/icons';
import { Button } from './ui/button';
import { CustomDropdown } from './ui/CustomDropdown';
import { uploadImageDirect } from '../lib/cloudinary';

interface VendorApplyPageProps {
  apiBaseUrl: string;
  onBackHome: () => void;
}

const TIER_OPTIONS = [
  { value: 'TIER_1_VERIFIED', label: 'Physical Campus Stall / Shop' },
  { value: 'BASIC', label: 'Independent Verified Seller' },
];

export const VendorApplyPage: React.FC<VendorApplyPageProps> = ({
  apiBaseUrl,
  onBackHome,
}) => {
  const [businessName, setBusinessName] = useState('');
  const [contactName, setContactName] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [telegramHandle, setTelegramHandle] = useState('');
  const [categories, setCategories] = useState<Array<'LAPTOPS' | 'PHONES' | 'ACCESSORIES'>>(['LAPTOPS']);
  const [verificationTier, setVerificationTier] = useState<'TIER_1_VERIFIED' | 'BASIC'>('TIER_1_VERIFIED');
  const [physicalLocation, setPhysicalLocation] = useState('');
  const [ninOrId, setNinOrId] = useState('');
  const [stallPhoto, setStallPhoto] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');

  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const toggleCategory = (cat: 'LAPTOPS' | 'PHONES' | 'ACCESSORIES') => {
    setCategories((prev) => {
      if (prev.includes(cat)) {
        return prev.length > 1 ? prev.filter((c) => c !== cat) : prev;
      }
      return [...prev, cat];
    });
  };

  const handlePhotoUpload = async (file: File) => {
    setUploadingPhoto(true);
    setError(null);
    try {
      const dataUri = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const uploadedUrl = await uploadImageDirect({
        apiBaseUrl,
        fileOrBlob: file,
        fallbackDataUri: dataUri,
        entityType: 'vendors',
        entityId: `apply-${Date.now()}`,
        publicId: 'stall-photo',
      });
      setStallPhoto(uploadedUrl);
    } catch {
      setError('Could not upload photo. Please try again.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch(`${apiBaseUrl}/api/v1/sellers/apply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName: businessName.trim(),
          contactName: contactName.trim(),
          whatsappNumber: whatsappNumber.trim(),
          telegramHandle: telegramHandle.trim() || undefined,
          categories,
          verificationTier,
          physicalLocation: physicalLocation.trim() || undefined,
          ninOrId: ninOrId.trim() || undefined,
          stallPhoto: stallPhoto || undefined,
          bankName: bankName.trim() || undefined,
          accountNumber: accountNumber.trim() || undefined,
          accountName: accountName.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not submit application');
      }
      setSubmitted(true);
    } catch (err: any) {
      setError(err.message || 'Network error submitting application');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="min-h-screen bg-[#f5f4ef] flex flex-col items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md bg-white rounded-[18px] p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircleIcon className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-normal text-[#10393b]">Application Received</h1>
          <p className="text-xs text-[#555555] leading-relaxed">
            Our campus operations team will review your store details and verify your account. Once approved, you will receive live student requests on Telegram via{' '}
            <a
              href="https://t.me/HandularBot"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#10393b] font-medium underline"
            >
              @HandularBot
            </a>
            .
          </p>
          <a
            href="https://t.me/HandularBot"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full h-10 rounded-[10px] bg-[#eceae2] hover:bg-[#e4e1d7] text-xs font-medium text-[#10393b] flex items-center justify-center transition-colors"
          >
            Open @HandularBot on Telegram
          </a>
          <Button variant="primary" size="md" onClick={onBackHome} className="w-full h-10 text-xs">
            Back to Handular
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f5f4ef] py-8 px-4 sm:px-6 font-sans text-[#10393b]">
      <div className="max-w-xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <button
            type="button"
            onClick={onBackHome}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <img
              src="/handular_icon.png"
              alt="Handular"
              className="w-9 h-9 rounded-[8px] object-contain"
            />
            <span className="text-base font-medium text-[#10393b]">Handular</span>
          </button>
          <button
            type="button"
            onClick={onBackHome}
            className="text-xs text-[#666666] hover:text-[#10393b] cursor-pointer"
          >
            Student App
          </button>
        </div>

        <form onSubmit={handleSubmit} className="bg-white rounded-[18px] p-6 sm:p-8 space-y-4">
          <div className="mb-2">
            <h1 className="text-2xl font-normal text-[#10393b]">
              Become a Campus Vendor
            </h1>
            <p className="text-xs text-[#666666] mt-1">
              Receive verified laptop and phone requests from students on campus.
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-[8px] bg-red-50 text-red-600 text-xs flex items-center gap-2">
              <ExclamationCircleIcon className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs text-[#555555] mb-1">Business / Shop Name *</label>
            <input
              required
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="e.g. Apex Gadgets Hub"
              className="w-full h-10 px-3 rounded-[8px] bg-[#eceae2] focus:bg-white text-sm outline-none focus:ring-2 focus:ring-[#30c5ce]/30"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#555555] mb-1">Contact Name *</label>
              <input
                required
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Samuel Adebayo"
                className="w-full h-10 px-3 rounded-[8px] bg-[#eceae2] focus:bg-white text-sm outline-none focus:ring-2 focus:ring-[#30c5ce]/30"
              />
            </div>
            <div>
              <label className="block text-xs text-[#555555] mb-1">WhatsApp Phone *</label>
              <div className="relative">
                <DevicePhoneMobileIcon className="w-4 h-4 text-[#888888] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  required
                  type="tel"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  placeholder="2348012345678"
                  className="w-full h-10 pl-9 pr-3 rounded-[8px] bg-[#eceae2] focus:bg-white text-sm outline-none focus:ring-2 focus:ring-[#30c5ce]/30"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#555555] mb-1">Telegram Username / ID</label>
              <input
                type="text"
                value={telegramHandle}
                onChange={(e) => setTelegramHandle(e.target.value)}
                placeholder="@your_telegram"
                className="w-full h-10 px-3 rounded-[8px] bg-[#eceae2] focus:bg-white text-sm outline-none focus:ring-2 focus:ring-[#30c5ce]/30"
              />
            </div>
            <div>
              <label className="block text-xs text-[#555555] mb-1">Seller Type</label>
              <CustomDropdown
                options={TIER_OPTIONS}
                value={verificationTier}
                onChange={(v) => setVerificationTier(v as any)}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#555555] mb-1.5">Categories You Sell</label>
            <div className="flex flex-wrap gap-2">
              {(['LAPTOPS', 'PHONES', 'ACCESSORIES'] as const).map((cat) => {
                const active = categories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleCategory(cat)}
                    className={`px-3 py-1.5 rounded-[6px] text-xs cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#10393b] text-white'
                        : 'bg-[#eceae2] text-[#555555] hover:text-[#10393b]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#555555] mb-1">Physical Stall / Market Address</label>
              <div className="relative">
                <MapPinIcon className="w-4 h-4 text-[#888888] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={physicalLocation}
                  onChange={(e) => setPhysicalLocation(e.target.value)}
                  placeholder="Shop 14, Campus Market"
                  className="w-full h-10 pl-9 pr-3 rounded-[8px] bg-[#eceae2] focus:bg-white text-sm outline-none focus:ring-2 focus:ring-[#30c5ce]/30"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-[#555555] mb-1">NIN or Student ID</label>
              <input
                type="text"
                value={ninOrId}
                onChange={(e) => setNinOrId(e.target.value)}
                placeholder="ID number for verification"
                className="w-full h-10 px-3 rounded-[8px] bg-[#eceae2] focus:bg-white text-sm outline-none focus:ring-2 focus:ring-[#30c5ce]/30"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#555555] mb-1.5">Stall / Shopfront Photo</label>
            <div className="flex items-center gap-3">
              {stallPhoto && (
                <img
                  src={stallPhoto}
                  alt="Stall"
                  className="w-12 h-12 rounded-[6px] object-cover bg-[#eceae2]"
                />
              )}
              <label className="h-9 px-3 rounded-[6px] bg-[#eceae2] hover:bg-[#e4e1d7] text-xs text-[#10393b] flex items-center cursor-pointer transition-colors">
                <span>{uploadingPhoto ? 'Uploading...' : 'Upload Shopfront Photo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={uploadingPhoto}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handlePhotoUpload(f);
                  }}
                />
              </label>
            </div>
          </div>

          <div className="p-3.5 rounded-[10px] bg-[#eceae2] space-y-2.5">
            <span className="block text-[11px] text-[#666666] uppercase tracking-wider">
              Bank Details (Optional)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="Bank Name"
                className="w-full h-9 px-3 rounded-[6px] bg-white text-xs outline-none"
              />
              <input
                type="text"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="Account Number"
                className="w-full h-9 px-3 rounded-[6px] bg-white text-xs font-mono outline-none"
              />
            </div>
            <input
              type="text"
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              placeholder="Account Name"
              className="w-full h-9 px-3 rounded-[6px] bg-white text-xs outline-none"
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            disabled={submitting || uploadingPhoto}
            className="w-full h-11 text-sm"
          >
            {submitting ? 'Submitting...' : 'Submit Vendor Application'}
          </Button>
        </form>
      </div>
    </div>
  );
};
