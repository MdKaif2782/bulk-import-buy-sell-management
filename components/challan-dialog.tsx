'use client';

import { FormEvent, useRef, useState } from 'react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { documentError, useDocumentRequest } from '@/hooks/use-document-request';
import { useCreateChallanMutation, useGetBPODetailsQuery, useUpdateChallanMutation } from '@/lib/store/api/challanApi';
import { Challan, PendingBPO } from '@/types/challan';

type ChallanFormProps = {
  onClose: () => void;
  onSaved: (id: string) => void;
} & ({ order: PendingBPO; draft?: never } | { draft: Challan; order?: never });

export function ChallanDialog(props: ChallanFormProps) {
  const { order, draft, onClose } = props;
  const submitting = useRef(false);
  const { data, isError } = useGetBPODetailsQuery(draft?.buyerPurchaseOrderId ?? '', { skip: !draft });
  const items = order?.items ?? data?.items;
  const poNumber = order?.poNumber ?? data?.poNumber;

  return (
    <Dialog open onOpenChange={(open) => !open && !submitting.current && onClose()}>
      <DialogContent className="grid-cols-[minmax(0,1fr)] sm:max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{draft ? `Edit ${draft.challanNumber}` : 'Create Challan'}</DialogTitle>
          <DialogDescription>{poNumber ? `Purchase order ${poNumber}` : 'Purchase order details'}</DialogDescription>
        </DialogHeader>
        {items ? <ChallanForm {...props} items={items} submitting={submitting} /> : (
          <p role={isError ? 'alert' : 'status'}>{isError ? 'Unable to load the purchase order.' : 'Loading purchase order…'}</p>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ChallanForm({ order, draft, onClose, onSaved, items, submitting }: ChallanFormProps & {
  items: PendingBPO['items'];
  submitting: { current: boolean };
}) {
  const [quantities, setQuantities] = useState<Record<string, string>>(() =>
    Object.fromEntries((draft?.items ?? []).map((item) => [item.inventoryId, String(item.quantity)])));
  const [status, setStatus] = useState<'DRAFT' | 'DISPATCHED'>('DRAFT');
  const [dispatchDate, setDispatchDate] = useState(draft?.dispatchDate ? format(new Date(draft.dispatchDate), 'yyyy-MM-dd') : '');
  const [deliveryAddress, setDeliveryAddress] = useState(draft?.deliveryAddress ?? '');
  const [transportDetails, setTransportDetails] = useState(draft?.transportDetails ?? '');
  const [notes, setNotes] = useState(draft?.notes ?? '');
  const [createChallan, { isLoading: creating }] = useCreateChallanMutation();
  const [updateChallan, { isLoading: updating }] = useUpdateChallanMutation();
  const { requestId } = useDocumentRequest();
  const busy = creating || updating;

  const rows = items.map((item) => {
    const reserved = draft?.items?.find((line) => line.inventoryId === item.inventoryId)?.quantity ?? 0;
    const remaining = (item.remainingQuantity ?? item.orderedQuantity) + reserved;
    const maximum = status === 'DISPATCHED' ? Math.min(remaining, item.availableQuantity) : remaining;
    const quantity = quantities[item.inventoryId] ?? '0';
    return { ...item, remaining, maximum, quantity };
  });
  const invalidRows = rows.some(({ quantity, maximum }) => !/^\d*$/.test(quantity) || Number(quantity) > maximum);
  const selected = rows.filter(({ quantity }) => Number(quantity) > 0)
    .map(({ inventoryId, quantity }) => ({ inventoryId, quantity: Number(quantity) }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting.current || invalidRows || selected.length === 0) return;
    submitting.current = true;

    const data = {
      items: selected,
      dispatchDate: dispatchDate || undefined,
      deliveryAddress: deliveryAddress.trim(),
      transportDetails: transportDetails.trim(),
      notes: notes.trim(),
    };

    try {
      let result: Challan;
      if (draft) {
        result = await updateChallan({ id: draft.id, data }).unwrap();
      } else if (order) {
        const request = { ...data, buyerPurchaseOrderId: order.id, status };
        result = await createChallan({ ...request, requestId: requestId(request) }).unwrap();
      } else {
        return;
      }
      toast.success(`Challan ${result.challanNumber} ${draft ? 'updated' : 'created'}.`);
      onSaved(result.id);
    } catch (error) {
      toast.error(documentError(error, 'Failed to save challan.'));
    } finally {
      submitting.current = false;
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {!draft && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={() => setQuantities(Object.fromEntries(rows.map(({ inventoryId, maximum }) => [inventoryId, String(maximum)])))}
        >
          Fill available quantities
        </Button>
      )}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Product</TableHead>
            <TableHead>Ordered</TableHead>
            <TableHead>Dispatched</TableHead>
            <TableHead>Available stock</TableHead>
            <TableHead>Challan quantity</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((item) => (
            <TableRow key={item.inventoryId}>
              <TableCell><div className="font-medium">{item.productName}</div><div className="text-sm text-muted-foreground">{item.productCode}</div></TableCell>
              <TableCell>{item.orderedQuantity}</TableCell>
              <TableCell>{item.dispatchedQuantity ?? '—'}</TableCell>
              <TableCell>{item.availableQuantity}</TableCell>
              <TableCell>
                <Input
                  className="w-24"
                  aria-label={`Quantity for ${item.productName}`}
                  type="number"
                  min={0}
                  max={item.maximum}
                  step={1}
                  value={item.quantity}
                  onChange={(event) => setQuantities({ ...quantities, [item.inventoryId]: event.target.value })}
                />
                <div className="mt-1 text-xs text-muted-foreground">Max {item.maximum}</div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {invalidRows && <p role="alert" className="text-sm text-destructive">Enter whole quantities within the limits shown.</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="challan-dispatch-date">Dispatch date</Label>
          <Input id="challan-dispatch-date" type="date" value={dispatchDate} onChange={(event) => setDispatchDate(event.target.value)} />
        </div>
        {!draft && (
          <div className="space-y-2">
            <Label htmlFor="challan-status">Action</Label>
            <Select value={status} onValueChange={(value: 'DRAFT' | 'DISPATCHED') => setStatus(value)}>
              <SelectTrigger id="challan-status"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="DRAFT">Save as draft</SelectItem>
                <SelectItem value="DISPATCHED">Create and dispatch</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
        <div className="space-y-2">
          <Label htmlFor="challan-address">Delivery address</Label>
          <Input id="challan-address" value={deliveryAddress} onChange={(event) => setDeliveryAddress(event.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="challan-transport">Transport details</Label>
          <Input id="challan-transport" value={transportDetails} onChange={(event) => setTransportDetails(event.target.value)} />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="challan-notes">Notes</Label>
        <Textarea id="challan-notes" value={notes} onChange={(event) => setNotes(event.target.value)} />
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={busy}>Close</Button>
        <Button type="submit" disabled={busy || invalidRows || selected.length === 0}>
          {busy ? 'Saving…' : draft ? 'Save Changes' : status === 'DISPATCHED' ? 'Create and Dispatch' : 'Save Draft'}
        </Button>
      </DialogFooter>
    </form>
  );
}
