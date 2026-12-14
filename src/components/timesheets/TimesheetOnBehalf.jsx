import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import TimesheetForm from './TimesheetForm';
import TimesheetSubmissionsList from './TimesheetSubmissionsList';

const employeeName = (e) =>
  [e.first_name, e.last_name].filter(Boolean).join(' ') || e.email;

// File a timesheet for another employee. Only the Executive Director, Jim
// Cunningham and Carla Bosse see this tab.
export default function TimesheetOnBehalf({ onSubmitted }) {
  const [email, setEmail] = useState('');

  const { data: employees = [] } = useQuery({
    queryKey: ['employees'],
    queryFn: () => base44.entities.Employee.list('-created_date', 500),
  });

  const people = useMemo(() => {
    const seen = new Set();
    return employees
      .filter(e => !e.is_deleted && e.email && e.status !== 'terminated')
      .filter(e => {
        const key = e.email.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((a, b) => employeeName(a).localeCompare(employeeName(b)));
  }, [employees]);

  const selected = people.find(e => e.email === email);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border bg-muted/30 p-4 max-w-md">
        <Label className="text-xs text-muted-foreground">Employee whose timesheet you are filing</Label>
        <Select value={email} onValueChange={setEmail}>
          <SelectTrigger className="mt-1.5 bg-card">
            <SelectValue placeholder="Select an employee" />
          </SelectTrigger>
          <SelectContent>
            {people.map(e => (
              <SelectItem key={e.email} value={e.email}>{employeeName(e)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground mt-1.5">
          The timesheet is filed under their name and routed to their own supervisor for approval.
        </p>
      </div>

      {selected ? (
        <>
          <div className="rounded-xl border border-primary/30 bg-primary/5 px-4 py-2.5 text-sm">
            Filing for <span className="font-semibold">{employeeName(selected)}</span> ({selected.email})
          </div>
          <TimesheetForm
            key={selected.email}
            user={{ full_name: employeeName(selected), email: selected.email }}
            onSubmitted={onSubmitted}
          />
          <div>
            <h2 className="font-semibold mb-2">{employeeName(selected)}'s Submissions</h2>
            <TimesheetSubmissionsList
              email={selected.email}
              emptyText="No timesheets submitted for this employee yet."
            />
          </div>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">Select an employee to begin their timesheet.</p>
      )}
    </div>
  );
}