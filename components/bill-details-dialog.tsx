// components/bill-details-dialog.tsx
"use client"

import Link from "next/link"
import { useState } from "react"
import { DocumentPdfPreview } from "@/components/document-pdf-preview"
import { useCancelBillMutation, useGetBillQuery } from "@/lib/store/api/billApi"
import { documentError } from "@/hooks/use-document-request"
import { toast } from "sonner"
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Bill } from "@/types/bill"
import { Calendar, Building } from "lucide-react"

interface BillDetailsDialogProps {
  billId: string;
  onClose: () => void;
  onAddPayment?: (bill: Bill) => void;
  canManage: boolean;
}

export function BillDetailsDialog({ billId, onClose, onAddPayment, canManage }: BillDetailsDialogProps) {
  const { data: bill, isError } = useGetBillQuery(billId);
  const [cancelBill, { isLoading: cancelling }] = useCancelBillMutation();
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [cancelReason, setCancelReason] = useState("");

  if (!bill) {
    return (
      <Dialog open onOpenChange={onClose}>
        <DialogContent>
          <DialogHeader><DialogTitle>Bill details</DialogTitle></DialogHeader>
          <p role={isError ? 'alert' : 'status'}>{isError ? 'Unable to load bill details.' : 'Loading bill details…'}</p>
        </DialogContent>
      </Dialog>
    );
  }

  const handleCancel = async () => {
    if (cancelling || !cancelReason.trim()) return;
    try {
      await cancelBill({ id: bill.id, reason: cancelReason.trim() }).unwrap();
      setConfirmCancel(false);
      setCancelReason("");
      toast.success(`Bill ${bill.billNumber} cancelled.`);
    } catch (error) {
      toast.error(documentError(error, 'Failed to cancel bill.'));
    }
  };

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      PENDING: { variant: "secondary" as const, label: "Pending" },
      PARTIALLY_PAID: { variant: "default" as const, label: "Partially Paid" },
      PAID: { variant: "default" as const, label: "Paid" },
      CANCELLED: { variant: "destructive" as const, label: "Cancelled" },
      OVERDUE: { variant: "destructive" as const, label: "Overdue" },
    }

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.PENDING
    return (
      <Badge variant={config.variant}>
        {config.label}
      </Badge>
    )
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    })
  }

  const formatCurrency = (amount: number) => {
    return `৳ ${amount.toLocaleString()}`
  }

  const payments = bill.payments ?? [];
  const totalPaid = payments.reduce((sum, payment) => sum + Math.round(Number(payment.amount) * 100), 0) / 100;
  const poNumber = bill.poNumber || bill.buyerPO?.poNumber;
  const companyContact = bill.companyContact || bill.buyerPO?.quotation?.companyContact;
  const canCancel = canManage && payments.length === 0 && ['PENDING', 'OVERDUE'].includes(bill.status);

  return (
    <Dialog open onOpenChange={(open) => !open && !cancelling && onClose()}>
      <DialogContent className="sm:max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            <div>
              Bill - {bill.billNumber}

            </div>
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-wrap items-center gap-2">
          {getStatusBadge(bill.status)}
          <DocumentPdfPreview resource="bills" id={bill.id} documentNumber={bill.billNumber} />
          {poNumber && (
            <Button variant="outline" asChild>
              <Link href={`/challan?search=${encodeURIComponent(poNumber)}`}>Related challans</Link>
            </Button>
          )}
          {onAddPayment && bill.status !== 'CANCELLED' && bill.dueAmount > 0 && (
            <Button onClick={() => { onClose(); onAddPayment(bill); }}>Add Payment</Button>
          )}
          {canCancel && (
            <AlertDialog open={confirmCancel} onOpenChange={(open) => !cancelling && setConfirmCancel(open)}>
              <AlertDialogTrigger asChild><Button variant="destructive">Cancel Bill</Button></AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Cancel bill {bill.billNumber}?</AlertDialogTitle>
                  <AlertDialogDescription>The bill stays in your history and its outstanding balance is cleared.</AlertDialogDescription>
                </AlertDialogHeader>
                <div className="space-y-2">
                  <Label htmlFor="bill-cancellation-reason">Cancellation reason</Label>
                  <Textarea id="bill-cancellation-reason" maxLength={500} value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} />
                </div>
                <AlertDialogFooter>
                  <AlertDialogCancel disabled={cancelling}>Keep Bill</AlertDialogCancel>
                  <Button variant="destructive" onClick={handleCancel} disabled={cancelling || !cancelReason.trim()}>
                    {cancelling ? 'Cancelling…' : 'Cancel Bill'}
                  </Button>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
        <div className="space-y-6">
          {bill.notes && <p className="whitespace-pre-wrap text-sm">{bill.notes}</p>}
          {/* Header Information */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Building className="w-5 h-5" />
                  Bill To
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <p className="font-semibold text-lg">
                  {bill.companyName || bill.buyerPO?.quotation?.companyName || "—"}
                </p>
                {bill.companyAddress && <p className="text-sm text-muted-foreground">{bill.companyAddress}</p>}
                {bill.contactPersonName && <p className="text-sm text-muted-foreground">{bill.contactPersonName}</p>}
                {companyContact && (
                  <p className="text-sm text-muted-foreground">
                    {companyContact}
                  </p>
                )}
                <div className="flex justify-between text-sm mt-3">
                  <span className="text-muted-foreground">PO Reference:</span>
                  <span className="font-medium">{poNumber || "—"}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Vendor No:</span>
                  <span className="font-medium">{bill.vendorNo}</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Calendar className="w-5 h-5" />
                  Bill Details
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Bill Date:</span>
                  <span className="font-medium">{formatDate(bill.billDate)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">VAT Reg No:</span>
                  <span className="font-medium">{bill.vatRegNo}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Code:</span>
                  <span className="font-medium">{bill.code}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Created By:</span>
                  <span className="font-medium">{bill.user?.name || "N/A"}</span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Items */}
          <Card>
            <CardHeader>
              <CardTitle>Bill Items</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="border rounded-lg overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      <th className="text-left py-3 px-4 font-medium">Description</th>
                      <th className="text-right py-3 px-4 font-medium">Quantity</th>
                      <th className="text-right py-3 px-4 font-medium">Unit Price</th>
                      <th className="text-right py-3 px-4 font-medium">Total Price</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bill.items.map((item) => (
                      <tr key={item.id} className="border-b">
                        <td className="py-3 px-4">
                          <div>
                            <p className="font-medium">{item.productDescription}</p>
                            {item.productCode && <p className="text-sm text-muted-foreground">{item.productCode}</p>}
                            {item.packagingDescription && (
                              <p className="text-sm text-muted-foreground">
                                {item.packagingDescription}
                              </p>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right">{item.quantity}</td>
                        <td className="py-3 px-4 text-right">{formatCurrency(item.unitPrice)}</td>
                        <td className="py-3 px-4 text-right font-medium">
                          {formatCurrency(item.totalPrice)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* Summary */}
          <Card>
            <CardHeader>
              <CardTitle>Bill Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 max-w-xs ml-auto">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Amount:</span>
                  <span className="font-medium">{formatCurrency(bill.totalAmount)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tax Amount:</span>
                  <span className="font-medium">{formatCurrency(bill.taxAmount)}</span>
                </div>
                <div className="flex justify-between border-t pt-2">
                  <span className="text-muted-foreground">Amount Paid:</span>
                  <span className="text-green-600 font-medium">{formatCurrency(totalPaid)}</span>
                </div>
                <div className="flex justify-between border-t pt-2 font-bold text-lg">
                  <span>Due Amount:</span>
                  <span className={bill.dueAmount > 0 ? "text-orange-600" : "text-green-600"}>
                    {formatCurrency(bill.dueAmount)}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Payments */}
          {payments.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Payment History</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {payments.map((payment) => (
                    <div key={payment.id} className="border rounded-lg p-4">
                      <div className="flex justify-between items-center">
                        <div>
                          <p className="font-medium">{formatCurrency(payment.amount)}</p>
                          <p className="text-sm text-muted-foreground">
                            {payment.paymentMethod} • {formatDate(payment.paymentDate)}
                          </p>
                          {payment.reference && (
                            <p className="text-sm text-muted-foreground">
                              Reference: {payment.reference}
                            </p>
                          )}
                        </div>
                        <Badge variant="outline" className="bg-green-50 text-green-700">
                          Paid
                        </Badge>
                      </div>
                      {payment.notes && (
                        <p className="text-sm text-muted-foreground mt-2">{payment.notes}</p>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

        </div>
      </DialogContent>
    </Dialog>
  )
}