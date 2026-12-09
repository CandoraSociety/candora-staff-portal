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

  const unread = useMemo(
    () => (texts || [])
      .filter(t => t.direction === 'in' && !t.read_at)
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
        onClick={() => setOpen(true)}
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

          <div className="max-h-[55vh] space-y-2 overflow-y-auto pr-1">
            {unread.map(message => (
              <button
                key={message.id}
                onClick={() => openThread(message)}
                className="w-full rounded-lg border border-green-600/40 bg-green-50 px-3 py-2 text-left transition-colors hover:bg-green-100"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-green-900">
                    {message.guardian_name || message.phone}
                  </span>
                  <span className="flex-shrink-0 text-[11px] text-green-800/80">
                    {message.sent_at ? moment(message.sent_at).fromNow() : ''}
                  </span>
                </div>
                <p className="mt-0.5 line-clamp-2 text-sm text-green-900">{message.body}</p>
              </button>
            ))}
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