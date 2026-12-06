import React, { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { base44 } from '@/api/base44Client';
import moment from 'moment';

// Families waiting for a place once every shopping time is full, in the order
// they registered — the order they are contacted in when a place opens up.
export default function GiftShopWaitlistCard() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let live = true;
    base44.entities.GiftShopWaitlist.filter({ status: 'waiting' }, { sort: 'created_date', limit: 200 })
      .then(page => { if (live) setRows(page.items || []); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, []);

  if (loading || !rows.length) return null;

  return (
    <Card>
      <CardContent className="pt-5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold">Waitlist</p>
          <span className="text-xs font-medium text-muted-foreground">{rows.length} waiting</span>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Contact these families in this order when a place opens up.
        </p>
        <div className="mt-3 divide-y">
          {rows.map((row, index) => (
            <div key={row.id} className="flex items-start gap-3 py-2">
              <span className="w-5 text-xs font-bold text-accent">{index + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{row.guardian_name}</p>
                <p className="text-xs text-muted-foreground">
                  {(row.children || []).map(child => child.child_name).filter(Boolean).join(', ') || 'No children listed'}
                </p>
                <p className="text-xs text-muted-foreground">
                  {[row.guardian_phone, row.guardian_email].filter(Boolean).join(' · ')}
                </p>
              </div>
              <span className="whitespace-nowrap text-[11px] text-muted-foreground">
                {row.created_date ? moment(row.created_date).format('MMM D, h:mm a') : ''}
              </span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}