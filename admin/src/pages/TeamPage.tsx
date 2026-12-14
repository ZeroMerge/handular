import React from 'react';
import { PlusIcon } from '../components/ui/icons';
import { Button } from '../components/ui/button';

export interface StaffMemberItem {
  id: string;
  email: string;
  fullName: string;
  role: string;
  createdAt: string;
}

interface TeamPageProps {
  adminUser: { email: string; fullName: string; role: string } | null;
  staffMembers: StaffMemberItem[];
  onInviteClick: () => void;
  onRemoveStaff: (id: string) => void;
}

export const TeamPage: React.FC<TeamPageProps> = ({
  adminUser,
  staffMembers,
  onInviteClick,
  onRemoveStaff,
}) => (
  <div key="team" className="space-y-5 animate-chat-morph">
    <div className="bg-white rounded-[10px] p-6 flex items-center justify-between gap-4">
      <h2 className="text-xl sm:text-2xl font-normal text-[#10393b]">Team</h2>
      {adminUser?.role === 'ADMIN' && (
        <Button
          variant="primary"
          size="sm"
          onClick={onInviteClick}
          className="h-10 px-4 text-xs"
        >
          <PlusIcon className="w-4 h-4 mr-1.5" />
          <span>Invite Member</span>
        </Button>
      )}
    </div>

    <div className="bg-white rounded-[10px] p-6 space-y-2.5">
      {staffMembers.length === 0 ? (
        <p className="text-xs text-[#777777]">No team members found.</p>
      ) : (
        staffMembers.map((member) => (
          <div
            key={member.id}
            className="p-4 rounded-[6px] bg-[#eceae2] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-[#10393b]">{member.fullName}</span>
                <span className="px-2 py-0.5 rounded-[3px] text-[10px] font-mono bg-white text-[#10393b]">
                  {member.role}
                </span>
              </div>
              <span className="text-xs text-[#666666]">{member.email}</span>
            </div>

            {adminUser?.role === 'ADMIN' && member.email !== adminUser?.email && (
              <button
                type="button"
                onClick={() => onRemoveStaff(member.id)}
                className="h-8 px-3 rounded-[5px] bg-white hover:bg-red-50 text-xs text-red-600 transition-colors cursor-pointer self-start sm:self-center"
              >
                Remove
              </button>
            )}
          </div>
        ))
      )}
    </div>
  </div>
);
