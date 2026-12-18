import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import moment from 'moment';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ArrowUp, ArrowDown, ArrowUpDown, Pencil, Eye, UserX, UserCheck } from 'lucide-react';
import { GIVING_LEVELS, DONOR_TYPES, formatMoney, labelFor } from '@/lib/donorConstants';

const COLUMNS = [
  { key: 'name', label: 'Donor', align: 'left' },
  { key: 'type', label: 'Type', align: 'left' },
  { key: 'level', label: 'Level', align: 'left' },
  { key: 'count', label: 'Gifts', align: 'right' },
  { key: 'total', label: 'Lifetime (all time)', align: 'right' },
  { key: 'thisYear', label: 'This year', align: 'right' },
  { key: 'lastDate', label: 'Last gift', align: 'left' },
];

function SortHeader({ column, sort, onSort }) {
  const active = sort.key === column.key;
  const Icon = !active ? ArrowUpDown : sort.dir === 'asc' ? ArrowUp : ArrowDown;
  return (
    <TableHead className={column.align === 'right' ? 'text-right' : ''}>
      <button
        type="button"
        onClick={() => onSort(column.key)}
        className={`inline-flex items-center gap-1 hover:text-foreground ${active ? 'text-foreground' : ''} ${column.align === 'right' ? 'flex-row-reverse' : ''}`}
      >
        {column.label}
        <Icon className="w-3 h-3" />
      </button>
    </TableHead>
  );
}

export default function DonorsTable({ donors, sort, onSort, onEdit, onToggleContact }) {
  const navigate = useNavigate();
  return (
    <Table>
      <TableHeader>
        <TableRow>
          {COLUMNS.map((column) => (
            <SortHeader key={column.key} column={column} sort={sort} onSort={onSort} />
          ))}
          <TableHead className="w-24" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {donors.map((donor) => {
          const level = GIVING_LEVELS[donor.giving_level] || GIVING_LEVELS.prospect;
          const lifetime = Number(donor.recorded_total) || 0;
          const giftCount = Number(donor.recorded_gift_count) || 0;
          const thisYear = donor.recorded_year === String(new Date().getFullYear())
            ? Number(donor.recorded_this_year) || 0
            : 0;
          const lastDate = donor.recorded_last_date || '';
          const historical = Number(donor.historical_total) || 0;
          return (
            <TableRow
              key={donor.id}
              className={`cursor-pointer ${donor.needs_review ? 'bg-amber-50 hover:bg-amber-100' : ''}`}
              onClick={() => navigate(`/donors/${donor.id}`)}
            >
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
                <Badge className={level.className}>{level.label}</Badge>
              </TableCell>
              <TableCell className="text-right text-sm">{giftCount || '—'}</TableCell>
              <TableCell className="text-right font-medium">
                {formatMoney(lifetime)}
                {historical > 0 && (
                  <span
                    className="block text-[10px] font-normal text-muted-foreground"
                    title="Historical giving imported from an earlier donor list — shown separately, not added to recorded giving"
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