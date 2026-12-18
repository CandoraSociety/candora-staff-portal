import React from 'react';
import { Link } from 'react-router-dom';
import moment from 'moment';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import DonorClassificationBadges from '@/components/donors/DonorClassificationBadges';
import { formatMoney } from '@/lib/donorConstants';
import { donorThisYear } from '@/lib/orgDate';
import { Trash2 } from 'lucide-react';

export default function DonorGroupMembersTable({ donors, selectedIds, onToggleSelect, onSelectAll, manual, onRemove }) {
  const allSelected = donors.length > 0 && donors.every((d) => selectedIds?.has(d.id));
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-8"><Checkbox checked={allSelected} onCheckedChange={(checked) => onSelectAll?.(!!checked)} aria-label="Select all group members" /></TableHead>
          <TableHead>Donor</TableHead>
          <TableHead>Classification</TableHead>
          <TableHead className="text-right">Gifts</TableHead>
          <TableHead className="text-right">Lifetime</TableHead>
          <TableHead className="text-right">This year</TableHead>
          <TableHead>Last gift</TableHead>
          {manual && <TableHead className="w-10" />}
        </TableRow>
      </TableHeader>
      <TableBody>
        {donors.map((donor) => (
          <TableRow key={donor.id}>
            <TableCell>
              <Checkbox checked={selectedIds?.has(donor.id) || false} onCheckedChange={() => onToggleSelect?.(donor.id)} aria-label="Select donor" />
            </TableCell>
            <TableCell>
              <Link to={`/donors/${donor.id}`} className="font-medium hover:underline">
                {[donor.first_name, donor.last_name].filter(Boolean).join(' ') || donor.organization}
              </Link>
              <div className="text-xs text-muted-foreground">{donor.organization || donor.email || donor.phone || '—'}</div>
            </TableCell>
            <TableCell><DonorClassificationBadges donor={donor} limit={2} /></TableCell>
            <TableCell className="text-right text-sm">{Number(donor.recorded_gift_count) || 0}</TableCell>
            <TableCell className="text-right text-sm font-medium">{formatMoney(donor.recorded_total)}</TableCell>
            <TableCell className="text-right text-sm text-muted-foreground">{donorThisYear(donor) ? formatMoney(donorThisYear(donor)) : '—'}</TableCell>
            <TableCell className="text-sm text-muted-foreground">{donor.recorded_last_date ? moment(donor.recorded_last_date).format('MMM D, YYYY') : '—'}</TableCell>
            {manual && (
              <TableCell>
                <Button variant="ghost" size="icon" className="text-destructive" title="Remove from group" onClick={() => onRemove?.(donor)}><Trash2 className="w-3.5 h-3.5" /></Button>
              </TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}