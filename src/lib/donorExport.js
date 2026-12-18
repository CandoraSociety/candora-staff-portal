import moment from 'moment';
import { downloadStyledXlsx, XLSX_STYLE } from '@/lib/xlsxWriter';
import { GIVING_LEVELS, DONOR_TYPES, labelFor } from '@/lib/donorConstants';
import { donorClassificationSummary } from '@/lib/donorClassification';

const dateText = (value) => (value ? moment(value).format('YYYY-MM-DD') : '');

// Every piece of donor information that can be included in the downloaded list.
// Giving figures come from the donor's recorded summary fields; historical
// imported giving is exported in its own columns and never combined with them.
export const DONOR_EXPORT_FIELDS = [
  { key: 'name', label: 'Donor name', value: (d) => [d.first_name, d.last_name].filter(Boolean).join(' ') },
  { key: 'organization', label: 'Organization', value: (d) => d.organization || '' },
  { key: 'type', label: 'Donor type', value: (d) => labelFor(DONOR_TYPES, d.donor_type) },
  { key: 'level', label: 'Giving level', value: (d) => (GIVING_LEVELS[d.giving_level] || GIVING_LEVELS.prospect).label },
  { key: 'classification', label: 'Donor classification', value: (d) => donorClassificationSummary(d) },
  // Contact details of a do-not-contact donor are never included in an export.
  { key: 'email', label: 'Email', value: (d) => (d.do_not_contact ? '' : (d.email || '')) },
  { key: 'phone', label: 'Phone', value: (d) => (d.do_not_contact ? '' : (d.phone || '')) },
  { key: 'address', label: 'Address', value: (d) => d.address || '' },
  { key: 'city', label: 'City', value: (d) => d.city || '' },
  { key: 'province', label: 'Province', value: (d) => d.province || '' },
  { key: 'postal_code', label: 'Postal code', value: (d) => d.postal_code || '' },
  { key: 'gifts', label: 'Gifts recorded', numeric: true, value: (d) => Number(d.recorded_gift_count) || 0 },
  { key: 'total', label: 'Lifetime giving (all time)', numeric: true, value: (d) => Number(d.recorded_total) || 0 },
  { key: 'needs_review', label: 'Needs review', value: (d) => (d.needs_review ? 'Yes' : 'No') },
  { key: 'thisYear', label: 'Giving this year', numeric: true, value: (d) => Number(d.recorded_this_year) || 0 },
  { key: 'first', label: 'First gift', value: (d) => dateText(d.recorded_first_date) },
  { key: 'last', label: 'Last gift', value: (d) => dateText(d.recorded_last_date) },
  { key: 'historical_total', label: 'Historical imported giving', numeric: true, value: (d) => Number(d.historical_total) || 0 },
  { key: 'historical_dates', label: 'Historical gift dates', value: (d) => [dateText(d.historical_first_date), dateText(d.historical_last_date)].filter(Boolean).join(' to ') },
  { key: 'historical_status', label: 'Historical reconciliation', value: (d) => (d.historical_status || 'none') },
  { key: 'preferred_communication', label: 'Preferred communication', value: (d) => d.preferred_communication || '' },
  { key: 'receipt_preference', label: 'Receipt preference', value: (d) => d.receipt_preference || '' },
  { key: 'do_not_contact', label: 'Do not contact', value: (d) => (d.do_not_contact ? 'Yes' : 'No') },
  { key: 'is_anonymous', label: 'Anonymous', value: (d) => (d.is_anonymous ? 'Yes' : 'No') },
  { key: 'is_business', label: 'Business donor', value: (d) => (d.is_business ? 'Yes' : 'No') },
  { key: 'opt_out_public_recognition', label: 'Opted out of public recognition', value: (d) => (d.opt_out_public_recognition ? 'Yes' : 'No') },
  { key: 'tags', label: 'Tags', value: (d) => (d.tags || []).join(', ') },
  { key: 'assigned_to_name', label: 'Assigned to', value: (d) => d.assigned_to_name || '' },
  { key: 'notes', label: 'Notes', value: (d) => d.notes || '' },
];

export const DEFAULT_DONOR_EXPORT_FIELDS = [
  'name', 'organization', 'type', 'level', 'classification', 'email', 'phone',
  'gifts', 'total', 'thisYear', 'last',
];

export async function downloadDonorsXlsx({ donors, fieldKeys }) {
  const fields = DONOR_EXPORT_FIELDS.filter((f) => fieldKeys.includes(f.key));
  const rows = [
    {
      height: 20,
      cells: fields.map((f) => ({ value: f.label, style: XLSX_STYLE.COLUMN_HEADER })),
    },
    ...donors.map((d) => ({
      height: 18,
      cells: fields.map((f) => {
        const value = f.value(d);
        return { value, style: XLSX_STYLE.CELL };
      }),
    })),
  ];
  const columns = fields.map((f) => Math.min(42, Math.max(12, f.label.length + 4)));

  await downloadStyledXlsx({
    fileName: `donor-list-${moment().format('YYYY-MM-DD')}.xlsx`,
    sheetName: 'Donors',
    columns,
    rows,
  });
}