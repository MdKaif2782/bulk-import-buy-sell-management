'use client';

import Link from 'next/link';
import { useState } from 'react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { DocumentPdfPreview } from '@/components/document-pdf-preview';
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { documentError } from '@/hooks/use-document-request';
import { useGetChallanByIdQuery, useUpdateChallanStatusMutation } from '@/lib/store/api/challanApi';
import { Challan, ChallanStatus } from '@/types/challan';

const actions = {
  [ChallanStatus.DISPATCHED]: {
    label: 'Dispatch',
    description: 'Dispatching deducts the listed quantities from inventory.',
  },
  [ChallanStatus.DELIVERED]: {
    label: 'Mark Delivered',
    description: 'Record delivery of the quantities on this challan.',
  },
  [ChallanStatus.CANCELLED]: {
    label: 'Cancel Draft',
    description: 'Cancelling releases the quantities reserved on this purchase order.',
  },
  [ChallanStatus.RETURNED]: {
    label: 'Record Return',
    description: 'Returning this challan restores its quantities to inventory.',
  },
  [ChallanStatus.REJECTED]: {
    label: 'Record Rejection',
    description: 'Rejecting this challan restores its quantities to inventory.',
  },
};

type NextStatus = keyof typeof actions;

function availableTransitions(status: ChallanStatus): NextStatus[] {
  switch (status) {
    case ChallanStatus.DRAFT:
      return [ChallanStatus.DISPATCHED, ChallanStatus.CANCELLED];
    case ChallanStatus.DISPATCHED:
      return [ChallanStatus.DELIVERED, ChallanStatus.RETURNED, ChallanStatus.REJECTED];
    case ChallanStatus.DELIVERED:
      return [ChallanStatus.RETURNED];
    default:
      return [];
  }
}

export function ChallanDetailsDialog({ id, onClose, onEdit }: {
  id: string;
  onClose: () => void;
  onEdit?: (challan: Challan) => void;
}) {
  const { data: challan, isError, refetch } = useGetChallanByIdQuery(id);
  const [updateStatus, { isLoading }] = useUpdateChallanStatusMutation();
  const [status, setStatus] = useState<NextStatus>();
  const [recipientName, setRecipientName] = useState('');

  const applyStatus = async () => {
    if (!status || isLoading) return;
    try {
      await updateStatus({
        id,
        data: { status, recipientName: status === ChallanStatus.DELIVERED ? recipientName.trim() || undefined : undefined },
      }).unwrap();
      setStatus(undefined);
      setRecipientName('');
      toast.success('Challan status updated.');
    } catch (error) {
      toast.error(documentError(error, 'Unable to update the challan status.'));
    }
  };

  const poNumber = challan?.buyerPurchaseOrder?.poNumber;
  const quotation = challan?.buyerPurchaseOrder?.quotation;
  return (
    <Dialog open onOpenChange={(open) => !open && !isLoading && onClose()}>
      <DialogContent className="grid-cols-[minmax(0,1fr)] sm:max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{challan?.challanNumber ?? 'Challan details'}</DialogTitle>
          {poNumber && <DialogDescription>Purchase order {poNumber}</DialogDescription>}
        </DialogHeader>
        {isError ? (
          <div className="space-y-2"><p role="alert">Unable to load the challan.</p><Button onClick={refetch}>Retry</Button></div>
        ) : !challan ? (
          <p role="status">Loading challan…</p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">{challan.status.replaceAll('_', ' ')}</Badge>
              <DocumentPdfPreview resource="challans" id={challan.id} documentNumber={challan.challanNumber} />
              {poNumber && (
                <Button variant="outline" asChild>
                  <Link href={`/billing?search=${encodeURIComponent(poNumber)}`}>Related bill</Link>
                </Button>
              )}
            </div>
            <dl className="grid grid-cols-2 gap-4 text-sm [overflow-wrap:anywhere]">
              <div><dt className="text-muted-foreground">Company</dt><dd>{challan.companyName || quotation?.companyName || '—'}</dd></div>
              <div><dt className="text-muted-foreground">Delivery address</dt><dd>{challan.deliveryAddress || quotation?.companyAddress || '—'}</dd></div>
              <div><dt className="text-muted-foreground">Dispatch date</dt><dd>{challan.dispatchDate ? format(new Date(challan.dispatchDate), 'PPP') : '—'}</dd></div>
              <div><dt className="text-muted-foreground">Delivery date</dt><dd>{challan.deliveryDate ? format(new Date(challan.deliveryDate), 'PPP') : '—'}</dd></div>
              {challan.transportDetails && <div><dt className="text-muted-foreground">Transport</dt><dd>{challan.transportDetails}</dd></div>}
              {challan.recipientName && <div><dt className="text-muted-foreground">Recipient</dt><dd>{challan.recipientName}</dd></div>}
              {challan.notes && <div className="col-span-2"><dt className="text-muted-foreground">Notes</dt><dd className="whitespace-pre-wrap">{challan.notes}</dd></div>}
            </dl>
            <Table>
              <TableHeader><TableRow><TableHead>Product</TableHead><TableHead>Code</TableHead><TableHead>Ordered</TableHead><TableHead className="whitespace-normal">Challan quantity</TableHead></TableRow></TableHeader>
              <TableBody>
                {challan.items?.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>{item.productName || item.inventory?.productName || '—'}</TableCell>
                    <TableCell>{item.productCode || item.inventory?.productCode || '—'}</TableCell>
                    <TableCell>{item.orderedQuantity ?? '—'}</TableCell>
                    <TableCell>{item.quantity}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {onEdit && (
              <div className="flex flex-wrap gap-2">
                {challan.status === ChallanStatus.DRAFT && !challan.stockApplied && <Button variant="outline" onClick={() => onEdit(challan)}>Edit Draft</Button>}
                {availableTransitions(challan.status).map((next) => (
                  <Button
                    key={next}
                    variant={next === ChallanStatus.DISPATCHED || next === ChallanStatus.DELIVERED ? 'default' : 'outline'}
                    onClick={() => setStatus(next)}
                  >
                    {actions[next].label}
                  </Button>
                ))}
              </div>
            )}
          </>
        )}
      </DialogContent>
      {status && (
        <AlertDialog open onOpenChange={(open) => !open && !isLoading && setStatus(undefined)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{actions[status].label}?</AlertDialogTitle>
              <AlertDialogDescription>{actions[status].description}</AlertDialogDescription>
            </AlertDialogHeader>
            {status === ChallanStatus.DELIVERED && (
              <div className="space-y-2">
                <Label htmlFor="challan-recipient">Recipient name</Label>
                <Input id="challan-recipient" value={recipientName} onChange={(event) => setRecipientName(event.target.value)} />
              </div>
            )}
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isLoading}>Back</AlertDialogCancel>
              <Button onClick={applyStatus} disabled={isLoading}>{isLoading ? 'Updating…' : actions[status].label}</Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </Dialog>
  );
}
