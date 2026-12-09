import React, { useMemo, useState } from 'react';
import moment from 'moment';
import { Bell, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useGiftShopTexts } from '@/lib/useGiftShopTexts';
import GiftShopTextThreadDialog from '@/components/winterwonderland/GiftShopTextThreadDialog';

// Every family reply the desk has not opened yet, reachable from the top of the
// Kids Gift Shop page whichever tab is open.
export default function GiftShopTextAlertsBell() {
  const { texts, refresh } = useGiftShopTexts();
  const [open, setOpen] = useState(false);
  const [threadFamily, setThreadFamily] = useState(null);
  const [tab, setTab] = useState('unread');

  const unread = useMemo(
    () => (texts || [])
      .filter(t => t.direction === 'in' && !t.read_at)
      .sort((a, b) => (b.sent_at || '').localeCompare(a.sent_at || '')),
    [texts],
  );

  // Replies already opened — kept so a family's message is never lost once read.
  const read = useMemo(
    () => (texts || [])
      .filter(t => t.direction === 'in' && t.read_at)
      .sort((a, b) => (b.sent_at || '').localeCompare(a.sent_at || '')),
    [texts],
  );

  const openThread = (message) => {
    setThreadFamily({
      guardian_name: message.guardian_name || message.phone,
      guardian_phone: message.phone,
    });
    setOpen(false);
  };

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className={`relative gap-2 ${unread.length ? 'border-red-600/40 bg-red-50 text-red-700 hover:bg-red-100' : ''}`}
        onClick={() => { setTab(unread.length ? 'unread' : 'read'); setOpen(true); }}
        title={unread.length ? `${unread.length} new family text${unread.length !== 1 ? 's' : ''}` : 'Family texts'}
      >
        <Bell className="h-4 w-4" />
        Texts
        {unread.length > 0 && (
          <span className="ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-[11px] font-bold text-white">
            {unread.length}
          </span>
        )}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <MessageSquare className="h-4 w-4" /> Family texts
            </DialogTitle>
            <DialogDescription>
              {unread.length
                ? `${unread.length} new repl${unread.length === 1 ? 'y' : 'ies'} from families. Open one to read it and reply.`
                : 'No new replies. Every family text has been opened.'}
            </DialogDescription>
          </DialogHeader>

          <div className="flex items-center gap-1 rounded-md bg-muted p-1">
            <button
              onClick={() => setTab('unread')}
              className={`flex-1 rounded px-2 py-1 text-xs font-semibold transition-colors ${
                tab === 'unread' ? 'bg-background shadow-sm' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Unread {unread.length > 0 && `(${unread.length})`}
            </button>
            <button
              onClick={() => setTab('read')}
              className={`flex-1 rounded px-2 py-1 text-xs font-semibold transition-colors ${
                tab === 'read' ? 'bg-background shadow-sm' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Read {read.length > 0 && `(${read.length})`}
            </button>
          </div>

          <div className="max-h-[55vh] space-y-2 overflow-y-auto pr-1">
            {(tab === 'unread' ? unread : read).map(message => (
              <button
                key={message.id}
                onClick={() => openThread(message)}
                className={`w-full rounded-lg border px-3 py-2 text-left transition-colors ${
                  tab === 'unread'
                    ? 'border-green-600/40 bg-green-50 hover:bg-green-100'
                    : 'border-border bg-muted/40 hover:bg-muted'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`truncate text-sm font-semibold ${tab === 'unread' ? 'text-green-900' : 'text-foreground'}`}>
                    {message.guardian_name || message.phone}
                  </span>
                  <span className={`flex-shrink-0 text-[11px] ${tab === 'unread' ? 'text-green-800/80' : 'text-muted-foreground'}`}>
                    {message.sent_at ? moment(message.sent_at).fromNow() : ''}
                  </span>
                </div>
                <p className={`mt-0.5 line-clamp-2 text-sm ${tab === 'unread' ? 'text-green-900' : 'text-muted-foreground'}`}>
                  {message.body}
                </p>
              </button>
            ))}
            {(tab === 'unread' ? unread : read).length === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">
                {tab === 'unread' ? 'No new replies.' : 'No replies have been opened yet.'}
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <GiftShopTextThreadDialog
        open={!!threadFamily}
        onOpenChange={(next) => { if (!next) setThreadFamily(null); }}
        family={threadFamily}
        texts={texts}
        onRead={refresh}
        floating
      />
    </>
  );
}