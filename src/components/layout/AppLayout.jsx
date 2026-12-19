import React, { useState, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import Sidebar from './Sidebar';
import TopBar from './TopBar';
import { useAccessControl } from '@/lib/useAccessControl';
import { cn } from '@/lib/utils';
import EAFloatingWidget from '@/components/ed/EAFloatingWidget';
import NDAGate from '@/components/onboarding/NDAGate';
import OnboardingWizard from '@/components/onboarding/OnboardingWizard';
import OnboardingBanner from '@/components/onboarding/OnboardingBanner';
import { useOnboarding } from '@/lib/useOnboarding';
import { NewMailProvider } from '@/lib/newMailAlerts';


export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const { data: user } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me(),
  });

  const { data: permissions = [] } = useQuery({
    queryKey: ['permissions'],
    queryFn: async () => {
      const res = await base44.functions.invoke('getMyPermissions', {});
      return res?.data?.permissions || [];
    },
  });

  const { data: employeeRecord } = useQuery({
    queryKey: ['currentEmployee', user?.email],
    queryFn: () => base44.entities.Employee.filter({ email: user?.email }).then(emps => emps[0] || null),
    enabled: !!user?.email,
  });

  const { data: orgSettingsList = [] } = useQuery({
    queryKey: ['orgSettings'],
    queryFn: () => base44.entities.OrgSettings.list(),
    staleTime: 1000 * 60 * 5,
  });
  const tierPortalAccess = orgSettingsList[0]?.tier_portal_access || {};

  // Auto-link employee record to user ID on first login
  useEffect(() => {
    if (!user?.id || !employeeRecord) return;
    if (!employeeRecord.user_id) {
      base44.functions.invoke('getMyPermissions', {}).catch(() => {});
    }
  }, [user?.id, employeeRecord]);

  const access = useAccessControl(user, permissions, employeeRecord?.org_tier, tierPortalAccess, orgSettingsList[0]?.owner_email);

  const {
    loading: onboardingLoading,
    ndaSigned,
    employee,
    onboardingTemplates,
    onboardingRecords,
    showWizard,
    setShowWizard,
    pendingCount,
    requiredPendingCount,
    handleNDASigned,
    handleWizardComplete,
    handleWizardDismiss,
  } = useOnboarding(user);

  // Block render until NDA check is done
  if (user && !onboardingLoading && ndaSigned === false) {
    return (
      <NDAGate
        user={user}
        employee={employee}
        onSigned={handleNDASigned}
      />
    );
  }

  return (
    <NewMailProvider userId={user?.id}>
    <div className="min-h-screen bg-background">
      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 bg-black/30 z-30 lg:hidden" onClick={() => setMobileOpen(false)} />
      )}

      {/* Sidebar - hidden on mobile unless open */}
      <div className={cn("hidden lg:block app-sidebar")}>
        <Sidebar collapsed={collapsed} setCollapsed={setCollapsed} isAdmin={access.isAdmin} canManageAccess={access.hasFeature('manage_access')} />
      </div>
      {mobileOpen && (
        <div className="lg:hidden fixed z-40 app-sidebar-mobile">
          <Sidebar collapsed={false} setCollapsed={() => setMobileOpen(false)} isAdmin={access.isAdmin} canManageAccess={access.hasFeature('manage_access')} />
        </div>
      )}

      {/* Main content */}
      <div className={cn(
        "app-main transition-all duration-300",
        collapsed ? "lg:ml-[68px]" : "lg:ml-[240px]"
      )}>
        <TopBar user={user} sidebarCollapsed={collapsed} onToggleMobile={() => setMobileOpen(!mobileOpen)} className="app-topbar" />
        {/* Onboarding banner — shown on all pages until complete */}
        {ndaSigned && pendingCount > 0 && (
          <OnboardingBanner
            pendingCount={pendingCount}
            requiredPendingCount={requiredPendingCount}
            onClick={() => setShowWizard(true)}
          />
        )}
        <main className="p-6 max-w-7xl mx-auto" data-tour="page-content">
          <Outlet context={{ user, access, permissions }} />
        </main>
      </div>
      <EAFloatingWidget />

      {/* Onboarding Wizard */}
      {showWizard && onboardingTemplates.length > 0 && (
        <OnboardingWizard
          user={user}
          employee={employee}
          templates={onboardingTemplates}
          records={onboardingRecords}
          onComplete={handleWizardComplete}
          onDismiss={handleWizardDismiss}
        />
      )}
    </div>
    </NewMailProvider>
  );
}