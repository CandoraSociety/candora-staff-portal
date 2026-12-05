import React from 'react';
import { Building2 } from 'lucide-react';
import ExternalAccountsTab from '@/components/finance/externalaccounts/ExternalAccountsTab';

export default function FinanceExternalAccounts() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <Building2 className="h-6 w-6 text-primary" /> External Accounts
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          The outside services Candora pays for — their terms, and every payment made to them.
        </p>
      </div>

      <ExternalAccountsTab />
    </div>
  );
}