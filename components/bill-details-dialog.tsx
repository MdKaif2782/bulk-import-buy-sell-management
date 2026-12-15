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
      <DialogContent className="grid-cols-[minmax(0,1fr)] sm:max-w-4xl max-h-[90vh] overflow-y-auto">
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
                <div className="min-w-0 space-y-2 [overflow-wrap:anywhere]">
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
          {bill.notes && <p className="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{bill.notes}</p>}
          {/* Header Information */}
          <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 md:gap-6">
            <Card className="min-w-0">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Building className="w-5 h-5" />
                  Bill To
                </CardTitle>
              </CardHeader>
              <CardContent className="min-w-0 space-y-2 [overflow-wrap:anywhere]">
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
                <div className="flex items-start justify-between gap-3 text-sm mt-3">
                  <span className="text-muted-foreground">PO Reference:</span>
                  <span className="min-w-0 text-right font-medium [overflow-wrap:anywhere]">{poNumber || "—"}</span>
                </div>
                <div className="flex items-start justify-between gap-3 text-sm">
                  <span className="text-muted-foreground">Vendor No:</span>
                  <span className="min-w-0 text-right font-medium [overflow-wrap:anywhere]">{bill.vendorNo}</span>
                </div>
              </CardContent>
            </Card>

            <Card className="min-w-0">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Calendar className="w-5 h-5" />
                  Bill Details
                </CardTitle>
              </CardHeader>
              <CardContent className="min-w-0 space-y-2 [overflow-wrap:anywhere]">
                <div className="flex items-start justify-between gap-3">
                  <span className="text-muted-foreground">Bill Date:</span>
                  <span className="min-w-0 text-right font-medium [overflow-wrap:anywhere]">{formatDate(bill.billDate)}</span>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <span className="text-muted-foreground">VAT Reg No:</span>
                  <span className="min-w-0 text-right font-medium [overflow-wrap:anywhere]">{bill.vatRegNo}</span>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <span className="text-muted-foreground">Code:</span>
                  <span className="min-w-0 text-right font-medium [overflow-wrap:anywhere]">{bill.code}</span>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <span className="text-muted-foreground">Created By:</span>
                  <span className="min-w-0 text-right font-medium [overflow-wrap:anywhere]">{bill.user?.name || "N/A"}</span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Items */}
          <Card className="min-w-0">
            <CardHeader>
              <CardTitle>Bill Items</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="min-w-0 max-w-full overflow-x-auto rounded-lg border">
                <table className="w-full min-w-[28rem] text-sm">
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
                            <p className="font-medium [overflow-wrap:anywhere]">{item.productDescription}</p>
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
          <Card className="min-w-0">
            <CardHeader>
              <CardTitle>Bill Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 max-w-xs ml-auto">
                <div className="flex items-start justify-between gap-3">
                  <span className="text-muted-foreground">Total Amount:</span>
                  <span className="min-w-0 text-right font-medium [overflow-wrap:anywhere]">{formatCurrency(bill.totalAmount)}</span>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <span className="text-muted-foreground">Tax Amount:</span>
                  <span className="min-w-0 text-right font-medium [overflow-wrap:anywhere]">{formatCurrency(bill.taxAmount)}</span>
                </div>
                <div className="flex items-start justify-between gap-3 border-t pt-2">
                  <span className="text-muted-foreground">Amount Paid:</span>
                  <span className="text-green-600 font-medium">{formatCurrency(totalPaid)}</span>
                </div>
                <div className="flex items-start justify-between gap-3 border-t pt-2 font-bold text-lg">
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
            <Card className="min-w-0">
              <CardHeader>
                <CardTitle>Payment History</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {payments.map((payment) => (
                    <div key={payment.id} className="border rounded-lg p-4">
                      <div className="flex items-start justify-between gap-3 [overflow-wrap:anywhere]">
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
                        <p className="mt-2 text-sm text-muted-foreground [overflow-wrap:anywhere]">{payment.notes}</p>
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