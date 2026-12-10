import React from 'react';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Lock } from 'lucide-react';

// The closing step: optional contact details and an opt-in that starts unchecked.
export default function SurveyContactStep({ contact, onChange, error }) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-accent">Before you go</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          These details are optional. Leave them blank if you would rather stay anonymous — your answers still count.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-email" className="text-sm font-medium text-foreground">
            Email address <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <Input
            id="contact-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={contact.email}
            onChange={(event) => onChange({ ...contact, email: event.target.value })}
            placeholder="you@example.com"
            maxLength={160}
            className="mt-1.5 h-12 text-base"
          />
        </div>
        <div>
          <label htmlFor="contact-phone" className="text-sm font-medium text-foreground">
            Phone number <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <Input
            id="contact-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={contact.phone}
            onChange={(event) => onChange({ ...contact, phone: event.target.value })}
            placeholder="780-555-0123"
            maxLength={40}
            className="mt-1.5 h-12 text-base"
          />
        </div>
      </div>

      <div className="flex items-start gap-3 rounded-xl border-2 border-border bg-muted/40 p-4">
        <Checkbox
          id="contact-consent"
          checked={contact.consent}
          onCheckedChange={(checked) => onChange({ ...contact, consent: checked === true })}
          className="mt-0.5 h-6 w-6"
        />
        <label htmlFor="contact-consent" className="text-sm leading-relaxed text-foreground">
          Would you like to subscribe to our mailing list and newsletter?
          <span className="mt-1 block text-xs text-muted-foreground">
            We will use the email address above. You can unsubscribe from any message we send.
          </span>
        </label>
      </div>

      <div className="flex items-start gap-3 rounded-xl bg-accent/5 p-4">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
        <p className="text-xs leading-relaxed text-muted-foreground">
          Your contact details are stored separately from your answers and are never included in reports, anonymized
          exports or automated analysis. Participation is voluntary, responses are confidential, and taking part will
          not affect your access to Candora programs, services or events.
        </p>
      </div>

      {error && (
        <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}