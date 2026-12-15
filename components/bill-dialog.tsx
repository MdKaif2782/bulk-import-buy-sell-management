import React, { useState } from 'react';
import { useCreateBillMutation } from '@/lib/store/api/billApi';
import { AvailableBuyerPO, Bill } from '@/types/bill';
import { Calendar, Building, DollarSign } from 'lucide-react';
import { format } from 'date-fns';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { documentError, useDocumentRequest } from '@/hooks/use-document-request';

interface CreateBillDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  availablePOs: AvailableBuyerPO[];
  onIssued: (bill: Bill) => void;
}

export const CreateBillDialog: React.FC<CreateBillDialogProps> = ({
  open,
  onOpenChange,
  availablePOs,
  onIssued,
}) => {
  const [selectedPO, setSelectedPO] = useState<AvailableBuyerPO | null>(null);
  const [vatRegNo, setVatRegNo] = useState('');
  const [code, setCode] = useState('');
  const [vendorNo, setVendorNo] = useState('');
  const [billDate, setBillDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  
  const [notes, setNotes] = useState('');
  const [createBill, { isLoading }] = useCreateBillMutation();
  const { requestId, resetRequest } = useDocumentRequest();

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedPO || isLoading) return;

    const data = {
      buyerPOId: selectedPO.id,
      vatRegNo: vatRegNo.trim(),
      code: code.trim(),
      vendorNo: vendorNo.trim(),
      billDate,
      notes: notes.trim() || undefined,
    };

    if (!data.vatRegNo || !data.code || !data.vendorNo) {
      toast.error('Enter the VAT registration number, code, and vendor number.');
      return;
    }

    try {
      const bill = await createBill({ ...data, requestId: requestId(data) }).unwrap();
      resetRequest();
      setSelectedPO(null);
      setVatRegNo('');
      setCode('');
      setVendorNo('');
      setNotes('');
      setBillDate(format(new Date(), 'yyyy-MM-dd'));
      onOpenChange(false);
      onIssued(bill);
      toast.success(`Bill ${bill.billNumber} issued.`);
    } catch (error) {
      toast.error(documentError(error, 'Failed to issue bill.'));
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !isLoading && onOpenChange(next)}>
      <DialogContent className="grid-cols-[minmax(0,1fr)] sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Issue Bill</DialogTitle>
          <DialogDescription>
            Issue a bill for the selected purchase order. Payments can be recorded once the bill is issued.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Bill Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium">Bill Information</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="po">Purchase Order *</Label>
                <Select value={selectedPO?.id || ''} onValueChange={(id) => setSelectedPO(availablePOs.find((po) => po.id === id) ?? null)} required>
                  <SelectTrigger id="po">
                    <SelectValue placeholder="Select PO" />
                  </SelectTrigger>
                  <SelectContent>
                    {availablePOs.map((po) => (
                      <SelectItem key={po.id} value={po.id}>
                        {po.poNumber} - {po.quotation.companyName} (৳{po.remainingAmount})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="billDate">Bill Date *</Label>
                <Input
                  id="billDate"
                  type="date"
                  value={billDate}
                  onChange={(e) => setBillDate(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="vatRegNo">VAT Registration No *</Label>
                <Input
                  id="vatRegNo"
                  maxLength={100}
                  type="text"
                  value={vatRegNo}
                  onChange={(e) => setVatRegNo(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="code">Code *</Label>
                <Input
                  id="code"
                  maxLength={100}
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="vendorNo">Vendor No *</Label>
                <Input
                  id="vendorNo"
                  maxLength={100}
                  type="text"
                  value={vendorNo}
                  onChange={(e) => setVendorNo(e.target.value)}
                  required
                />
              </div>
            </div>
          </div>

          {/* Selected PO Details */}
          {selectedPO && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">PO Details</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div className="flex items-center gap-2">
                    <Building className="h-4 w-4 text-muted-foreground" />
                    <span>{selectedPO.quotation.companyName}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <span>{format(new Date(selectedPO.poDate), 'MMM dd, yyyy')}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <DollarSign className="h-4 w-4 text-muted-foreground" />
                    <span>Total: ৳{selectedPO.quotation.totalAmount.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <DollarSign className="h-4 w-4 text-muted-foreground" />
                    <span>Tax: ৳{Number(selectedPO.quotation.taxAmount ?? 0).toLocaleString()}</span>
                  </div>
                </div>
                <Table className="mt-3">
                  <TableHeader><TableRow><TableHead>Product</TableHead><TableHead>Quantity</TableHead><TableHead>Unit price</TableHead><TableHead>Total</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {selectedPO.quotation.items.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>{item.inventory.productName}</TableCell>
                        <TableCell>{item.quantity}</TableCell>
                        <TableCell>৳{Number(item.unitPrice).toLocaleString()}</TableCell>
                        <TableCell>৳{Number(item.totalPrice).toLocaleString()}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}

          <div className="space-y-2">
            <Label htmlFor="bill-notes">Notes or terms</Label>
            <Textarea id="bill-notes" maxLength={2000} value={notes} onChange={(event) => setNotes(event.target.value)} />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isLoading || !selectedPO}
            >
              {isLoading ? 'Issuing…' : 'Issue Bill'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
