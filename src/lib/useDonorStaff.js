import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';

// Active staff options for donor assignment and task assignment. Falls back to
// an empty list when the signed-in user cannot read the employee directory.
export default function useDonorStaff() {
  return useQuery({
    queryKey: ['donor', 'staff-options'],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      try {
        const list = await base44.entities.Employee.list('-created_date', 500);
        return (list || [])
          .filter((e) => !e.is_deleted && e.status !== 'terminated')
          .map((e) => ({
            id: e.user_id || e.email || e.id,
            email: e.email || '',
            name: [e.first_name, e.last_name].filter(Boolean).join(' ') || e.email || 'Staff',
          }))
          .filter((o) => o.id && o.name);
      } catch (e) {
        return [];
      }
    },
  });
}