import { Button } from '@/components/ui/button';
import GoogleIcon from '@/components/GoogleIcon';

const providers = [
  { id: 'apple', label: 'Apple' },
  { id: 'google', label: 'Google' },
  { id: 'microsoft', label: 'Microsoft' },
];

export default function BoardProviderSignIn({ disabled, onSignIn }) {
  return (
    <div className="mb-6 space-y-3">
      <p className="text-sm text-muted-foreground">Use an existing account instead of waiting for a signup email.</p>
      {providers.map(({ id, label }) => (
        <Button key={id} type="button" variant="outline" className="w-full h-12" disabled={disabled} onClick={() => onSignIn(id)}>
          {id === 'google' && <GoogleIcon className="h-5 w-5" />}
          Continue with {label}
        </Button>
      ))}
      <p className="text-xs text-muted-foreground">Choose the email on your board invitation. With Apple, choose Share My Email, not Hide My Email.</p>
      <div className="flex items-center gap-3 pt-2 text-xs text-muted-foreground"><span className="flex-1 border-t border-border" />or use email and password<span className="flex-1 border-t border-border" /></div>
    </div>
  );
}