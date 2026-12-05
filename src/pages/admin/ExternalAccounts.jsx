import React from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Boxes, MessageSquare } from 'lucide-react';
import CommsAccountsPanel from '@/components/externalaccounts/CommsAccountsPanel';

// Every account Candora holds with an outside service, grouped by what it does.
// Comms is the first category; other kinds of account are added here as they
// come into use.
export default function ExternalAccounts() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="h-12 w-12 rounded-xl bg-accent flex items-center justify-center">
          <Boxes className="h-6 w-6 text-accent-foreground" />
        </div>
        <div>
          <h1 className="text-3xl font-display font-bold">External Accounts</h1>
          <p className="text-muted-foreground mt-1">
            The outside services Candora holds accounts with, and where each one stands.
          </p>
        </div>
      </div>

      <Tabs defaultValue="comms">
        <TabsList className="flex h-auto flex-wrap justify-start">
          <TabsTrigger value="comms" className="gap-2">
            <MessageSquare className="h-4 w-4" /> Comms
          </TabsTrigger>
        </TabsList>

        <TabsContent value="comms" className="mt-4">
          <CommsAccountsPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}