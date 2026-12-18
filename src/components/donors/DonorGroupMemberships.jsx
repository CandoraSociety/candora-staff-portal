import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Badge } from '@/components/ui/badge';

const TYPE_CLASS = {
  system: 'bg-slate-100 text-slate-700',
  dynamic: 'bg-blue-100 text-blue-700',
  manual: 'bg-purple-100 text-purple-700',
};

export default function DonorGroupMemberships({ donorId }) {
  const { data: groups = [], isLoading } = useQuery({
    queryKey: ['donor-groups', 'memberships', donorId],
    enabled: !!donorId,
    queryFn: async () => {
      const res = await base44.functions.invoke('donorGroups', { action: 'memberships', donor_id: donorId });
      return res.data?.groups || [];
    },
  });

  if (isLoading) return <div className="text-xs text-muted-foreground">Loading group memberships…</div>;
  if (!groups.length) return <p className="text-sm text-muted-foreground">Not currently in any donor group.</p>;

  return (
    <div className="flex flex-wrap gap-2">
      {groups.map((group) => (
        <Link key={group.id} to={`/donors/groups/${encodeURIComponent(group.id)}`}>
          <Badge className={TYPE_CLASS[group.type] || TYPE_CLASS.system}>{group.name}</Badge>
        </Link>
      ))}
    </div>
  );
}