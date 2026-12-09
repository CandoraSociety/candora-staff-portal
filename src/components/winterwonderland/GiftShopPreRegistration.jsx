import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ChevronDown, Download, Mail, MessageSquare, Plus, ShieldCheck, Upload } from 'lucide-react';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu';
import GiftShopInviteDialog from '@/components/winterwonderland/GiftShopInviteDialog';
import GiftShopInviteSendDialog from '@/components/winterwonderland/GiftShopInviteSendDialog';
import GiftShopEmailInvitesDialog from '@/components/winterwonderland/GiftShopEmailInvitesDialog';
import GiftShopMessageDialog from '@/components/winterwonderland/GiftShopMessageDialog';
import GiftShopInviteRow from '@/components/winterwonderland/GiftShopInviteRow';
import GiftShopSearchInput from '@/components/winterwonderland/GiftShopSearchInput';
import { inviteLink, inviteDisplayStatus, inviteWasSent, familyMessageKey, INVITE_STATUS_META } from '@/lib/giftShopInvites';
import { filterInvites } from '@/lib/giftShopSearch';
import { downloadInvites } from '@/lib/giftShopExport';

// Pre-registration tab — private, single-use links for the families invited
// before the general public. A forwarded link cannot be used, because the
// family has to confirm the email or phone it was sent to.
export default function GiftShopPreRegistration() {
  const qc = useQueryClient();
  const [singleOpen, setSingleOpen] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);
  const [emailMode, setEmailMode] = useState(null);
  const [messageOpen, setMessageOpen] = useState(false);
  const [query, setQuery] = useState('');

  const { data: invites = [], isLoading } = useQuery({
    queryKey: ['giftShopInvites'],
    queryFn: () => base44.entities.GiftShopInvite.list('-created_date', 500),
  });

  // Deleting an invitation is an admin action — the trash button only appears
  // for staff who can actually carry it out.
  const { data: currentUser } = useQuery({
    queryKey: ['me'],
    queryFn: () => base44.auth.me(),
  });
  const canDelete = currentUser?.role === 'admin';

  const { data: messages = [] } = useQuery({
    queryKey: ['giftShopMessages'],
    queryFn: () => base44.entities.GiftShopMessage.list('-sent_at', 500),
  });

  // Each family's message history, oldest first, for the card's Messages button.
  const messagesByFamily = messages.reduce((acc, message) => {
    if (!message.family_key) return acc;
    (acc[message.family_key] = acc[message.family_key] || []).push(message);
    return acc;
  }, {});
  Object.values(messagesByFamily).forEach(list => list.sort((a, b) => new Date(a.sent_at || 0) - new Date(b.sent_at || 0)));

  // The invited families as the message dialog knows them — one row per
  // invitation listed on this tab, with its link status, so a message can go to
  // everyone, one status, or chosen families.
  const messageFamilies = invites
    .map(invite => {
      const status = inviteDisplayStatus(invite);
      return {
        id: invite.id,
        family_key: familyMessageKey(invite),
        guardian_name: invite.guardian_name || '',
        guardian_email: invite.guardian_email || '',
        guardian_phone: invite.guardian_phone || '',
        group: status,
        label: INVITE_STATUS_META[status]?.label || status,
        excluded_from_all: status === 'revoked',
      };
    })
    .filter(family => family.family_key);

  const openInvites = invites.filter(i => inviteDisplayStatus(i) === 'invited');
  // Send invitations only carries the families who have not had it yet, so
  // pressing it after adding more families never repeats a send.
  const unsentInvites = openInvites.filter(i => !inviteWasSent(i));
  // Families whose invitation has already gone out and who have not registered —
  // the ones a registration reminder can reach.
  const reminderInvites = openInvites.filter(i => inviteWasSent(i));
  const reachable = (list) => list.filter(i => i.guardian_email || i.guardian_phone);
  const unsentReachable = reachable(unsentInvites);
  const reminderReachable = reachable(reminderInvites);
  const visible = filterInvites(invites, query);
  const registered = visible
    .filter(i => i.status === 'registered')
    .sort((a, b) => new Date(b.used_at || b.created_date || 0) - new Date(a.used_at || a.created_date || 0));
  const byName = (a, b) => (a.guardian_name || '').localeCompare(b.guardian_name || '');
  const notSent = visible
    .filter(i => inviteDisplayStatus(i) === 'invited' && !inviteWasSent(i))
    .sort(byName);
  const awaiting = visible
    .filter(i => inviteDisplayStatus(i) === 'invited' && inviteWasSent(i))
    .sort(byName);
  const expired = visible
    .filter(i => inviteDisplayStatus(i) === 'expired')
    .sort(byName);
  const cancelled = visible
    .filter(i => inviteDisplayStatus(i) === 'revoked')
    .sort((a, b) => new Date(b.updated_date || b.created_date || 0) - new Date(a.updated_date || a.created_date || 0));
  // Downloads cover the whole list, not just what the search box is showing.
  const registeredInvites = invites.filter(i => inviteDisplayStatus(i) === 'registered');
  const unregisteredInvites = invites.filter(i => inviteDisplayStatus(i) !== 'registered');

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['giftShopInvites'] });
    qc.invalidateQueries({ queryKey: ['giftShopMessages'] });
  };

  const downloadLinks = () => {
    const header = 'Guardian,Email,Phone,Link';
    const lines = openInvites.map(i => [
      i.guardian_name || '',
      i.guardian_email || '',
      i.guardian_phone || '',
      inviteLink(i.token),
    ].map(value => `"${String(value).replace(/"/g, '""')}"`).join(','));
    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'kids-gift-shop-pre-registration-links.csv';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <Card className="border-accent/25 bg-gradient-to-br from-accent/10 via-card to-card">
        <CardContent className="pt-5 space-y-2">
          <div className="flex items-start gap-2">
            <span className="h-6 w-6 rounded-md bg-gradient-to-br from-accent to-highlight flex items-center justify-center flex-shrink-0 shadow-sm">
              <ShieldCheck className="h-3.5 w-3.5 text-white" />
            </span>
            <div>
              <p className="text-sm font-semibold">Private pre-registration links</p>
              <p className="text-sm text-muted-foreground">
                Each invited family gets their own link. It works once, closes on the date you set, and only completes for
                someone who confirms the email or phone it was sent to — so a link passed on to a friend will not register them.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button size="sm" onClick={() => setSingleOpen(true)}><Plus className="h-4 w-4" /> Invite a family</Button>
            <Button size="sm" variant="outline" onClick={() => setSendOpen(true)}><Upload className="h-4 w-4" /> Upload a family list</Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!unsentReachable.length && !reminderReachable.length}
                >
                  <Mail className="h-4 w-4" /> Send invitations
                  {unsentReachable.length > 0 && ` (${unsentReachable.length})`}
                  <ChevronDown className="h-3.5 w-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                <DropdownMenuItem disabled={!unsentReachable.length} onClick={() => setEmailMode('invite')}>
                  <Mail /> Send new invitations
                  {unsentReachable.length > 0 && ` (${unsentReachable.length})`}
                </DropdownMenuItem>
                <DropdownMenuItem disabled={!reminderReachable.length} onClick={() => setEmailMode('reminder')}>
                  <MessageSquare /> Send registration reminder
                  {reminderReachable.length > 0 && ` (${reminderReachable.length})`}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setMessageOpen(true)}
              disabled={!invites.some(i => i.guardian_email || i.guardian_phone)}
            >
              <MessageSquare className="h-4 w-4" /> Send message
            </Button>
            <Button size="sm" variant="outline" onClick={downloadLinks} disabled={!openInvites.length}>
              <Download className="h-4 w-4" /> Download links
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="outline" disabled={!invites.length}>
                  <Download className="h-4 w-4" /> Download list
                  <ChevronDown className="h-3.5 w-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                <DropdownMenuItem disabled={!unregisteredInvites.length} onClick={() => downloadInvites(unregisteredInvites)}>
                  <Download /> Unregistered only ({unregisteredInvites.length})
                </DropdownMenuItem>
                <DropdownMenuItem disabled={!registeredInvites.length} onClick={() => downloadInvites(registeredInvites)}>
                  <Download /> Registered only ({registeredInvites.length})
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => downloadInvites(invites)}>
                  <Download /> All links ({invites.length})
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <p className="text-xs text-muted-foreground">
            Invite a family and Upload a family list create links only — use Send invitations to send them by email and
            text once you have reviewed the list. New invitations only reach families who have not been sent theirs yet;
            Send registration reminder sends the same link again to families whose invitation has gone out and who have
            not registered. Every link opens the standalone pre-registration form, which has no access to any other part
            of Candora 360.
          </p>
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2">
        <Card className="border-primary/40 bg-gradient-to-br from-primary/10 via-card to-card">
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-accent">Links still open</p>
            <p className="text-2xl font-bold text-accent">{openInvites.length}</p>
          </CardContent>
        </Card>
        <Card className="border-highlight/30 bg-gradient-to-br from-highlight/10 via-card to-card">
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-highlight">Families registered</p>
            <p className="text-2xl font-bold text-highlight">{registered.length}</p>
          </CardContent>
        </Card>
      </div>

      {isLoading ? (
        <Card><CardContent className="pt-6"><p className="text-sm text-muted-foreground">Loading invitations…</p></CardContent></Card>
      ) : invites.length === 0 ? (
        <Card>
          <CardContent className="pt-6 text-center space-y-3">
            <p className="text-sm text-muted-foreground">No pre-registration invitations yet.</p>
            <Button size="sm" onClick={() => setSingleOpen(true)}><Plus className="h-4 w-4" /> Invite a family</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-5">
          <GiftShopSearchInput value={query} onChange={setQuery} placeholder="Search a guardian or child name, email or phone number" />

          {query.trim() && visible.length === 0 ? (
            <p className="text-sm text-muted-foreground">No invitation matches “{query.trim()}”.</p>
          ) : (
            <>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Not sent yet</h3>
                  <span className="text-xs text-muted-foreground">{notSent.length}</span>
                </div>
                {notSent.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Every family on the list has been sent its invitation.</p>
                ) : notSent.map(invite => (
                  <GiftShopInviteRow key={invite.id} invite={invite} messages={messagesByFamily[familyMessageKey(invite)] || []} onChanged={refresh} canDelete={canDelete} />
                ))}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Invitation sent — waiting to register</h3>
                  <span className="text-xs text-muted-foreground">{awaiting.length}</span>
                </div>
                {awaiting.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No invitation has been sent yet.</p>
                ) : awaiting.map(invite => (
                  <GiftShopInviteRow key={invite.id} invite={invite} messages={messagesByFamily[familyMessageKey(invite)] || []} onChanged={refresh} canDelete={canDelete} />
                ))}
              </div>

              {expired.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold">Expired</h3>
                    <span className="text-xs text-muted-foreground">{expired.length}</span>
                  </div>
                  {expired.map(invite => (
                    <GiftShopInviteRow key={invite.id} invite={invite} messages={messagesByFamily[familyMessageKey(invite)] || []} onChanged={refresh} canDelete={canDelete} />
                  ))}
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Registered</h3>
                  <span className="text-xs text-muted-foreground">{registered.length}</span>
                </div>
                {registered.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No family has registered through a link yet.</p>
                ) : registered.map(invite => (
                  <GiftShopInviteRow key={invite.id} invite={invite} messages={messagesByFamily[familyMessageKey(invite)] || []} onChanged={refresh} canDelete={canDelete} />
                ))}
              </div>

              {cancelled.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold">Cancelled</h3>
                    <span className="text-xs text-muted-foreground">{cancelled.length}</span>
                  </div>
                  {cancelled.map(invite => (
                    <GiftShopInviteRow key={invite.id} invite={invite} messages={messagesByFamily[familyMessageKey(invite)] || []} onChanged={refresh} canDelete={canDelete} />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      <GiftShopInviteDialog open={singleOpen} onOpenChange={setSingleOpen} onSaved={refresh} />
      <GiftShopInviteSendDialog open={sendOpen} onOpenChange={setSendOpen} onSaved={refresh} />
      <GiftShopEmailInvitesDialog
        open={!!emailMode}
        onOpenChange={(next) => { if (!next) setEmailMode(null); }}
        invites={emailMode === 'reminder' ? reminderInvites : unsentInvites}
        mode={emailMode || 'invite'}
        onSent={refresh}
      />
      <GiftShopMessageDialog open={messageOpen} onOpenChange={setMessageOpen} families={messageFamilies} onSent={refresh} />
    </div>
  );
}