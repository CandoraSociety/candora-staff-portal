import React, { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Building2, FileSignature, FolderOpen, Pencil, PiggyBank } from 'lucide-react';
import { cn } from '@/lib/utils';
import { agreementMeta, budgetMeta, contractNumber, openPrivateFile } from '@/lib/funderDocs';
import FunderProfileDialog from './FunderProfileDialog';

const PAST_STYLE = 'border-slate-200 bg-slate-50 text-slate-600';
const CURRENT_STYLE = 'border-emerald-200 bg-emerald-50 text-emerald-700';

export default function FunderDocumentsCard({ funder, onChanged }) {
  const [openingId, setOpeningId] = useState('');
  const [editOpen, setEditOpen] = useState(false);

  const open = async (id, fileUri, fileName) => {
    if (!fileUri) return;
    setOpeningId(id);
    try {
      await openPrivateFile(fileUri, fileName);
    } finally {
      setOpeningId('');
    }
  };

  const past = funder.documents.filter((doc) => !doc.isCurrent);
  const currentAgreement = funder.currentAgreement;
  const currentBudget = funder.currentBudget;

  const currentBlock = ({ id, icon: Icon, heading, record, meta, contract, files }) => (
    <div key={id} className="rounded-lg border border-primary/40 bg-primary/5 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-foreground">
          <Icon className="h-3.5 w-3.5" /> {heading}
        </span>
        <Badge variant="outline" className={CURRENT_STYLE}>Current</Badge>
      </div>
      <p className="mt-1 text-sm font-semibold text-foreground">{record.name}</p>
      <p className="text-xs text-muted-foreground">{meta}</p>
      {contract && (
        <p className="mt-0.5 text-xs text-muted-foreground">
          Contract no. <span className="font-medium text-foreground">{contract}</span>
        </p>
      )}
      <div className="mt-2 flex flex-wrap gap-1.5">
        {files.map((file) => (
          <Button
            key={file.id}
            size="sm"
            variant="outline"
            onClick={() => open(file.id, file.uri, file.name)}
            disabled={openingId === file.id}
            title={file.name}
          >
            <FolderOpen className="h-4 w-4" />
            {openingId === file.id ? 'Opening…' : file.label}
          </Button>
        ))}
        {files.length === 0 && (
          <span className="text-xs text-muted-foreground">No document attached yet.</span>
        )}
      </div>
    </div>
  );

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent">
              <Building2 className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate font-semibold text-foreground">{funder.name}</p>
              {funder.stream && (
                <p className="truncate text-xs font-medium text-foreground/70">{funder.stream}</p>
              )}
              <p className="text-xs text-muted-foreground">
                {funder.agreements.length} agreement{funder.agreements.length === 1 ? '' : 's'} ·{' '}
                {funder.budgets.length} budget{funder.budgets.length === 1 ? '' : 's'}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Badge variant="outline">
              {funder.documents.length} doc{funder.documents.length === 1 ? '' : 's'}
            </Badge>
            <Button
              size="icon"
              variant="ghost"
              title="Edit funder details"
              onClick={() => setEditOpen(true)}
            >
              <Pencil className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex-1 space-y-3">
        {currentAgreement
          && currentBlock({
            id: 'current-agreement',
            icon: FileSignature,
            heading: 'Current agreement',
            record: currentAgreement,
            meta: agreementMeta(currentAgreement),
            contract: contractNumber(currentAgreement),
            files: currentAgreement.file_uri
              ? [{ id: `ag-${currentAgreement.id}`, uri: currentAgreement.file_uri, name: currentAgreement.file_name || '', label: 'Download agreement' }]
              : [],
          })}

        {currentBudget
          && currentBlock({
            id: 'current-budget',
            icon: PiggyBank,
            heading: 'Current budget',
            record: currentBudget,
            meta: budgetMeta(currentBudget),
            files: [
              currentBudget.source_file_uri
                ? { id: `bd-${currentBudget.id}-p`, uri: currentBudget.source_file_uri, name: currentBudget.source_file_name || '', label: 'Download budget' }
                : null,
              currentBudget.secondary_file_uri
                ? { id: `bd-${currentBudget.id}-s`, uri: currentBudget.secondary_file_uri, name: currentBudget.secondary_file_name || '', label: 'Download supporting doc' }
                : null,
            ].filter(Boolean),
          })}

        {!currentAgreement && !currentBudget && (
          <p className="rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
            Nothing active for this funder right now — everything on file is listed below.
          </p>
        )}

        {past.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Past and other documents
            </p>
            {past.map((doc) => (
              <div
                key={doc.id}
                className="flex items-center gap-2 rounded-md border px-2.5 py-1.5"
              >
                {doc.kind === 'agreement'
                  ? <FileSignature className="h-4 w-4 shrink-0 text-muted-foreground" />
                  : <PiggyBank className="h-4 w-4 shrink-0 text-muted-foreground" />}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-foreground">{doc.title}</p>
                  <p className="truncate text-xs text-muted-foreground">{doc.meta}</p>
                </div>
                <Badge variant="outline" className={cn('shrink-0', PAST_STYLE)}>{doc.label}</Badge>
                <Button
                  size="icon"
                  variant="ghost"
                  title={`Download ${doc.fileName}`}
                  onClick={() => open(doc.id, doc.uri, doc.fileName)}
                  disabled={openingId === doc.id}
                >
                  <FolderOpen className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <FunderProfileDialog
        funder={funder}
        open={editOpen}
        onOpenChange={setEditOpen}
        onSaved={onChanged}
      />
    </Card>
  );
}