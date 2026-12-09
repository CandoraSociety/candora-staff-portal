import React from 'react';
import moment from 'moment';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Building2, Briefcase, Mail, Phone, Shield, CalendarDays, CheckCircle2, XCircle } from 'lucide-react';
import { ROLES } from '@/lib/constants';

// Everything the record holds about one user, opened from the Users list.
export default function UserDetailDialog({ user, department, permCount, roleClass, onOpenChange }) {
  const initials = (user?.full_name || 'U').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
  const roleLabel = ROLES.find(r => r.value === user?.role)?.label || user?.role || 'No role';

  const rows = [
    { icon: Mail, label: 'Email', value: user?.email || '—' },
    { icon: Phone, label: 'Phone', value: user?.phone || '—' },
    { icon: Briefcase, label: 'Job title', value: user?.job_title || '—' },
    { icon: Building2, label: 'Department', value: department?.name || '—' },
    {
      icon: CalendarDays,
      label: 'Joined',
      value: user?.created_date ? moment(user.created_date).format('MMMM D, YYYY') : '—',
    },
  ];

  return (
    <Dialog open={!!user} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>User details</DialogTitle>
        </DialogHeader>

        {user && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <Avatar className="w-14 h-14">
                {user.avatar_url && <AvatarImage src={user.avatar_url} alt={user.full_name || 'User'} />}
                <AvatarFallback className="bg-primary/10 text-primary text-sm font-semibold">{initials}</AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="font-display font-semibold text-foreground truncate">{user.full_name || 'Unnamed'}</p>
                <p className="text-xs text-muted-foreground truncate">{user.email}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Badge className={`text-[10px] border ${roleClass || ''}`}>{roleLabel}</Badge>
              {permCount > 0 && (
                <Badge variant="outline" className="text-[10px] gap-1">
                  <Shield className="w-3 h-3" />
                  {permCount} access override{permCount !== 1 ? 's' : ''}
                </Badge>
              )}
              <Badge variant="outline" className="text-[10px] gap-1">
                {user.is_active === false ? (
                  <>
                    <XCircle className="w-3 h-3" /> Inactive
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3 h-3" /> Active
                  </>
                )}
              </Badge>
            </div>

            <div className="divide-y divide-border rounded-lg border border-border">
              {rows.map(row => {
                const Icon = row.icon;
                return (
                  <div key={row.label} className="flex items-center gap-3 px-3 py-2">
                    <Icon className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                    <span className="text-xs text-muted-foreground w-24 flex-shrink-0">{row.label}</span>
                    <span className="text-sm text-foreground truncate">{row.value}</span>
                  </div>
                );
              })}
            </div>

            {user.board_only && (
              <p className="text-xs text-muted-foreground">
                Board portal only — this member never sees the staff portals.
              </p>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}