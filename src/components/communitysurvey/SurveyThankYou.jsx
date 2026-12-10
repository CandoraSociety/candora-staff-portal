import React from 'react';
import { CheckCircle2 } from 'lucide-react';

// The branded confirmation. Deliberately no links back into the staff app.
export default function SurveyThankYou({ responseCode }) {
  return (
    <div className="mx-auto w-full max-w-xl px-4 py-14 text-center">
      <div className="rounded-3xl border bg-card p-8 shadow-sm sm:p-10">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-primary/20">
          <CheckCircle2 className="h-11 w-11 text-accent" strokeWidth={2} />
        </div>

        <h1 className="mt-6 font-display text-2xl font-bold leading-tight text-accent sm:text-3xl">
          Thank you. Your voice is part of our future.
        </h1>
        <p className="mt-3 text-base leading-relaxed text-muted-foreground">
          Your response has been received. It will help shape Candora's next strategic plan and the programs and
          services we offer our community.
        </p>

        {responseCode && (
          <p className="mt-6 rounded-xl bg-muted/60 px-4 py-3 text-sm text-muted-foreground">
            Your reference number is <span className="font-semibold text-foreground">{responseCode}</span>. Keep it if
            you would like to follow up with us.
          </p>
        )}

        <p className="mt-6 text-sm leading-relaxed text-muted-foreground">
          You can close this window now. If you left contact details and agreed to be contacted, someone from Candora
          may reach out about future community consultation opportunities.
        </p>

        <p className="mt-8 text-xs text-muted-foreground">
          Candora Society · 780.474.5011 · info@candorasociety.com
        </p>
      </div>
    </div>
  );
}