import React from 'react';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { formatMoney } from '@/lib/budgetExcel';
import { NO_CATEGORY } from '@/lib/masterBudget';

/** Every section of the master budget, with the categories inside each one. */
export default function MasterBudgetSections({ sections }) {
  if (!sections.length) {
    return (
      <p className="p-8 text-center text-sm text-muted-foreground">
        This year's budgets have no line items yet.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Section and category</TableHead>
            <TableHead className="hidden sm:table-cell text-right">Restricted</TableHead>
            <TableHead className="text-right">Amount</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sections.map((section) => (
            <React.Fragment key={section.name}>
              <TableRow className="bg-muted/60 hover:bg-muted/60">
                <TableCell className="font-semibold text-foreground">{section.name}</TableCell>
                <TableCell className="hidden sm:table-cell" />
                <TableCell className="text-right font-semibold text-foreground">
                  {formatMoney(section.total)}
                </TableCell>
              </TableRow>
              {section.categories.map((category) => (
                <TableRow key={`${section.name}-${category.name}`}>
                  <TableCell className="pl-6 text-sm text-muted-foreground">
                    {category.name === NO_CATEGORY ? (
                      <span className="italic">{category.name}</span>
                    ) : (
                      category.name
                    )}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-right text-sm text-muted-foreground">
                    {category.restricted ? formatMoney(category.restricted) : '—'}
                  </TableCell>
                  <TableCell className="text-right text-sm">{formatMoney(category.amount)}</TableCell>
                </TableRow>
              ))}
            </React.Fragment>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}