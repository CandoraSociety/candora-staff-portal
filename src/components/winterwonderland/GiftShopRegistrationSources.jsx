import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent } from '@/components/ui/card';
import { groupGiftShopFamilies } from '@/lib/giftShopFamilies';

// Where the registered families came from: a private pre-registration link, the
// general public link, or a staff member adding them at the desk.
export default function GiftShopRegistrationSources({ registrations = [] }) {
  const { data: invites = [] } = useQuery({
    queryKey: ['giftShopInvites'],
    queryFn: () => base44.entities.GiftShopInvite.list('-created_date', 500),
  });

  const linkedIds = new Set();
  invites.forEach(invite => (invite.registration_ids || []).forEach(id => linkedIds.add(id)));

  const counts = groupGiftShopFamilies(registrations).reduce((acc, family) => {
    const children = family.children || [];
    const viaInvite = children.some(child => linkedIds.has(child.id));
    const byStaff = children.some(child => child.created_by_id && !String(child.created_by_id).startsWith('service_'));
    const key = viaInvite ? 'invite' : byStaff ? 'staff' : 'general';
    acc[key] += 1;
    return acc;
  }, { invite: 0, general: 0, staff: 0 });

  const items = [
    { key: 'invite', label: 'Pre-registration link', value: counts.invite, tone: 'text-accent' },
    { key: 'general', label: 'General link', value: counts.general, tone: 'text-highlight' },
    { key: 'staff', label: 'Added by staff', value: counts.staff, tone: 'text-accent' },
  ];

  return (
    <Card className="border-primary/30 bg-card">
      <CardContent className="pt-5">
        <p className="text-xs font-medium text-muted-foreground">Where families came from</p>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {items.map(item => (
            <div key={item.key}>
              <p className="text-xs text-muted-foreground">{item.label}</p>
              <p className={`text-xl font-bold leading-tight ${item.tone}`}>{item.value}</p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}