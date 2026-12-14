import React from 'react';
import { CANDORA_BRAND, brandFooterLines } from '@/lib/candoraBrand';

const fmtDate = (d) => d
  ? new Date(d + 'T00:00:00').toLocaleDateString('en-CA', { year: 'numeric', month: 'short', day: 'numeric' })
  : '—';

const STATUS_LABEL = { pending: 'Pending Supervisor Approval', approved: 'Approved by Supervisor', rejected: 'Rejected by Supervisor' };

function Field({ label, value }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-wide text-gray-500">{label}</p>
      <p className="text-xs font-medium text-black">{value || '—'}</p>
    </div>
  );
}

// A clean, paper-style copy of one submitted timesheet — shown in a dialog and
// printed (or saved as PDF) through the browser.
export default function TimesheetCopyDocument({ timesheet }) {
  const t = timesheet;
  const regular = (t.regular_entries || []).filter(r =>
    r.total_hours || r.vacation_hours || r.sick_hours || r.personal_hours || r.paid_leave_hours || r.banked_hours || r.start_time || r.end_time);
  const splitLeave = regular.some(r => r.vacation_hours != null || r.sick_hours != null || r.personal_hours != null);
  const additional = (t.additional_entries || []).filter(r =>
    r.paid_hours || r.start_time || r.end_time || r.date);
  const hasSplitTotals = t.total_vacation_hours != null || t.total_sick_hours != null || t.total_personal_hours != null;

  return (
    <div className="timesheet-copy bg-white text-black p-8 space-y-5">
      {/* Letterhead */}
      <div className="flex items-start justify-between gap-6 border-b-2 border-[#fccf03] pb-4">
        <img src={CANDORA_BRAND.longLogoUrl} alt="Candora" className="h-12 object-contain" />
        <div className="text-right">
          <h1 className="font-display font-extrabold text-xl tracking-wide text-[#0a0f29]">TIMESHEET</h1>
          <p className="text-[11px] text-gray-500">{STATUS_LABEL[t.status] || t.status}</p>
        </div>
      </div>

      {/* Employee / period */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <Field label="Employee" value={t.employee_name} />
        <Field label="Email" value={t.employee_email} />
        <Field label="Supervisor" value={t.supervisor_name || t.supervisor_email} />
        <Field label="Pay period" value={`${fmtDate(t.pay_period_start)} – ${fmtDate(t.pay_period_end)}`} />
        <Field label="Submitted" value={fmtDate(t.submitted_date)} />
        <Field label="Total hours paid" value={t.total_paid_hours || 0} />
      </div>

      {/* Regular hours */}
      {regular.length > 0 && (
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wide text-[#0a0f29] mb-1">Regular Scheduled Hours</p>
          <table className="w-full border-collapse text-[11px]">
            <thead>
              <tr className="bg-gray-100 text-left">
                <th className="border border-gray-300 px-2 py-1 font-semibold">Day</th>
                <th className="border border-gray-300 px-2 py-1 font-semibold">Date</th>
                <th className="border border-gray-300 px-2 py-1 font-semibold">Start</th>
                <th className="border border-gray-300 px-2 py-1 font-semibold">Break</th>
                <th className="border border-gray-300 px-2 py-1 font-semibold">End</th>
                <th className="border border-gray-300 px-2 py-1 font-semibold text-right">Paid Hrs</th>
                {splitLeave ? (<>
                  <th className="border border-gray-300 px-2 py-1 font-semibold text-right">Vacation</th>
                  <th className="border border-gray-300 px-2 py-1 font-semibold text-right">Sick</th>
                  <th className="border border-gray-300 px-2 py-1 font-semibold text-right">Personal</th>
                </>) : (
                  <th className="border border-gray-300 px-2 py-1 font-semibold text-right">Paid Leave</th>
                )}
                <th className="border border-gray-300 px-2 py-1 font-semibold text-right">Banked</th>
              </tr>
            </thead>
            <tbody>
              {regular.map((r, i) => (
                <tr key={i}>
                  <td className="border border-gray-300 px-2 py-1 font-medium">{r.day || '—'}</td>
                  <td className="border border-gray-300 px-2 py-1">{fmtDate(r.date)}</td>
                  <td className="border border-gray-300 px-2 py-1">{r.start_time || '—'}</td>
                  <td className="border border-gray-300 px-2 py-1">{r.break_hours || '—'}</td>
                  <td className="border border-gray-300 px-2 py-1">{r.end_time || '—'}</td>
                  <td className="border border-gray-300 px-2 py-1 text-right font-medium">{r.total_hours || 0}</td>
                  {splitLeave ? (<>
                    <td className="border border-gray-300 px-2 py-1 text-right">{r.vacation_hours || '—'}</td>
                    <td className="border border-gray-300 px-2 py-1 text-right">{r.sick_hours || '—'}</td>
                    <td className="border border-gray-300 px-2 py-1 text-right">{r.personal_hours || '—'}</td>
                  </>) : (
                    <td className="border border-gray-300 px-2 py-1 text-right">{r.paid_leave_hours || '—'}</td>
                  )}
                  <td className="border border-gray-300 px-2 py-1 text-right">{r.banked_hours || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Additional hours */}
      {additional.length > 0 && (
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wide text-[#0a0f29] mb-1">Additional Hours</p>
          <table className="w-full border-collapse text-[11px]">
            <thead>
              <tr className="bg-gray-100 text-left">
                <th className="border border-gray-300 px-2 py-1 font-semibold">Date</th>
                <th className="border border-gray-300 px-2 py-1 font-semibold">Start</th>
                <th className="border border-gray-300 px-2 py-1 font-semibold">Break</th>
                <th className="border border-gray-300 px-2 py-1 font-semibold">End</th>
                <th className="border border-gray-300 px-2 py-1 font-semibold text-right">Paid Hrs</th>
              </tr>
            </thead>
            <tbody>
              {additional.map((r, i) => (
                <tr key={i}>
                  <td className="border border-gray-300 px-2 py-1">{fmtDate(r.date)}</td>
                  <td className="border border-gray-300 px-2 py-1">{r.start_time || '—'}</td>
                  <td className="border border-gray-300 px-2 py-1">{r.break_hours || '—'}</td>
                  <td className="border border-gray-300 px-2 py-1">{r.end_time || '—'}</td>
                  <td className="border border-gray-300 px-2 py-1 text-right font-medium">{r.paid_hours || 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Totals */}
      <div className="border border-gray-300 rounded-md p-3 text-[11px] space-y-1">
        <div className="flex flex-wrap gap-x-6 gap-y-1">
          <span>Regular: <span className="font-bold">{t.total_regular_hours || 0}</span></span>
          {hasSplitTotals ? (<>
            <span>Vacation: <span className="font-bold">{t.total_vacation_hours || 0}</span></span>
            <span>Sick: <span className="font-bold">{t.total_sick_hours || 0}</span></span>
            <span>Personal: <span className="font-bold">{t.total_personal_hours || 0}</span></span>
          </>) : (
            <span>Paid Leave: <span className="font-bold">{t.total_paid_leave_hours || 0}</span></span>
          )}
          <span>Banked: <span className="font-bold">{t.total_banked_hours || 0}</span></span>
          <span>Additional: <span className="font-bold">{t.total_additional_hours || 0}</span></span>
        </div>
        <p className="text-sm font-bold text-[#0a0f29] border-t border-gray-300 pt-1">
          TOTAL HOURS PAID: {t.total_paid_hours || 0}
        </p>
      </div>

      {t.employee_notes && (
        <div>
          <p className="text-[10px] uppercase tracking-wide text-gray-500">Employee notes</p>
          <p className="text-xs whitespace-pre-wrap">{t.employee_notes}</p>
        </div>
      )}

      {/* Approval */}
      <div className="border-t border-gray-300 pt-3">
        {t.status === 'pending' ? (
          <p className="text-[11px] text-gray-600">Awaiting review by {t.supervisor_name || t.supervisor_email}.</p>
        ) : (
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[10px] uppercase tracking-wide text-gray-500">Supervisor approval</p>
              <p className="text-xs font-medium">
                {t.approved_by_name || t.supervisor_name} — {fmtDate(t.approved_date)}
              </p>
              {t.status === 'rejected' && t.rejection_reason && (
                <p className="text-[11px] text-red-700 mt-1">Reason: {t.rejection_reason}</p>
              )}
            </div>
            {t.status === 'approved' && t.supervisor_signature_url && (
              <img src={t.supervisor_signature_url} alt="Supervisor e-signature" className="h-16 object-contain" />
            )}
          </div>
        )}
      </div>

      <div className="border-t border-gray-200 pt-2 text-[9px] text-gray-500 leading-relaxed">
        {brandFooterLines().join('  ·  ')}
      </div>
    </div>
  );
}