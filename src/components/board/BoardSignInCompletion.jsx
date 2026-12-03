import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import AuthLayout from '@/components/AuthLayout';
import { Button } from '@/components/ui/button';
import { clearBoardPortalTab } from '@/lib/boardPortal';

export default function BoardSignInCompletion({ onComplete }) {
  const started = useRef(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const complete = async () => {
    setBusy(true);
    setError('');
    try {
      await onComplete();
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'We could not open the board portal.');
      setBusy(false);
    }
  };
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    complete();
  }, [onComplete]);
  return (
    <AuthLayout title="Board portal" subtitle={busy ? 'Finishing your secure sign-in' : 'Board sign-in could not finish'}>
      {busy ? <div role="status" className="flex justify-center py-6"><Loader2 className="h-7 w-7 animate-spin text-muted-foreground" /><span className="sr-only">Checking board access</span></div> : <div className="space-y-4">
        <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>
        <p className="text-sm text-muted-foreground">Use the account with the same email as your board invitation. With Apple, choose Share My Email.</p>
        <Button className="w-full" onClick={complete}>Try again</Button>
        <Button variant="outline" className="w-full" onClick={() => { clearBoardPortalTab(); base44.auth.logout('/board-login'); }}>Sign out and choose another account</Button>
      </div>}
    </AuthLayout>
  );
}