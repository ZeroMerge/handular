import React from 'react';
import {
  Squares2X2Icon,
  ClipboardDocumentCheckIcon,
  ListBulletIcon,
  UserGroupIcon,
  BanknotesIcon,
  ClockIcon,
  ArrowRightOnRectangleIcon,
  ChevronLeftIcon,
  ShieldCheckIcon,
} from './components/ui/icons';
import { AdminLogin } from './components/AdminLogin';
import { navigate, pathToTab, tabToPath, usePathname, type AdminTab } from './lib/router';
import { API_BASE_URL, useAdminDashboard } from './hooks/useAdminDashboard';
import { DashboardPage } from './pages/DashboardPage';
import { ReviewsPage } from './pages/ReviewsPage';
import { RequestsPage } from './pages/RequestsPage';
import { VendorsPage } from './pages/VendorsPage';
import { DealsPage } from './pages/DealsPage';
import { TeamPage } from './pages/TeamPage';
import { AuditLogPage } from './pages/AuditLogPage';
import { RequestModal } from './components/modals/RequestModal';
import { ReviewModal } from './components/modals/ReviewModal';
import { DealModal } from './components/modals/DealModal';
import { AddVendorModal, EditVendorModal } from './components/modals/VendorModals';
import { InviteStaffModal } from './components/modals/InviteStaffModal';

const getFriendlyStatus = (status: string) => {
  switch (status) {
    case 'OPEN':
      return 'Active';
    case 'BROADCASTED':
      return 'Sourcing';
    case 'OFFERS_READY':
      return 'Offers Ready';
    case 'DEAL_LOCKED':
      return 'Deal Reserved';
    case 'COMPLETED':
      return 'Completed';
    case 'EXPIRED':
      return 'Expired';
    default:
      return status.replace(/_/g, ' ');
  }
};

export function App() {
  const pathname = usePathname();
  const currentTab: AdminTab = pathToTab(pathname);
  const setCurrentTab = (tab: AdminTab) => navigate(tabToPath(tab));
  const d = useAdminDashboard();

  if (!d.adminUser) {
    return <AdminLogin apiBaseUrl={API_BASE_URL} onLoginSuccess={d.handleLoginSuccess} />;
  }

  const navItems: {
    key: AdminTab;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
    badgeColor?: string;
  }[] = [
    { key: 'dashboard', label: 'Dashboard', icon: Squares2X2Icon },
    {
      key: 'reviews',
      label: 'Reviews',
      icon: ClipboardDocumentCheckIcon,
      badge: d.reviews.length > 0 ? d.reviews.length : undefined,
      badgeColor: 'bg-[#ffad24]/20 text-[#ffad24]',
    },
    {
      key: 'requests',
      label: 'Requests',
      icon: ListBulletIcon,
      badge: d.requests.length > 0 ? d.requests.length : undefined,
    },
    {
      key: 'sellers',
      label: 'Vendors',
      icon: UserGroupIcon,
      badge: d.sellers.length > 0 ? d.sellers.length : undefined,
    },
    { key: 'deals', label: 'Deals', icon: BanknotesIcon },
    {
      key: 'team',
      label: 'Team',
      icon: ShieldCheckIcon,
      badge: d.staffMembers.length > 0 ? d.staffMembers.length : undefined,
    },
    { key: 'audit', label: 'Audit Log', icon: ClockIcon },
  ];

  return (
    <div className="min-h-screen bg-[#f5f4ef] flex font-sans text-[#10393b] selection:bg-[#10393b] selection:text-white">
      <aside
        className={`bg-white flex flex-col justify-between hidden md:flex shrink-0 sticky top-0 h-screen overflow-hidden transition-all duration-200 select-none ${
          d.isSidebarCollapsed ? 'w-16' : 'w-56'
        }`}
      >
        <div>
          {d.isSidebarCollapsed ? (
            <div className="h-16 flex items-center justify-center">
              <button
                onClick={d.toggleSidebar}
                className="cursor-pointer p-1.5 rounded-[6px] hover:bg-[#eceae2] transition-colors"
                title="Expand sidebar"
              >
                <img src="/handular_icon.png" alt="Handular" className="w-8 h-8 max-w-[32px] rounded-[6px] object-contain" />
              </button>
            </div>
          ) : (
            <div className="h-16 px-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <img src="/handular_icon.png" alt="Handular" className="w-8 h-8 max-w-[32px] rounded-[6px] object-contain" />
                <span className="text-sm font-medium tracking-tight text-[#10393b]">Handular</span>
              </div>
              <button
                onClick={d.toggleSidebar}
                className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[#888888] hover:text-[#10393b] hover:bg-[#eceae2] transition-colors cursor-pointer"
                title="Collapse sidebar"
              >
                <ChevronLeftIcon className="w-4 h-4" />
              </button>
            </div>
          )}

          <nav className="px-2.5 space-y-1 mt-1">
            {navItems.map(({ key, label, icon: Icon, badge, badgeColor }) =>
              d.isSidebarCollapsed ? (
                <button
                  key={key}
                  onClick={() => setCurrentTab(key)}
                  title={label}
                  className={`relative w-10 h-10 mx-auto rounded-[6px] flex items-center justify-center transition-all cursor-pointer ${
                    currentTab === key ? 'bg-black/10 text-[#0f2d2e]' : 'text-[#10393b]/70 hover:bg-[#eceae2] hover:text-[#10393b]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {key === 'reviews' && badge !== undefined && (
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#ffad24]" />
                  )}
                </button>
              ) : (
                <button
                  key={key}
                  onClick={() => setCurrentTab(key)}
                  className={`w-full h-9 px-3 rounded-[6px] text-xs flex items-center justify-between transition-all cursor-pointer ${
                    currentTab === key
                      ? 'bg-black/10 text-[#0f2d2e] font-medium'
                      : 'text-[#10393b]/70 hover:bg-[#eceae2] hover:text-[#10393b] font-normal'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4" />
                    <span>{label}</span>
                  </div>
                  {badge !== undefined && (
                    <span className={`text-[11px] font-mono ${badgeColor ? `px-1.5 py-0.5 rounded-[4px] ${badgeColor}` : 'text-[#888888]'}`}>
                      {badge}
                    </span>
                  )}
                </button>
              )
            )}
          </nav>
        </div>

        <div className={d.isSidebarCollapsed ? 'p-3 text-[11px] text-[#888888] flex justify-center' : 'p-4 text-[11px] text-[#888888]'}>
          {d.isSidebarCollapsed ? (
            <button
              onClick={d.handleSignOut}
              className="w-10 h-10 rounded-[6px] flex items-center justify-center text-[#888888] hover:text-red-600 hover:bg-[#eceae2] transition-colors cursor-pointer"
              title={`Sign Out (${d.adminUser.email})`}
            >
              <ArrowRightOnRectangleIcon className="w-4 h-4" />
            </button>
          ) : (
            <div className="flex items-center justify-between">
              <span className="truncate max-w-[120px] font-normal text-[#666666]">{d.adminUser.email}</span>
              <button
                onClick={d.handleSignOut}
                className="text-[#888888] hover:text-red-600 font-normal flex items-center gap-1 cursor-pointer transition-colors"
                title="Sign Out"
              >
                <ArrowRightOnRectangleIcon className="w-3.5 h-3.5" />
                <span>Exit</span>
              </button>
            </div>
          )}
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        {d.actionMessage && (
          <div className="bg-[#10393b] text-white px-6 py-2.5 text-xs flex items-center justify-between animate-chat-morph">
            <span className="font-normal">{d.actionMessage}</span>
            <button onClick={() => d.setActionMessage(null)} className="text-xs text-[#30c5ce] hover:underline font-normal cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-8 overflow-y-auto no-scrollbar max-w-7xl w-full mx-auto pb-24 md:pb-8">
          {currentTab === 'dashboard' && (
            <DashboardPage
              metrics={d.metrics}
              requests={d.requests}
              reviews={d.reviews}
              sellers={d.sellers}
              isRefreshing={d.isRefreshing}
              getFriendlyStatus={getFriendlyStatus}
              onViewAllRequests={() => setCurrentTab('requests')}
              onSelectRequest={d.setSelectedRequest}
            />
          )}
          {currentTab === 'reviews' && <ReviewsPage reviews={d.reviews} onOpenReview={d.handleOpenReview} />}
          {currentTab === 'requests' && (
            <RequestsPage
              requests={d.requests}
              filteredRequests={d.filteredRequests}
              reviews={d.reviews}
              isRefreshing={d.isRefreshing}
              categoryFilter={d.categoryFilter}
              setCategoryFilter={d.setCategoryFilter}
              statusFilter={d.statusFilter}
              setStatusFilter={d.setStatusFilter}
              getFriendlyStatus={getFriendlyStatus}
              onSelectRequest={d.setSelectedRequest}
              onOpenReview={d.handleOpenReview}
              onGoToReviews={() => setCurrentTab('reviews')}
            />
          )}
          {currentTab === 'sellers' && (
            <VendorsPage
              sellers={d.sellers}
              onAddSeller={() => d.setShowAddSellerModal(true)}
              onEditSeller={d.handleOpenEditSeller}
              onApproveSeller={d.handleApproveSeller}
              onRejectSeller={d.handleRejectSeller}
            />
          )}
          {currentTab === 'deals' && (
            <DealsPage
              deals={d.deals}
              dealsFilter={d.dealsFilter}
              setDealsFilter={d.setDealsFilter}
              onManageDeal={(deal) => {
                d.setSelectedDeal(deal);
                d.setDisputeInput(deal.disputeReason || '');
                d.setShowDisputeBox(false);
              }}
            />
          )}
          {currentTab === 'team' && (
            <TeamPage
              adminUser={d.adminUser}
              staffMembers={d.staffMembers}
              onInviteClick={() => d.setShowInviteStaffModal(true)}
              onRemoveStaff={d.handleRemoveStaff}
            />
          )}
          {currentTab === 'audit' && <AuditLogPage auditLogs={d.auditLogs} />}
        </main>
      </div>

      <nav className="fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur-md h-16 flex items-center justify-around z-30 md:hidden px-2">
        {navItems
          .filter((item) => item.key !== 'team')
          .map(({ key, label, icon: Icon, badge }) => (
            <button
              key={key}
              onClick={() => setCurrentTab(key)}
              className={`relative flex flex-col items-center justify-center gap-1 py-1.5 px-2.5 rounded-[6px] transition-all cursor-pointer ${
                currentTab === key ? 'bg-black/10 text-[#0f2d2e] font-medium' : 'text-[#10393b]/60 hover:text-[#10393b]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px]">{key === 'audit' ? 'Audit' : label}</span>
              {key === 'reviews' && badge !== undefined && <span className="absolute top-1 right-2 w-2 h-2 rounded-full bg-[#ffad24]" />}
              {key === 'requests' && badge !== undefined && (
                <span className="absolute top-1 right-2 text-[9px] font-mono px-1 rounded-full bg-black/10 text-[#10393b]">{badge}</span>
              )}
            </button>
          ))}
      </nav>

      {d.selectedRequest && (
        <RequestModal
          request={d.selectedRequest}
          reviews={d.reviews}
          getFriendlyStatus={getFriendlyStatus}
          onClose={() => d.setSelectedRequest(null)}
          onRebroadcast={d.handleRebroadcast}
          onSimulateOffer={d.handleSimulateOffer}
          onOpenReview={d.handleOpenReview}
        />
      )}
      {d.activeReview && (
        <ReviewModal
          review={d.activeReview}
          editPrice={d.editPrice}
          setEditPrice={d.setEditPrice}
          editGrade={d.editGrade}
          setEditGrade={d.setEditGrade}
          showRejectBox={d.showRejectBox}
          setShowRejectBox={d.setShowRejectBox}
          rejectReason={d.rejectReason}
          setRejectReason={d.setRejectReason}
          onClose={() => d.setActiveReview(null)}
          onApprove={d.handleApproveReview}
          onReject={d.handleRejectReview}
        />
      )}
      {d.selectedDeal && (
        <DealModal
          deal={d.selectedDeal}
          disputeInput={d.disputeInput}
          setDisputeInput={d.setDisputeInput}
          showDisputeBox={d.showDisputeBox}
          setShowDisputeBox={d.setShowDisputeBox}
          onClose={() => {
            d.setSelectedDeal(null);
            d.setShowDisputeBox(false);
            d.setDisputeInput('');
          }}
          onUpdateStage={d.handleUpdateDealStage}
        />
      )}
      {d.showAddSellerModal && (
        <AddVendorModal
          newSellerName={d.newSellerName}
          setNewSellerName={d.setNewSellerName}
          newSellerContact={d.newSellerContact}
          setNewSellerContact={d.setNewSellerContact}
          newSellerPhone={d.newSellerPhone}
          setNewSellerPhone={d.setNewSellerPhone}
          newSellerCategory={d.newSellerCategory}
          setNewSellerCategory={d.setNewSellerCategory}
          newSellerTier={d.newSellerTier}
          setNewSellerTier={d.setNewSellerTier}
          newSellerLocation={d.newSellerLocation}
          setNewSellerLocation={d.setNewSellerLocation}
          newSellerStallPhoto={d.newSellerStallPhoto}
          newSellerBankName={d.newSellerBankName}
          setNewSellerBankName={d.setNewSellerBankName}
          newSellerAccountNumber={d.newSellerAccountNumber}
          setNewSellerAccountNumber={d.setNewSellerAccountNumber}
          newSellerAccountName={d.newSellerAccountName}
          setNewSellerAccountName={d.setNewSellerAccountName}
          uploadingPhoto={d.uploadingPhoto}
          onUploadPhoto={d.handleUploadStallPhoto}
          onSubmit={d.handleCreateSeller}
          onClose={() => d.setShowAddSellerModal(false)}
        />
      )}
      {d.showInviteStaffModal && (
        <InviteStaffModal
          inviteStaffName={d.inviteStaffName}
          setInviteStaffName={d.setInviteStaffName}
          inviteStaffEmail={d.inviteStaffEmail}
          setInviteStaffEmail={d.setInviteStaffEmail}
          inviteStaffPassword={d.inviteStaffPassword}
          setInviteStaffPassword={d.setInviteStaffPassword}
          inviteStaffRole={d.inviteStaffRole}
          setInviteStaffRole={d.setInviteStaffRole}
          onSubmit={d.handleInviteStaff}
          onClose={() => d.setShowInviteStaffModal(false)}
        />
      )}
      {d.editingSeller && (
        <EditVendorModal
          seller={d.editingSeller}
          editSellerName={d.editSellerName}
          setEditSellerName={d.setEditSellerName}
          editSellerContact={d.editSellerContact}
          setEditSellerContact={d.setEditSellerContact}
          editSellerPhone={d.editSellerPhone}
          setEditSellerPhone={d.setEditSellerPhone}
          editSellerCategory={d.editSellerCategory}
          setEditSellerCategory={d.setEditSellerCategory}
          editSellerTier={d.editSellerTier}
          setEditSellerTier={d.setEditSellerTier}
          editSellerLocation={d.editSellerLocation}
          setEditSellerLocation={d.setEditSellerLocation}
          editSellerStallPhoto={d.editSellerStallPhoto}
          editSellerBankName={d.editSellerBankName}
          setEditSellerBankName={d.setEditSellerBankName}
          editSellerAccountNumber={d.editSellerAccountNumber}
          setEditSellerAccountNumber={d.setEditSellerAccountNumber}
          editSellerAccountName={d.editSellerAccountName}
          setEditSellerAccountName={d.setEditSellerAccountName}
          uploadingPhoto={d.uploadingPhoto}
          onUploadPhoto={d.handleUploadStallPhoto}
          onSubmit={d.handleUpdateSeller}
          onDelete={d.handleDeleteSeller}
          onClose={() => d.setEditingSeller(null)}
        />
      )}
    </div>
  );
}

export default App;
