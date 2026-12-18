import React from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ArrowRight, Copy, Pencil, Trash2 } from 'lucide-react';
import { formatMoney } from '@/lib/donorConstants';

const TYPE_BADGE = {
  system: 'bg-slate-100 text-slate-700',
  dynamic: 'bg-blue-100 text-blue-700',
  manual: 'bg-purple-100 text-purple-700',
};

export default function DonorGroupCard({ group, onEdit, onDuplicate, onDelete }) {
  const groupId = group.id || `system:${group.key}`;
  return (
    <Card className="h-full">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link to={`/donors/groups/${encodeURIComponent(groupId)}`} className="font-semibold hover:underline">{group.name}</Link>
            <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{group.description || 'No description'}</p>
          </div>
          <Badge className={TYPE_BADGE[group.type] || TYPE_BADGE.system}>{group.type === 'system' ? 'System' : group.type === 'dynamic' ? 'Dynamic' : 'Manual'}</Badge>
        </div>

        <div className="grid grid-cols-3 gap-2 text-sm">
          <div><div className="text-[11px] uppercase tracking-wide text-muted-foreground">Donors</div><div className="font-semibold">{group.count || 0}</div></div>
          <div><div className="text-[11px] uppercase tracking-wide text-muted-foreground">Lifetime</div><div className="font-semibold">{formatMoney(group.total_recorded || 0)}</div></div>
          <div><div className="text-[11px] uppercase tracking-wide text-muted-foreground">Average</div><div className="font-semibold">{formatMoney(group.average_recorded || 0)}</div></div>
        </div>

        {group.criteria_summary && (
          <p className="text-xs text-muted-foreground line-clamp-2"><span className="font-medium text-foreground">Criteria:</span> {group.criteria_summary}</p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <Link to={`/donors/groups/${encodeURIComponent(groupId)}`} className="text-sm text-primary hover:underline inline-flex items-center gap-1">
            Open group <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          {!group.is_system && (
            <div className="flex items-center gap-1">
              {onEdit && <Button variant="ghost" size="icon" title="Edit group" onClick={() => onEdit(group)}><Pencil className="w-3.5 h-3.5" /></Button>}
              {onDuplicate && <Button variant="ghost" size="icon" title="Duplicate group" onClick={() => onDuplicate(group)}><Copy className="w-3.5 h-3.5" /></Button>}
              {onDelete && <Button variant="ghost" size="icon" className="text-destructive" title="Delete group" onClick={() => onDelete(group)}><Trash2 className="w-3.5 h-3.5" /></Button>}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}