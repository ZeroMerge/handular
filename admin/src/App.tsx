import React, { useState, useEffect } from 'react';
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
import type {
  DashboardMetrics,
  AdminRequestItem,
  ReviewItem,
  SellerRecord,
  AuditLogItem,
  DealRecord,
} from './types';
import { AdminLogin } from './components/AdminLogin';
import { navigate, pathToTab, tabToPath, usePathname, type AdminTab } from './lib/router';
import { DashboardPage } from './pages/DashboardPage';
import { ReviewsPage } from './pages/ReviewsPage';
import { RequestsPage } from './pages/RequestsPage';
import { VendorsPage } from './pages/VendorsPage';
import { DealsPage } from './pages/DealsPage';
import { TeamPage, type StaffMemberItem } from './pages/TeamPage';
import { AuditLogPage } from './pages/AuditLogPage';
import { RequestModal } from './components/modals/RequestModal';
import { ReviewModal } from './components/modals/ReviewModal';
import { DealModal } from './components/modals/DealModal';
import { AddVendorModal, EditVendorModal } from './components/modals/VendorModals';
import { InviteStaffModal } from './components/modals/InviteStaffModal';

const getApiBaseUrl = () => {
  const envUrl = import.meta.env.VITE_API_URL?.trim();
  if (envUrl && !envUrl.includes('localhost') && !envUrl.includes('127.0.0.1')) {
    return envUrl.replace(/\/+$/, '');
  }
  return import.meta.env.PROD ? 'https://handular-api.onrender.com' : '';
};

const API_BASE_URL = getApiBaseUrl();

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

  const [adminUser, setAdminUser] = useState<{
    email: string;
    fullName: string;
    role: string;
  } | null>(() => {
    try {
      const saved = localStorage.getItem('handular_admin_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem('handular_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const toggleSidebar = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('handular_sidebar_collapsed', String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [requests, setRequests] = useState<AdminRequestItem[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [sellers, setSellers] = useState<SellerRecord[]>([]);
  const [deals, setDeals] = useState<DealRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Filters
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [dealsFilter, setDealsFilter] = useState<
    'ALL' | 'IN_PROGRESS' | 'INSPECTION' | 'SUCCESSFUL' | 'DISPUTED'
  >('ALL');

  // Modals
  const [selectedRequest, setSelectedRequest] = useState<AdminRequestItem | null>(null);
  const [selectedDeal, setSelectedDeal] = useState<DealRecord | null>(null);
  const [disputeInput, setDisputeInput] = useState('');
  const [showDisputeBox, setShowDisputeBox] = useState(false);

  // Review state
  const [activeReview, setActiveReview] = useState<ReviewItem | null>(null);
  const [editPrice, setEditPrice] = useState<number>(0);
  const [editGrade, setEditGrade] = useState<string>('');
  const [rejectReason, setRejectReason] = useState<string>('');
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  // Add Seller modal state
  const [showAddSellerModal, setShowAddSellerModal] = useState(false);
  const [newSellerName, setNewSellerName] = useState('');
  const [newSellerContact, setNewSellerContact] = useState('');
  const [newSellerPhone, setNewSellerPhone] = useState('');
  const [newSellerCategory, setNewSellerCategory] = useState<'LAPTOPS' | 'PHONES' | 'ACCESSORIES'>(
    'LAPTOPS'
  );
  const [newSellerLocation, setNewSellerLocation] = useState('');
  const [newSellerTier, setNewSellerTier] = useState<'BASIC' | 'TIER_1_VERIFIED'>(
    'TIER_1_VERIFIED'
  );
  const [newSellerStallPhoto, setNewSellerStallPhoto] = useState('');
  const [newSellerBankName, setNewSellerBankName] = useState('');
  const [newSellerAccountNumber, setNewSellerAccountNumber] = useState('');
  const [newSellerAccountName, setNewSellerAccountName] = useState('');

  // Edit Seller modal state
  const [editingSeller, setEditingSeller] = useState<SellerRecord | null>(null);
  const [editSellerName, setEditSellerName] = useState('');
  const [editSellerContact, setEditSellerContact] = useState('');
  const [editSellerPhone, setEditSellerPhone] = useState('');
  const [editSellerCategory, setEditSellerCategory] = useState<
    'LAPTOPS' | 'PHONES' | 'ACCESSORIES'
  >('LAPTOPS');
  const [editSellerLocation, setEditSellerLocation] = useState('');
  const [editSellerTier, setEditSellerTier] = useState<'BASIC' | 'TIER_1_VERIFIED'>(
    'TIER_1_VERIFIED'
  );
  const [editSellerStallPhoto, setEditSellerStallPhoto] = useState('');
  const [editSellerBankName, setEditSellerBankName] = useState('');
  const [editSellerAccountNumber, setEditSellerAccountNumber] = useState('');
  const [editSellerAccountName, setEditSellerAccountName] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Team / Staff Management state
  const [staffMembers, setStaffMembers] = useState<StaffMemberItem[]>([]);
  const [showInviteStaffModal, setShowInviteStaffModal] = useState(false);
  const [inviteStaffName, setInviteStaffName] = useState('');
  const [inviteStaffEmail, setInviteStaffEmail] = useState('');
  const [inviteStaffPassword, setInviteStaffPassword] = useState('');
  const [inviteStaffRole, setInviteStaffRole] = useState<'STAFF' | 'ADMIN'>('STAFF');

  const handleLoginSuccess = (user: any, token: string) => {
    setAdminUser(user);
    try {
      localStorage.setItem('handular_admin_user', JSON.stringify(user));
      localStorage.setItem('handular_admin_token', token);
    } catch (e) {
      console.warn('Could not save admin session to storage', e);
    }
  };

  const handleSignOut = () => {
    setAdminUser(null);
    try {
      localStorage.removeItem('handular_admin_user');
      localStorage.removeItem('handular_admin_token');
    } catch (e) {
      console.warn('Could not clear admin storage', e);
    }
  };

  const adminFetch = async (url: string, init: RequestInit = {}) => {
    const token = localStorage.getItem('handular_admin_token');
    const headers = new Headers(init.headers);
    if (token) headers.set('Authorization', `Bearer ${token}`);
    const res = await fetch(url, { ...init, headers });
    if (res.status === 401) {
      handleSignOut();
    }
    return res;
  };

  const fetchDashboardData = async () => {
    setIsRefreshing(true);
    try {
      const [
        metricsRes,
        requestsRes,
        reviewsRes,
        sellersRes,
        dealsRes,
        auditRes,
        staffRes,
      ] = await Promise.all([
        adminFetch(`${API_BASE_URL}/api/v1/admin/metrics`),
        adminFetch(`${API_BASE_URL}/api/v1/admin/requests`),
        adminFetch(`${API_BASE_URL}/api/v1/admin/reviews`),
        adminFetch(`${API_BASE_URL}/api/v1/admin/sellers`),
        adminFetch(`${API_BASE_URL}/api/v1/admin/deals`),
        adminFetch(`${API_BASE_URL}/api/v1/admin/audit-logs`),
        adminFetch(`${API_BASE_URL}/api/v1/admin/staff`),
      ]);

      if (metricsRes.ok) setMetrics(await metricsRes.json());
      if (requestsRes.ok) setRequests((await requestsRes.json()).data || []);
      if (reviewsRes.ok) setReviews((await reviewsRes.json()).data || []);
      if (sellersRes.ok) setSellers((await sellersRes.json()).data || []);
      if (dealsRes.ok) setDeals((await dealsRes.json()).data || []);
      if (auditRes.ok) setAuditLogs((await auditRes.json()).data || []);
      if (staffRes.ok) setStaffMembers((await staffRes.json()).data || []);
    } catch (err) {
      console.error('Error fetching admin data:', err);
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    if (adminUser) {
      fetchDashboardData();
    }
  }, [adminUser]);

  const handleUploadStallPhoto = async (
    file: File,
    target: 'new' | 'edit',
    sellerId?: string
  ) => {
    setUploadingPhoto(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const entityId = sellerId || `draft-${Date.now()}`;
      const res = await adminFetch(`${API_BASE_URL}/api/v1/media/upload`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          file: dataUrl,
          entityType: 'vendors',
          entityId,
          publicId: 'stall-photo',
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (target === 'new') setNewSellerStallPhoto(data.url);
        else setEditSellerStallPhoto(data.url);
        setActionMessage('Stall photo uploaded.');
      }
    } catch (err) {
      console.error('Failed to upload stall photo:', err);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleOpenReview = (review: ReviewItem) => {
    setActiveReview(review);
    setEditPrice(review.price);
    setEditGrade(review.conditionGrade);
    setRejectReason('');
    setShowRejectBox(false);
  };

  const handleApproveReview = async () => {
    if (!activeReview) return;
    const targetReview = activeReview;

    setReviews((prev) => prev.filter((r) => r.id !== targetReview.id));
    setRequests((prev) =>
      prev.map((req) => {
        if (req.id === targetReview.requestId || req.publicToken === targetReview.requestToken) {
          return {
            ...req,
            offersReceived: (req.offersReceived || 0) + 1,
            pendingReviews: Math.max(0, (req.pendingReviews || 1) - 1),
            status: 'OFFERS_READY',
          };
        }
        return req;
      })
    );
    setActiveReview(null);
    setActionMessage(
      `Approved ${targetReview.brand} ${targetReview.model} for ${targetReview.buyerName}.`
    );

    try {
      await adminFetch(`${API_BASE_URL}/api/v1/admin/offers/${targetReview.id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ overridePrice: editPrice, overrideGrade: editGrade }),
      });
      fetchDashboardData();
    } catch (e) {
      console.warn('Real-time approve sync:', e);
    }
  };

  const handleRejectReview = async () => {
    if (!activeReview) return;
    const targetReview = activeReview;
    const finalReason =
      rejectReason.trim() || 'Offer declined by admin (did not meet quality or budget standards).';

    setReviews((prev) => prev.filter((r) => r.id !== targetReview.id));
    setRequests((prev) =>
      prev.map((req) => {
        if (req.id === targetReview.requestId || req.publicToken === targetReview.requestToken) {
          return { ...req, pendingReviews: Math.max(0, (req.pendingReviews || 1) - 1) };
        }
        return req;
      })
    );
    setActiveReview(null);
    setRejectReason('');
    setShowRejectBox(false);
    setActionMessage(
      `Declined ${targetReview.brand} ${targetReview.model}. Vendor notified.`
    );

    try {
      await adminFetch(`${API_BASE_URL}/api/v1/admin/offers/${targetReview.id}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: finalReason }),
      });
      fetchDashboardData();
    } catch (e) {
      console.warn('Real-time decline sync:', e);
    }
  };

  const handleRebroadcast = async (requestId: string) => {
    setActionMessage('Re-broadcasting request to verified campus vendors...');
    try {
      const res = await adminFetch(`${API_BASE_URL}/api/v1/admin/requests/${requestId}/broadcast`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (res.ok && data.message) {
        setActionMessage(data.message);
      }
      fetchDashboardData();
    } catch (e) {
      console.warn('Re-broadcast sync:', e);
    }
  };

  const handleSimulateOffer = async (requestId: string) => {
    try {
      const res = await adminFetch(
        `${API_BASE_URL}/api/v1/admin/requests/${requestId}/simulate-offer`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        }
      );
      const data = await res.json();
      if (res.ok && data.message) {
        setActionMessage(data.message);
        fetchDashboardData();
      }
    } catch (e) {
      console.warn('Simulate offer error:', e);
    }
  };

  const handleUpdateDealStage = async (
    dealId: string,
    stage: string,
    disputeReason?: string,
    pickupPin?: string
  ) => {
    try {
      const res = await adminFetch(`${API_BASE_URL}/api/v1/admin/deals/${dealId}/stage`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stage,
          disputeReason: disputeReason || undefined,
          pickupPin: pickupPin || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionMessage(data.error || 'Could not update deal stage.');
        return;
      }
      setSelectedDeal(null);
      setDisputeInput('');
      setShowDisputeBox(false);
      setActionMessage(
        `Deal moved to ${
          stage === 'INSPECTION'
            ? 'Campus Desk Inspection'
            : stage === 'SUCCESSFUL'
            ? 'Completed'
            : stage
        }.`
      );
      fetchDashboardData();
    } catch (e) {
      console.warn('Deal stage sync:', e);
    }
  };

  const handleCreateSeller = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await adminFetch(`${API_BASE_URL}/api/v1/admin/sellers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName: newSellerName,
          contactName: newSellerContact,
          whatsappNumber: newSellerPhone,
          categories: [newSellerCategory],
          physicalLocation: newSellerLocation || undefined,
          verificationTier: newSellerTier,
          stallPhoto: newSellerStallPhoto || undefined,
          bankName: newSellerBankName || undefined,
          accountNumber: newSellerAccountNumber || undefined,
          accountName: newSellerAccountName || undefined,
        }),
      });
      if (res.ok) {
        setShowAddSellerModal(false);
        setNewSellerName('');
        setNewSellerContact('');
        setNewSellerPhone('');
        setNewSellerLocation('');
        setNewSellerTier('TIER_1_VERIFIED');
        setNewSellerStallPhoto('');
        setNewSellerBankName('');
        setNewSellerAccountNumber('');
        setNewSellerAccountName('');
        setActionMessage('Verified vendor registered.');
        fetchDashboardData();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleOpenEditSeller = (seller: SellerRecord) => {
    setEditingSeller(seller);
    setEditSellerName(seller.businessName);
    setEditSellerContact(seller.contactName);
    setEditSellerPhone(seller.whatsappNumber);
    setEditSellerCategory((seller.categories[0] as any) || 'LAPTOPS');
    setEditSellerLocation(seller.physicalLocation || '');
    setEditSellerTier(seller.verificationTier || 'TIER_1_VERIFIED');
    setEditSellerStallPhoto(seller.stallPhoto || '');
    setEditSellerBankName(seller.bankName || '');
    setEditSellerAccountNumber(seller.accountNumber || '');
    setEditSellerAccountName(seller.accountName || '');
  };

  const handleUpdateSeller = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSeller) return;
    try {
      const res = await adminFetch(`${API_BASE_URL}/api/v1/admin/sellers/${editingSeller.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName: editSellerName,
          contactName: editSellerContact,
          whatsappNumber: editSellerPhone,
          categories: [editSellerCategory],
          physicalLocation: editSellerLocation || undefined,
          verificationTier: editSellerTier,
          stallPhoto: editSellerStallPhoto || undefined,
          bankName: editSellerBankName || undefined,
          accountNumber: editSellerAccountNumber || undefined,
          accountName: editSellerAccountName || undefined,
        }),
      });
      if (res.ok) {
        setEditingSeller(null);
        setActionMessage('Vendor profile updated.');
        fetchDashboardData();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeleteSeller = async (sellerId: string) => {
    if (!window.confirm('Remove this vendor and delete their uploaded media?')) return;
    try {
      const res = await adminFetch(`${API_BASE_URL}/api/v1/admin/sellers/${sellerId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setSellers((prev) => prev.filter((s) => s.id !== sellerId));
        setEditingSeller(null);
        setActionMessage('Vendor and uploaded media removed.');
      }
    } catch (err) {
      console.error('Failed to remove vendor:', err);
    }
  };

  const handleApproveSeller = async (sellerId: string) => {
    try {
      const res = await adminFetch(`${API_BASE_URL}/api/v1/admin/sellers/${sellerId}/approve`, {
        method: 'POST',
      });
      if (res.ok) {
        setActionMessage('Vendor application approved.');
        fetchDashboardData();
      }
    } catch (err) {
      console.error('Failed to approve vendor:', err);
    }
  };

  const handleRejectSeller = async (sellerId: string) => {
    try {
      const res = await adminFetch(`${API_BASE_URL}/api/v1/admin/sellers/${sellerId}/reject`, {
        method: 'POST',
      });
      if (res.ok) {
        setActionMessage('Vendor application rejected.');
        fetchDashboardData();
      }
    } catch (err) {
      console.error('Failed to reject vendor:', err);
    }
  };

  const handleInviteStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await adminFetch(`${API_BASE_URL}/api/v1/admin/staff`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: inviteStaffName.trim(),
          email: inviteStaffEmail.trim(),
          password: inviteStaffPassword,
          role: inviteStaffRole,
        }),
      });
      const data = await res.json();
      if (res.ok && data.data) {
        setStaffMembers((prev) => [...prev, data.data]);
        setShowInviteStaffModal(false);
        setInviteStaffName('');
        setInviteStaffEmail('');
        setInviteStaffPassword('');
        setInviteStaffRole('STAFF');
        setActionMessage(`Invited ${data.data.fullName} (${data.data.role}).`);
      } else if (data?.error) {
        setActionMessage(data.error);
      }
    } catch (err) {
      console.error('Failed to invite staff:', err);
    }
  };

  const handleRemoveStaff = async (staffId: string) => {
    if (!window.confirm('Remove this team member from the platform?')) return;
    try {
      const res = await adminFetch(`${API_BASE_URL}/api/v1/admin/staff/${staffId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setStaffMembers((prev) => prev.filter((m) => m.id !== staffId));
        setActionMessage('Team member removed.');
      }
    } catch (err) {
      console.error('Failed to remove staff:', err);
    }
  };

  const filteredRequests = requests.filter((r) => {
    const matchCat = categoryFilter === 'ALL' || r.category === categoryFilter;
    const matchStatus = statusFilter === 'ALL' || r.status === statusFilter;
    return matchCat && matchStatus;
  });

  if (!adminUser) {
    return <AdminLogin apiBaseUrl={API_BASE_URL} onLoginSuccess={handleLoginSuccess} />;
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
      badge: reviews.length > 0 ? reviews.length : undefined,
      badgeColor: 'bg-[#ffad24]/20 text-[#ffad24]',
    },
    {
      key: 'requests',
      label: 'Requests',
      icon: ListBulletIcon,
      badge: requests.length > 0 ? requests.length : undefined,
    },
    {
      key: 'sellers',
      label: 'Vendors',
      icon: UserGroupIcon,
      badge: sellers.length > 0 ? sellers.length : undefined,
    },
    { key: 'deals', label: 'Deals', icon: BanknotesIcon },
    {
      key: 'team',
      label: 'Team',
      icon: ShieldCheckIcon,
      badge: staffMembers.length > 0 ? staffMembers.length : undefined,
    },
    { key: 'audit', label: 'Audit Log', icon: ClockIcon },
  ];

  return (
    <div className="min-h-screen bg-[#f5f4ef] flex font-sans text-[#10393b] selection:bg-[#10393b] selection:text-white">
      {/* Sidebar - STICKY, NON-SCROLLABLE, COLLAPSIBLE */}
      <aside
        className={`bg-white flex flex-col justify-between hidden md:flex shrink-0 sticky top-0 h-screen overflow-hidden transition-all duration-200 select-none ${
          isSidebarCollapsed ? 'w-16' : 'w-56'
        }`}
      >
        <div>
          {isSidebarCollapsed ? (
            <div className="h-16 flex items-center justify-center">
              <button
                onClick={toggleSidebar}
                className="cursor-pointer p-1.5 rounded-[6px] hover:bg-[#eceae2] transition-colors"
                title="Expand sidebar"
              >
                <img
                  src="/handular_icon.png"
                  alt="Handular"
                  className="w-8 h-8 max-w-[32px] rounded-[6px] object-contain"
                />
              </button>
            </div>
          ) : (
            <div className="h-16 px-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <img
                  src="/handular_icon.png"
                  alt="Handular"
                  className="w-8 h-8 max-w-[32px] rounded-[6px] object-contain"
                />
                <span className="text-sm font-medium tracking-tight text-[#10393b]">Handular</span>
              </div>
              <button
                onClick={toggleSidebar}
                className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[#888888] hover:text-[#10393b] hover:bg-[#eceae2] transition-colors cursor-pointer"
                title="Collapse sidebar"
              >
                <ChevronLeftIcon className="w-4 h-4" />
              </button>
            </div>
          )}

          <nav className="px-2.5 space-y-1 mt-1">
            {navItems.map(({ key, label, icon: Icon, badge, badgeColor }) =>
              isSidebarCollapsed ? (
                <button
                  key={key}
                  onClick={() => setCurrentTab(key)}
                  title={label}
                  className={`relative w-10 h-10 mx-auto rounded-[6px] flex items-center justify-center transition-all cursor-pointer ${
                    currentTab === key
                      ? 'bg-black/10 text-[#0f2d2e]'
                      : 'text-[#10393b]/70 hover:bg-[#eceae2] hover:text-[#10393b]'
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
                    <span
                      className={`text-[11px] font-mono ${
                        badgeColor ? `px-1.5 py-0.5 rounded-[4px] ${badgeColor}` : 'text-[#888888]'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              )
            )}
          </nav>
        </div>

        {isSidebarCollapsed ? (
          <div className="p-3 text-[11px] text-[#888888] flex justify-center">
            <button
              onClick={handleSignOut}
              className="w-10 h-10 rounded-[6px] flex items-center justify-center text-[#888888] hover:text-red-600 hover:bg-[#eceae2] transition-colors cursor-pointer"
              title={`Sign Out (${adminUser.email})`}
            >
              <ArrowRightOnRectangleIcon className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="p-4 text-[11px] text-[#888888]">
            <div className="flex items-center justify-between">
              <span className="truncate max-w-[120px] font-normal text-[#666666]">
                {adminUser.email}
              </span>
              <button
                onClick={handleSignOut}
                className="text-[#888888] hover:text-red-600 font-normal flex items-center gap-1 cursor-pointer transition-colors"
                title="Sign Out"
              >
                <ArrowRightOnRectangleIcon className="w-3.5 h-3.5" />
                <span>Exit</span>
              </button>
            </div>
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {actionMessage && (
          <div className="bg-[#10393b] text-white px-6 py-2.5 text-xs flex items-center justify-between animate-chat-morph">
            <span className="font-normal">{actionMessage}</span>
            <button
              onClick={() => setActionMessage(null)}
              className="text-xs text-[#30c5ce] hover:underline font-normal cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-8 overflow-y-auto no-scrollbar max-w-7xl w-full mx-auto pb-24 md:pb-8">
          {currentTab === 'dashboard' && (
            <DashboardPage
              metrics={metrics}
              requests={requests}
              reviews={reviews}
              sellers={sellers}
              isRefreshing={isRefreshing}
              getFriendlyStatus={getFriendlyStatus}
              onViewAllRequests={() => setCurrentTab('requests')}
              onSelectRequest={setSelectedRequest}
            />
          )}

          {currentTab === 'reviews' && (
            <ReviewsPage reviews={reviews} onOpenReview={handleOpenReview} />
          )}

          {currentTab === 'requests' && (
            <RequestsPage
              requests={requests}
              filteredRequests={filteredRequests}
              reviews={reviews}
              isRefreshing={isRefreshing}
              categoryFilter={categoryFilter}
              setCategoryFilter={setCategoryFilter}
              statusFilter={statusFilter}
              setStatusFilter={setStatusFilter}
              getFriendlyStatus={getFriendlyStatus}
              onSelectRequest={setSelectedRequest}
              onOpenReview={handleOpenReview}
              onGoToReviews={() => setCurrentTab('reviews')}
            />
          )}

          {currentTab === 'sellers' && (
            <VendorsPage
              sellers={sellers}
              onAddSeller={() => setShowAddSellerModal(true)}
              onEditSeller={handleOpenEditSeller}
              onApproveSeller={handleApproveSeller}
              onRejectSeller={handleRejectSeller}
            />
          )}

          {currentTab === 'deals' && (
            <DealsPage
              deals={deals}
              dealsFilter={dealsFilter}
              setDealsFilter={setDealsFilter}
              onManageDeal={(deal) => {
                setSelectedDeal(deal);
                setDisputeInput(deal.disputeReason || '');
                setShowDisputeBox(false);
              }}
            />
          )}

          {currentTab === 'team' && (
            <TeamPage
              adminUser={adminUser}
              staffMembers={staffMembers}
              onInviteClick={() => setShowInviteStaffModal(true)}
              onRemoveStaff={handleRemoveStaff}
            />
          )}

          {currentTab === 'audit' && <AuditLogPage auditLogs={auditLogs} />}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur-md h-16 flex items-center justify-around z-30 md:hidden px-2">
        {navItems
          .filter((item) => item.key !== 'team')
          .map(({ key, label, icon: Icon, badge }) => (
            <button
              key={key}
              onClick={() => setCurrentTab(key)}
              className={`relative flex flex-col items-center justify-center gap-1 py-1.5 px-2.5 rounded-[6px] transition-all cursor-pointer ${
                currentTab === key
                  ? 'bg-black/10 text-[#0f2d2e] font-medium'
                  : 'text-[#10393b]/60 hover:text-[#10393b]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px]">{key === 'audit' ? 'Audit' : label}</span>
              {key === 'reviews' && badge !== undefined && (
                <span className="absolute top-1 right-2 w-2 h-2 rounded-full bg-[#ffad24]" />
              )}
              {key === 'requests' && badge !== undefined && (
                <span className="absolute top-1 right-2 text-[9px] font-mono px-1 rounded-full bg-black/10 text-[#10393b]">
                  {badge}
                </span>
              )}
            </button>
          ))}
      </nav>

      {/* Modals */}
      {selectedRequest && (
        <RequestModal
          request={selectedRequest}
          reviews={reviews}
          getFriendlyStatus={getFriendlyStatus}
          onClose={() => setSelectedRequest(null)}
          onRebroadcast={handleRebroadcast}
          onSimulateOffer={handleSimulateOffer}
          onOpenReview={handleOpenReview}
        />
      )}

      {activeReview && (
        <ReviewModal
          review={activeReview}
          editPrice={editPrice}
          setEditPrice={setEditPrice}
          editGrade={editGrade}
          setEditGrade={setEditGrade}
          showRejectBox={showRejectBox}
          setShowRejectBox={setShowRejectBox}
          rejectReason={rejectReason}
          setRejectReason={setRejectReason}
          onClose={() => setActiveReview(null)}
          onApprove={handleApproveReview}
          onReject={handleRejectReview}
        />
      )}

      {selectedDeal && (
        <DealModal
          deal={selectedDeal}
          disputeInput={disputeInput}
          setDisputeInput={setDisputeInput}
          showDisputeBox={showDisputeBox}
          setShowDisputeBox={setShowDisputeBox}
          onClose={() => {
            setSelectedDeal(null);
            setShowDisputeBox(false);
            setDisputeInput('');
          }}
          onUpdateStage={handleUpdateDealStage}
        />
      )}

      {showAddSellerModal && (
        <AddVendorModal
          newSellerName={newSellerName}
          setNewSellerName={setNewSellerName}
          newSellerContact={newSellerContact}
          setNewSellerContact={setNewSellerContact}
          newSellerPhone={newSellerPhone}
          setNewSellerPhone={setNewSellerPhone}
          newSellerCategory={newSellerCategory}
          setNewSellerCategory={setNewSellerCategory}
          newSellerTier={newSellerTier}
          setNewSellerTier={setNewSellerTier}
          newSellerLocation={newSellerLocation}
          setNewSellerLocation={setNewSellerLocation}
          newSellerStallPhoto={newSellerStallPhoto}
          newSellerBankName={newSellerBankName}
          setNewSellerBankName={setNewSellerBankName}
          newSellerAccountNumber={newSellerAccountNumber}
          setNewSellerAccountNumber={setNewSellerAccountNumber}
          newSellerAccountName={newSellerAccountName}
          setNewSellerAccountName={setNewSellerAccountName}
          uploadingPhoto={uploadingPhoto}
          onUploadPhoto={handleUploadStallPhoto}
          onSubmit={handleCreateSeller}
          onClose={() => setShowAddSellerModal(false)}
        />
      )}

      {showInviteStaffModal && (
        <InviteStaffModal
          inviteStaffName={inviteStaffName}
          setInviteStaffName={setInviteStaffName}
          inviteStaffEmail={inviteStaffEmail}
          setInviteStaffEmail={setInviteStaffEmail}
          inviteStaffPassword={inviteStaffPassword}
          setInviteStaffPassword={setInviteStaffPassword}
          inviteStaffRole={inviteStaffRole}
          setInviteStaffRole={setInviteStaffRole}
          onSubmit={handleInviteStaff}
          onClose={() => setShowInviteStaffModal(false)}
        />
      )}

      {editingSeller && (
        <EditVendorModal
          seller={editingSeller}
          editSellerName={editSellerName}
          setEditSellerName={setEditSellerName}
          editSellerContact={editSellerContact}
          setEditSellerContact={setEditSellerContact}
          editSellerPhone={editSellerPhone}
          setEditSellerPhone={setEditSellerPhone}
          editSellerCategory={editSellerCategory}
          setEditSellerCategory={setEditSellerCategory}
          editSellerTier={editSellerTier}
          setEditSellerTier={setEditSellerTier}
          editSellerLocation={editSellerLocation}
          setEditSellerLocation={setEditSellerLocation}
          editSellerStallPhoto={editSellerStallPhoto}
          editSellerBankName={editSellerBankName}
          setEditSellerBankName={setEditSellerBankName}
          editSellerAccountNumber={editSellerAccountNumber}
          setEditSellerAccountNumber={setEditSellerAccountNumber}
          editSellerAccountName={editSellerAccountName}
          setEditSellerAccountName={setEditSellerAccountName}
          uploadingPhoto={uploadingPhoto}
          onUploadPhoto={handleUploadStallPhoto}
          onSubmit={handleUpdateSeller}
          onDelete={handleDeleteSeller}
          onClose={() => setEditingSeller(null)}
        />
      )}
    </div>
  );
}

export default App;
