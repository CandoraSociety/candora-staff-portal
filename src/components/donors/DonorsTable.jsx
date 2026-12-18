import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import moment from 'moment';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ArrowUp, ArrowDown, ArrowUpDown, Pencil, Eye, UserX, UserCheck } from 'lucide-react';
import { DONOR_TYPES, formatMoney, labelFor } from '@/lib/donorConstants';
import { donorThisYear } from '@/lib/orgDate';
import DonorClassificationBadges from '@/components/donors/DonorClassificationBadges';

const COLUMNS = [
  { key: 'name', label: 'Donor', align: 'left' },
  { key: 'type', label: 'Type', align: 'left' },
  { key: 'classification', label: 'Classification', align: 'left', sortable: false },
  { key: 'count', label: 'Gifts', align: 'right' },
  { key: 'total', label: 'Lifetime', align: 'right' },
  { key: 'thisYear', label: 'This year', align: 'right' },
  { key: 'lastDate', label: 'Last gift', align: 'left' },
  { key: 'followUp', label: 'Follow-up', align: 'left', sortable: false },
];

function SortHeader({ column, sort, onSort }) {
  const active = sort.key === column.key;
  const Icon = !active ? ArrowUpDown : sort.dir === 'asc' ? ArrowUp : ArrowDown;
  return (
    <TableHead className={column.align === 'right' ? 'text-right' : ''}>
      {column.sortable === false ? (
        <span>{column.label}</span>
      ) : (
        <button
          type="button"
          onClick={() => onSort(column.key)}
          className={`inline-flex items-center gap-1 hover:text-foreground ${active ? 'text-foreground' : ''} ${column.align === 'right' ? 'flex-row-reverse' : ''}`}
        >
          {column.label}
          <Icon className="w-3 h-3" />
        </button>
      )}
    </TableHead>
  );
}

export default function DonorsTable({
  donors, sort, onSort, onEdit, onToggleContact, openTaskCounts = {}, selectedIds, onToggleSelect, onSelectAll,
}) {
  const navigate = useNavigate();
  const allSelected = donors.length > 0 && donors.every((d) => selectedIds?.has(d.id));
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-8">
            <Checkbox checked={allSelected} onCheckedChange={(checked) => onSelectAll?.(!!checked)} aria-label="Select all donors on this page" />
          </TableHead>
          {COLUMNS.map((column) => (
            <SortHeader key={column.key} column={column} sort={sort} onSort={onSort} />
          ))}
          <TableHead className="w-24" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {donors.map((donor) => {
          const lifetime = Number(donor.recorded_total) || 0;
          const giftCount = Number(donor.recorded_gift_count) || 0;
          const thisYear = donorThisYear(donor);
          const lastDate = donor.recorded_last_date || '';
          const historical = Number(donor.imported_total ?? donor.historical_total) || 0;
          const openTasks = openTaskCounts[donor.id] || 0;
          return (
            <TableRow
              key={donor.id}
              className={`cursor-pointer ${donor.needs_review ? 'bg-amber-50 hover:bg-amber-100' : ''}`}
              onClick={() => navigate(`/donors/${donor.id}`)}
            >
              <TableCell onClick={(e) => e.stopPropagation()}>
                <Checkbox
                  checked={selectedIds?.has(donor.id) || false}
                  onCheckedChange={() => onToggleSelect?.(donor.id)}
                  aria-label={`Select ${[donor.first_name, donor.last_name].filter(Boolean).join(' ') || donor.organization}`}
                />
              </TableCell>
              <TableCell className={donor.needs_review ? 'border-l-4 border-l-amber-400' : ''}>
                <Link
                  to={`/donors/${donor.id}`}
                  onClick={(e) => e.stopPropagation()}
                  className="font-medium hover:underline"
                >
                  {[donor.first_name, donor.last_name].filter(Boolean).join(' ') || donor.organization}
                </Link>
                {donor.needs_review && (
                  <span
                    className="ml-1.5 inline-block rounded bg-amber-200 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-900"
                    title={donor.review_note || 'New donor — review whether to include in future campaigns'}
                  >
                    Review
                  </span>
                )}
                <div className="text-xs text-muted-foreground">
                  {donor.organization && donor.first_name ? `${donor.organization} · ` : ''}{donor.email || donor.phone || '—'}
                  {!donor.email && (
                    <span className="ml-1.5 inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700">
                      No email
                    </span>
                  )}
                </div>
                {donor.do_not_contact && (
                  <span className="text-[10px] uppercase tracking-wide text-rose-600">Do not contact</span>
                )}
              </TableCell>
              <TableCell className="text-sm">{labelFor(DONOR_TYPES, donor.donor_type)}</TableCell>
              <TableCell>
                <DonorClassificationBadges donor={donor} limit={2} />
              </TableCell>
              <TableCell className="text-right text-sm">{giftCount || '—'}</TableCell>
              <TableCell className="text-right font-medium">
                {formatMoney(lifetime)}
                {historical > 0 && (
                  <span
                    className="block text-[10px] font-normal text-muted-foreground"
                    title="Imported historical giving — original imported total, shown separately and not added to recorded giving"
                  >
                    + {formatMoney(historical)} historical
                  </span>
                )}
              </TableCell>
              <TableCell className="text-right text-sm text-muted-foreground">{thisYear ? formatMoney(thisYear) : '—'}</TableCell>
              <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                {lastDate ? moment(lastDate).format('MMM D, YYYY') : '—'}
              </TableCell>
              <TableCell>
                {openTasks > 0 ? (
                  <Badge className="bg-amber-100 text-amber-800">{openTasks} open</Badge>
                ) : (
                  <span className="text-xs text-muted-foreground">—</span>
                )}
              </TableCell>
              <TableCell>
                <div className="flex justify-end gap-1">
                  <button
                    type="button"
                    className="p-1 rounded hover:bg-muted"
                    title="Open donor profile"
                    onClick={(e) => { e.stopPropagation(); navigate(`/donors/${donor.id}`); }}
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    className={`p-1 rounded hover:bg-muted ${donor.do_not_contact ? 'text-rose-600' : ''}`}
                    title={donor.do_not_contact ? 'Allow contact' : 'Mark do not contact'}
                    onClick={(e) => { e.stopPropagation(); onToggleContact(donor); }}
                  >
                    {donor.do_not_contact ? <UserCheck className="w-3.5 h-3.5" /> : <UserX className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    className="p-1 rounded hover:bg-muted"
                    title="Edit donor"
                    onClick={(e) => { e.stopPropagation(); onEdit(donor); }}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </div>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}