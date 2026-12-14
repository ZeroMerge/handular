import React from 'react';
import { XMarkIcon } from '../ui/icons';
import { Button } from '../ui/button';
import { CustomDropdown } from '../ui/CustomDropdown';

const STAFF_ROLE_OPTIONS = [
  { value: 'STAFF', label: 'Staff Member' },
  { value: 'ADMIN', label: 'Administrator' },
];

interface InviteStaffModalProps {
  inviteStaffName: string;
  setInviteStaffName: (v: string) => void;
  inviteStaffEmail: string;
  setInviteStaffEmail: (v: string) => void;
  inviteStaffPassword: string;
  setInviteStaffPassword: (v: string) => void;
  inviteStaffRole: 'STAFF' | 'ADMIN';
  setInviteStaffRole: (v: 'STAFF' | 'ADMIN') => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export const InviteStaffModal: React.FC<InviteStaffModalProps> = ({
  inviteStaffName,
  setInviteStaffName,
  inviteStaffEmail,
  setInviteStaffEmail,
  inviteStaffPassword,
  setInviteStaffPassword,
  inviteStaffRole,
  setInviteStaffRole,
  onSubmit,
  onClose,
}) => (
  <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
    <form
      onSubmit={onSubmit}
      className="bg-white rounded-[10px] w-full max-w-md p-6 sm:p-7 space-y-4 animate-chat-morph"
    >
      <div className="flex items-center justify-between border-b border-[#eceae2] pb-2">
        <h3 className="text-base font-normal text-[#10393b]">Invite Team Member</h3>
        <button
          type="button"
          onClick={onClose}
          className="w-7 h-7 rounded-[4px] hover:bg-[#eceae2] flex items-center justify-center text-[#777777] hover:text-[#10393b] cursor-pointer"
        >
          <XMarkIcon className="w-4 h-4" />
        </button>
      </div>

      <div>
        <span className="block text-xs font-normal text-[#555555] mb-1.5">Full Name</span>
        <input
          required
          type="text"
          placeholder="e.g. Tunde Bakare"
          value={inviteStaffName}
          onChange={(e) => setInviteStaffName(e.target.value)}
          className="w-full h-10 px-3 rounded-[6px] bg-[#eceae2] focus:bg-white text-sm text-[#10393b] outline-none focus:ring-2 focus:ring-[#30c5ce]/30 border-0"
        />
      </div>

      <div>
        <span className="block text-xs font-normal text-[#555555] mb-1.5">Email</span>
        <input
          required
          type="email"
          placeholder="staff@handular.com"
          value={inviteStaffEmail}
          onChange={(e) => setInviteStaffEmail(e.target.value)}
          className="w-full h-10 px-3 rounded-[6px] bg-[#eceae2] focus:bg-white text-sm text-[#10393b] outline-none focus:ring-2 focus:ring-[#30c5ce]/30 border-0"
        />
      </div>

      <div>
        <span className="block text-xs font-normal text-[#555555] mb-1.5">Temporary Password</span>
        <input
          required
          minLength={8}
          type="password"
          placeholder="Min 8 characters"
          value={inviteStaffPassword}
          onChange={(e) => setInviteStaffPassword(e.target.value)}
          className="w-full h-10 px-3 rounded-[6px] bg-[#eceae2] focus:bg-white text-sm text-[#10393b] outline-none focus:ring-2 focus:ring-[#30c5ce]/30 border-0"
        />
      </div>

      <div>
        <span className="block text-xs font-normal text-[#555555] mb-1.5">Role</span>
        <CustomDropdown
          options={STAFF_ROLE_OPTIONS}
          value={inviteStaffRole}
          onChange={(val) => setInviteStaffRole(val as 'STAFF' | 'ADMIN')}
        />
      </div>

      <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#eceae2]">
        <Button type="button" variant="ghost" size="sm" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" size="sm">
          Send Invite
        </Button>
      </div>
    </form>
  </div>
);
