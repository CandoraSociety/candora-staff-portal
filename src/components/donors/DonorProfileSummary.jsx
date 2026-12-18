import React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import moment from 'moment';
import { base44 } from '@/api/base44Client';
import useDonorStaff from '@/lib/useDonorStaff';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import DonorClassificationBadges from '@/components/donors/DonorClassificationBadges';
import { recurringEvidenceLabel } from '@/lib/donorClassification';
import { donorThisYear } from '@/lib/orgDate';
import { formatMoney } from '@/lib/donorConstants';

export default function DonorProfileSummary({ donor, openTasks = [], openTaskCount }) {
  const qc = useQueryClient();
  const { data: staff = [] } = useDonorStaff();

  const assign = useMutation({
    mutationFn: async (value) => {
      const picked = staff.find((s) => s.id === value);
      return base44.entities.Donor.update(donor.id, {
        assigned_to: value === 'unassigned' ? '' : value,
        assigned_to_name: picked?.name || '',
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['donor', donor.id] });
      qc.invalidateQueries({ queryKey: ['donors'] });
    },
  });

  const address = [donor.address, donor.city, donor.province, donor.postal_code].filter(Boolean).join(', ');

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Classification</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <DonorClassificationBadges donor={donor} limit={10} />
            <p className="text-xs text-muted-foreground">
              Calculated automatically from recorded gifts, historical giving and relationship flags. Recurring status requires a verified arrangement, a recorded recurring gift, or a reliable regular giving pattern.
            </p>
            {recurringEvidenceLabel(donor) && (
              <div className="rounded-md bg-muted/60 px-3 py-2 text-xs">
                <span className="text-muted-foreground">Recurring evidence: </span>{recurringEvidenceLabel(donor)}
              </div>
            )}
            <div className="grid grid-cols-2 gap-3 pt-2 border-t text-sm">
              <div><span className="text-muted-foreground">Lifetime recorded: </span><strong>{formatMoney(donor.recorded_total)}</strong></div>
              <div><span className="text-muted-foreground">This year: </span><strong>{formatMoney(donorThisYear(donor))}</strong></div>
              <div><span className="text-muted-foreground">Recorded gifts: </span><strong>{Number(donor.recorded_gift_count) || 0}</strong></div>
              <div><span className="text-muted-foreground">Last gift: </span><strong>{donor.recorded_last_date ? moment(donor.recorded_last_date).format('MMM D, YYYY') : '—'}</strong></div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Contact & communication</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div><span className="text-muted-foreground">Email: </span>{donor.email || '—'}</div>
            <div><span className="text-muted-foreground">Phone: </span>{donor.phone || '—'}</div>
            <div><span className="text-muted-foreground">Address: </span>{address || '—'}</div>
            <div><span className="text-muted-foreground">Preferred communication: </span>{(donor.preferred_communication || '—').replace(/_/g, ' ')}</div>
            <div><span className="text-muted-foreground">Receipts: </span>{donor.receipt_preference || 'email'}</div>
            <div className="flex flex-wrap gap-2 pt-2">
              {donor.do_not_contact && <Badge className="bg-rose-100 text-rose-700">Do not contact</Badge>}
              {donor.opt_out_public_recognition && <Badge className="bg-muted text-muted-foreground">No public recognition</Badge>}
              {donor.is_anonymous && <Badge className="bg-muted text-muted-foreground">Anonymous</Badge>}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Relationship responsibility</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div>
              <div className="text-muted-foreground mb-1.5">Assigned staff</div>
              {staff.length > 0 ? (
                <Select value={donor.assigned_to || 'unassigned'} onValueChange={(v) => assign.mutate(v)} disabled={assign.isPending}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unassigned">Unassigned</SelectItem>
                    {donor.assigned_to && !staff.some((s) => s.id === donor.assigned_to) && (
                      <SelectItem value={donor.assigned_to}>{donor.assigned_to_name || donor.assigned_to}</SelectItem>
                    )}
                    {staff.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              ) : (
                <div>{donor.assigned_to_name || 'Unassigned'}</div>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge className={(openTaskCount ?? openTasks.length) > 0 ? 'bg-amber-100 text-amber-800' : 'bg-muted text-muted-foreground'}>
                {openTaskCount ?? openTasks.length} open task{(openTaskCount ?? openTasks.length) === 1 ? '' : 's'}
              </Badge>
              {donor.needs_review && <Badge className="bg-amber-100 text-amber-800">Needs review</Badge>}
              {donor.historical_status === 'unreconciled' && <Badge className="bg-amber-100 text-amber-800">History needs reconciliation</Badge>}
              {donor.historical_status === 'reconciled' && <Badge className="bg-emerald-100 text-emerald-700">History reconciled</Badge>}
            </div>
            {Array.isArray(donor.tags) && donor.tags.length > 0 && (
              <div className="pt-2 border-t">
                <div className="text-muted-foreground mb-1">Tags</div>
                <div className="flex flex-wrap gap-1">
                  {donor.tags.map((tag) => (
                    <Badge key={tag} className="bg-secondary text-secondary-foreground">{tag}</Badge>
                  ))}
                </div>
              </div>
            )}
            {donor.notes && (
              <div className="pt-2 border-t">
                <div className="text-muted-foreground mb-1">Legacy donor note</div>
                <p className="whitespace-pre-line">{donor.notes}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Outstanding tasks</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {openTasks.length === 0 ? (
              <p className="text-sm text-muted-foreground">No outstanding follow-ups.</p>
            ) : openTasks.slice(0, 5).map((task) => (
              <div key={task.id} className="flex items-start justify-between gap-3 rounded-lg border px-3 py-2">
                <div className="min-w-0">
                  <div className="text-sm font-medium">{task.title}</div>
                  <div className="text-xs text-muted-foreground">
                    {task.due_date ? `Due ${moment(task.due_date).format('MMM D, YYYY')}` : 'No due date'}
                    {task.assigned_to_name ? ` · ${task.assigned_to_name}` : ''}
                  </div>
                </div>
                <Badge className={task.priority === 'high' ? 'bg-rose-100 text-rose-700' : task.priority === 'low' ? 'bg-muted text-muted-foreground' : 'bg-blue-100 text-blue-700'}>
                  {task.priority || 'medium'}
                </Badge>
              </div>
            ))}
            {openTasks.length > 5 && <p className="text-xs text-muted-foreground">+{openTasks.length - 5} more in the Tasks tab.</p>}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}