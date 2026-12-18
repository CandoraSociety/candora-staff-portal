import moment from 'moment';
import { downloadStyledXlsx, XLSX_STYLE } from '@/lib/xlsxWriter';
import { GIVING_LEVELS, DONOR_TYPES, labelFor } from '@/lib/donorConstants';
import { donorClassificationSummary } from '@/lib/donorClassification';

const dateText = (value) => (value ? moment(value).format('YYYY-MM-DD') : '');
const dateTimeText = (value) => (value ? moment(value).format('YYYY-MM-DD HH:mm') : '');
const listText = (value) => (Array.isArray(value) ? value.filter(Boolean).join(', ') : (value || ''));

// Every piece of donor information that can be included in the downloaded list.
// Giving figures come from the donor's recorded summary fields; historical
// imported giving is exported in its own columns and never combined with them.
// Confidential relationship notes and full communication content are never
// ordinary export fields.
export const DONOR_EXPORT_FIELDS = [
  { key: 'name', label: 'Donor name', value: (d) => [d.first_name, d.last_name].filter(Boolean).join(' ') },
  { key: 'organization', label: 'Organization', value: (d) => d.organization || '' },
  { key: 'type', label: 'Donor type', value: (d) => labelFor(DONOR_TYPES, d.donor_type) },
  { key: 'level', label: 'Giving level', value: (d) => (GIVING_LEVELS[d.giving_level] || GIVING_LEVELS.prospect).label },
  { key: 'classification', label: 'Donor classification', value: (d) => donorClassificationSummary(d) },
  { key: 'lifecycle', label: 'Lifecycle status', value: (d) => d.lifecycle_status || '' },
  { key: 'characteristics', label: 'Giving characteristics', value: (d) => listText(d.giving_characteristics) },
  { key: 'giving_trend', label: 'Giving trend', value: (d) => d.giving_trend || '' },
  { key: 'cadence', label: 'Expected cadence', value: (d) => d.expected_cadence || '' },
  { key: 'retention_signals', label: 'Retention signals', value: (d) => listText(d.retention_signals) },
  // Contact details of a do-not-contact donor are never included in an export.
  { key: 'email', label: 'Email', value: (d) => (d.do_not_contact ? '' : (d.email || '')) },
  { key: 'phone', label: 'Phone', value: (d) => (d.do_not_contact ? '' : (d.phone || '')) },
  { key: 'address', label: 'Address', value: (d) => d.address || '' },
  { key: 'city', label: 'City', value: (d) => d.city || '' },
  { key: 'province', label: 'Province', value: (d) => d.province || '' },
  { key: 'postal_code', label: 'Postal code', value: (d) => d.postal_code || '' },
  { key: 'gifts', label: 'Gifts recorded', numeric: true, value: (d) => Number(d.recorded_gift_count) || 0 },
  { key: 'total', label: 'Lifetime giving (all time)', numeric: true, value: (d) => Number(d.recorded_total) || 0 },
  { key: 'thisYear', label: 'Giving this year', numeric: true, value: (d) => Number(d.recorded_this_year) || 0 },
  { key: 'first', label: 'First gift', value: (d) => dateText(d.recorded_first_date) },
  { key: 'last', label: 'Last gift', value: (d) => dateText(d.recorded_last_date) },
  { key: 'needs_review', label: 'Needs review', value: (d) => (d.needs_review ? 'Yes' : 'No') },
  { key: 'group_names', label: 'Group membership', value: (d) => listText(d.group_names) },
  { key: 'interests', label: 'Recorded interests', value: (d) => listText(d.interests) },
  { key: 'assigned_to_name', label: 'Assigned to', value: (d) => d.assigned_to_name || '' },
  { key: 'open_task_count', label: 'Outstanding follow-ups', numeric: true, value: (d) => Number(d.open_task_count) || 0 },
  { key: 'next_task_due', label: 'Next follow-up due', value: (d) => dateText(d.next_task_due) },
  { key: 'consent_email', label: 'Email relationship consent', value: (d) => d.consent_email || d.consent_relationship || '' },
  { key: 'consent_sms', label: 'SMS relationship consent', value: (d) => d.consent_sms || d.consent_sms_relationship || '' },
  { key: 'consent_fundraising', label: 'Email fundraising consent', value: (d) => d.consent_fundraising || '' },
  { key: 'consent_sms_fundraising', label: 'SMS fundraising consent', value: (d) => d.consent_sms_fundraising || '' },
  { key: 'last_communication_at', label: 'Last recorded communication', value: (d) => dateTimeText(d.last_communication_at) },
  { key: 'last_communication_channel', label: 'Last communication channel', value: (d) => d.last_communication_channel || '' },
  { key: 'last_communication_subject', label: 'Last communication subject', value: (d) => d.last_communication_subject || '' },
  { key: 'last_communication_status', label: 'Last communication status', value: (d) => d.last_communication_status || '' },
  { key: 'last_communication_type', label: 'Last communication type', value: (d) => d.last_communication_type || '' },
  { key: 'historical_total', label: 'Historical imported giving', numeric: true, value: (d) => Number(d.imported_total ?? d.historical_total) || 0 },
  { key: 'confirmed_historical_total', label: 'Confirmed separate historical giving', numeric: true, value: (d) => Number(d.confirmed_historical_total) || 0 },
  { key: 'historical_estimated_total', label: 'Unverified historical estimate', numeric: true, value: (d) => Number(d.historical_estimated_total) || 0 },
  { key: 'historical_dates', label: 'Historical gift dates', value: (d) => [dateText(d.imported_first_date || d.historical_first_date), dateText(d.imported_last_date || d.historical_last_date)].filter(Boolean).join(' to ') },
  { key: 'historical_status', label: 'Historical reconciliation', value: (d) => d.historical_status || 'none' },
  { key: 'historical_overlap', label: 'Historical overlap decision', value: (d) => d.historical_overlap || 'unknown' },
  { key: 'preferred_communication', label: 'Preferred communication', value: (d) => d.preferred_communication || '' },
  { key: 'receipt_preference', label: 'Receipt preference', value: (d) => d.receipt_preference || '' },
  { key: 'do_not_contact', label: 'Do not contact', value: (d) => (d.do_not_contact ? 'Yes' : 'No') },
  { key: 'archived', label: 'Archived', value: (d) => (d.archived ? 'Yes' : 'No') },
  { key: 'archived_at', label: 'Archived date', value: (d) => dateTimeText(d.archived_at) },
  { key: 'archive_reason', label: 'Archive reason', value: (d) => d.archive_reason || '' },
  { key: 'is_anonymous', label: 'Anonymous', value: (d) => (d.is_anonymous ? 'Yes' : 'No') },
  { key: 'is_business', label: 'Business donor', value: (d) => (d.is_business ? 'Yes' : 'No') },
  { key: 'opt_out_public_recognition', label: 'Opted out of public recognition', value: (d) => (d.opt_out_public_recognition ? 'Yes' : 'No') },
  { key: 'tags', label: 'Tags', value: (d) => listText(d.tags) },
  { key: 'notes', label: 'Legacy donor note (optional)', value: (d) => d.notes || '' },
];

export const DEFAULT_DONOR_EXPORT_FIELDS = [
  'name', 'organization', 'type', 'lifecycle', 'characteristics', 'email', 'phone',
  'gifts', 'total', 'thisYear', 'last', 'assigned_to_name', 'consent_email',
  'consent_sms', 'last_communication_at',
];

export const DONOR_EXPORT_PRESETS = [
  {
    key: 'relationship_overview',
    label: 'Relationship overview',
    fields: ['name', 'organization', 'type', 'lifecycle', 'characteristics', 'email', 'phone', 'gifts', 'total', 'last', 'assigned_to_name', 'group_names', 'open_task_count', 'next_task_due'],
  },
  {
    key: 'communications_consent',
    label: 'Communications & consent',
    fields: ['name', 'organization', 'email', 'phone', 'do_not_contact', 'preferred_communication', 'consent_email', 'consent_sms', 'consent_fundraising', 'consent_sms_fundraising', 'last_communication_at', 'last_communication_channel', 'last_communication_subject', 'last_communication_status', 'last_communication_type'],
  },
  {
    key: 'giving_reconciliation',
    label: 'Giving & reconciliation',
    fields: ['name', 'organization', 'type', 'lifecycle', 'characteristics', 'gifts', 'total', 'thisYear', 'first', 'last', 'historical_total', 'confirmed_historical_total', 'historical_estimated_total', 'historical_dates', 'historical_status', 'historical_overlap'],
  },
  {
    key: 'groups_interests',
    label: 'Groups, interests & follow-ups',
    fields: ['name', 'organization', 'group_names', 'interests', 'assigned_to_name', 'open_task_count', 'next_task_due', 'tags'],
  },
];

function buildRows(items, fieldKeys) {
  const fields = DONOR_EXPORT_FIELDS.filter((f) => fieldKeys.includes(f.key));
  return {
    fields,
    rows: [
      {
        height: 20,
        cells: fields.map((f) => ({ value: f.label, style: XLSX_STYLE.COLUMN_HEADER })),
      },
      ...(items || []).map((d) => ({
        height: 18,
        cells: fields.map((f) => {
          const value = f.value(d);
          return { value, style: XLSX_STYLE.CELL };
        }),
      })),
    ],
  };
}

export async function downloadDonorRowsXlsx({ items, fieldKeys }) {
  const { fields, rows } = buildRows(items, fieldKeys);
  if (!fields.length) return;
  const columns = fields.map((f) => Math.min(42, Math.max(12, f.label.length + 4)));
  await downloadStyledXlsx({
    fileName: `donor-list-${moment().format('YYYY-MM-DD')}.xlsx`,
    sheetName: 'Donors',
    columns,
    rows,
  });
}

export async function downloadDonorsXlsx({ donors, fieldKeys }) {
  return downloadDonorRowsXlsx({ items: donors, fieldKeys });
}