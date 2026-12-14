import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useCurrentUser } from '@/lib/useAuth';

// Staff who may file a timesheet on another employee's behalf, besides the
// Executive Director (recognized by their org tier).
const ON_BEHALF_EMAILS = [
  'jim.cunningham@candorasociety.com',
  'carla.bosse@candorasociety.com',
];
const ON_BEHALF_NAMES = ['jim cunningham', 'carla bosse'];

export function useCanFileTimesheetsForOthers() {
  const { user, loading } = useCurrentUser();
  const { data: mine = [] } = useQuery({
    queryKey: ['my-employee-record', user?.email],
    queryFn: () => base44.entities.Employee.filter({ email: user.email }),
    enabled: !!user?.email,
  });
  const me = (mine || []).find(e => !e.is_deleted);

  const email = (user?.email || '').toLowerCase();
  const name = [me?.first_name, me?.last_name].filter(Boolean).join(' ').trim().toLowerCase();
  const allowed =
    me?.org_tier === 'executive_director' ||
    ON_BEHALF_EMAILS.includes(email) ||
    ON_BEHALF_NAMES.includes(name);

  return { canFileForOthers: allowed, loading };
}