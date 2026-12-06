import React, { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Trash2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { useToast } from '@/components/ui/use-toast';
import moment from 'moment';

// Families waiting for a place once every shopping time is full, in the order
// they registered — the order they are contacted in when a place opens up.
export default function GiftShopWaitlistCard() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState(null);
  const { toast } = useToast();

  useEffect(() => {
    let live = true;
    base44.entities.GiftShopWaitlist.filter({ status: 'waiting' }, { sort: 'created_date', limit: 200 })
      .then(page => { if (live) setRows(page.items || []); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, []);

  const remove = async (row) => {
    setDeletingId(row.id);
    try {
      await base44.entities.GiftShopWaitlist.delete(row.id);
      setRows(current => current.filter(item => item.id !== row.id));
      toast({ title: 'Removed from waitlist', description: `${row.guardian_name} is no longer waiting.` });
    } catch (error) {
      toast({ title: 'Could not remove', description: error.message, variant: 'destructive' });
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) return null;

  return (
    <Card>
      <CardContent className="pt-5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold">Waitlist</p>
          <span className="text-xs font-medium text-muted-foreground">{rows.length} waiting</span>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          {rows.length
            ? 'Contact these families in this order when a place opens up.'
            : 'Nobody is waiting. Families join this list on their own once every shopping time is full.'}
        </p>
        <div className={`mt-3 divide-y ${rows.length ? '' : 'hidden'}`}>
          {rows.map((row, index) => (
            <div key={row.id} className="flex items-start gap-3 py-2">
              <span className="w-5 text-xs font-bold text-accent">{index + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-sm font-medium">
                  {row.guardian_name}
                  {row.notes === 'Preview test waitlist entry' && (
                    <span className="rounded bg-primary/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent">
                      Test
                    </span>
                  )}
                </p>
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
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7 text-muted-foreground hover:text-destructive"
                disabled={deletingId === row.id}
                onClick={() => remove(row)}
                title="Remove from waitlist"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}