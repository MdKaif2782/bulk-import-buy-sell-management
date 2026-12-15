'use client';

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  useGetPendingBPOsQuery, 
  useGetDispatchSummaryQuery, 
  useGetAllChallansQuery
} from '@/lib/store/api/challanApi'
import { format } from 'date-fns';
import { 
  Package, 
  Truck, 
  CheckCircle, 
  AlertCircle,
  RefreshCw,
  Plus,
  Eye
} from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Challan, ChallanStatus, PendingBPO } from '@/types/challan';
import { Sidebar } from '@/components/sidebar';
import { useAuth } from '@/hooks/useAuth';
import { ChallanDialog } from '@/components/challan-dialog';
import { ChallanDetailsDialog } from '@/components/challan-details-dialog';

// BDT Currency formatter
const formatBDT = (amount: number) => {
  return new Intl.NumberFormat('en-BD', {
    style: 'currency',
    currency: 'BDT',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
};

export default function ChallansPage() {
  const { hasRole } = useAuth();
  const canManage = hasRole('MANAGER');
  const [search, setSearch] = useState(() => typeof window === 'undefined' ? '' : new URLSearchParams(window.location.search).get('search') ?? '');
  const [selectedChallan, setSelectedChallan] = useState(() => typeof window === 'undefined' ? undefined : new URLSearchParams(window.location.search).get('challan') ?? undefined);
  const [activeTab, setActiveTab] = useState(search || selectedChallan ? 'challans' : 'pending');
  const [statusFilter, setStatusFilter] = useState<ChallanStatus | 'ALL'>('ALL');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState<PendingBPO>();
  const [viewingOrderId, setViewingOrderId] = useState<string>();
  const [editingChallan, setEditingChallan] = useState<Challan>();

  const { data: pendingBPOs, isLoading: pendingLoading, isError: pendingError, refetch: refetchPending } = useGetPendingBPOsQuery();
  const { data: dispatchSummary, isLoading: summaryLoading, refetch: refetchSummary } = useGetDispatchSummaryQuery();
  const { data: challanResult, isFetching: challansLoading, isError: challansError, refetch: refetchChallans } = useGetAllChallansQuery({
    page,
    limit: 20,
    search: search.trim() || undefined,
    status: statusFilter === 'ALL' ? undefined : statusFilter,
    sortBy: 'createdAt',
    sortOrder,
  });

  const challans = Array.isArray(challanResult) ? challanResult : challanResult?.data;
  const pagination = !Array.isArray(challanResult) ? challanResult?.meta : undefined;

  const showSaved = (id: string) => {
    setSelectedOrder(undefined);
    setEditingChallan(undefined);
    setSelectedChallan(id);
    setActiveTab('challans');
  };

  return (
        <div className="flex min-h-screen bg-background">
          <Sidebar />
    <div className="container mx-auto p-4 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Challan Management</h1>
          <p className="text-muted-foreground">
            Manage purchase order dispatches and delivery challans
          </p>
        </div>
        <div className="flex gap-2">
          <Button 
            variant="outline" 
            onClick={() => {
              refetchPending();
              refetchChallans();
              refetchSummary();
            }}
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      {!summaryLoading && dispatchSummary && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Total BPOs</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{dispatchSummary.totalBPOs}</div>
              <p className="text-xs text-muted-foreground">
                Purchase orders from buyers
              </p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Fully Dispatched</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">
                {dispatchSummary.fullyDispatched}
              </div>
              <p className="text-xs text-muted-foreground">
                {((dispatchSummary.fullyDispatched / dispatchSummary.totalBPOs) * 100 || 0).toFixed(1)}% completion
              </p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Items Dispatched</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {dispatchSummary.totalItemsDispatched} / {dispatchSummary.totalItemsOrdered}
              </div>
              <p className="text-xs text-muted-foreground">
                {((dispatchSummary.totalItemsDispatched / dispatchSummary.totalItemsOrdered) * 100 || 0).toFixed(1)}% dispatched
              </p>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Total Value</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {formatBDT(dispatchSummary.totalValueDispatched)}
              </div>
              <p className="text-xs text-muted-foreground">
                {formatBDT(dispatchSummary.totalValueOrdered)} ordered
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Main Content Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full md:w-auto grid-cols-3">
          <TabsTrigger value="pending">
            <Package className="h-4 w-4 mr-2" />
            Pending BPOs
            {pendingBPOs && pendingBPOs.length > 0 && (
              <Badge variant="secondary" className="ml-2">
                {pendingBPOs.length}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="challans">
            <Truck className="h-4 w-4 mr-2" />
            All Challans
          </TabsTrigger>
          <TabsTrigger value="summary">
            <CheckCircle className="h-4 w-4 mr-2" />
            Dispatch Summary
          </TabsTrigger>
        </TabsList>

        {/* Pending BPOs Tab */}
        <TabsContent value="pending" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Pending Purchase Orders</CardTitle>
              <CardDescription>
                BPOs that need challans or dispatch
              </CardDescription>
            </CardHeader>
            <CardContent>
              {pendingLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center space-x-4">
                      <Skeleton className="h-12 w-12 rounded-full" />
                      <div className="space-y-2">
                        <Skeleton className="h-4 w-[250px]" />
                        <Skeleton className="h-4 w-[200px]" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : pendingError ? (
                <p role="alert" className="text-sm text-destructive">Unable to load pending purchase orders.</p>
              ) : pendingBPOs && pendingBPOs.length > 0 ? (
                <ScrollArea className="h-[600px]">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>PO Number</TableHead>
                        <TableHead>Company</TableHead>
                        <TableHead>Ordered</TableHead>
                        <TableHead>Dispatched</TableHead>
                        <TableHead>Remaining</TableHead>
                        <TableHead>Items</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pendingBPOs.map((bpo) => (
                        <TableRow key={bpo.id}>
                          <TableCell className="font-medium">{bpo.poNumber}</TableCell>
                          <TableCell>{bpo.companyName}</TableCell>
                          <TableCell>
                            <Badge variant="outline">{bpo.totalQuantity}</Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant={bpo.dispatchedQuantity > 0 ? "secondary" : "outline"}>
                              {bpo.dispatchedQuantity}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant={
                              bpo.remainingQuantity > 0 
                                ? "destructive" 
                                : "outline"
                            }>
                              {bpo.remainingQuantity}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="text-sm">
                              {bpo.items.length} item{bpo.items.length !== 1 ? 's' : ''}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-2">
                              <Dialog open={viewingOrderId === bpo.id} onOpenChange={(open) => setViewingOrderId(open ? bpo.id : undefined)}>
                                <DialogTrigger asChild>
                                  <Button size="sm" variant="outline">
                                    <Eye className="h-4 w-4 mr-1" />
                                    View
                                  </Button>
                                </DialogTrigger>
                                <DialogContent className="!max-w-[75vw] max-h-[80vh] overflow-y-auto">
                                  <DialogHeader>
                                    <DialogTitle>BPO Details</DialogTitle>
                                    <DialogDescription>
                                      {bpo.poNumber} - {bpo.companyName}
                                    </DialogDescription>
                                  </DialogHeader>
                                  <div className="space-y-4">
                                    <div className="grid grid-cols-2 gap-4">
                                      <div>
                                        <Label>Total Ordered</Label>
                                        <div className="text-lg font-semibold">
                                          {bpo.totalQuantity} items
                                        </div>
                                      </div>
                                      <div>
                                        <Label>Available to Allocate</Label>
                                        <div className="text-lg font-semibold">
                                          {bpo.remainingQuantity} items
                                        </div>
                                      </div>
                                    </div>
                                    
                                    <Separator />
                                    
                                    <div>
                                      <Label>Order Items</Label>
                                      <Table>
                                        <TableHeader>
                                          <TableRow>
                                            <TableHead>Product</TableHead>
                                            <TableHead>Ordered</TableHead>
                                            <TableHead>Available</TableHead>
                                            <TableHead>Unit Price</TableHead>
                                            <TableHead>Status</TableHead>
                                          </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                          {bpo.items.map((item) => (
                                            <TableRow key={item.inventoryId}>
                                              <TableCell>
                                                <div>
                                                  <div className="font-medium">{item.productName}</div>
                                                  <div className="text-sm text-muted-foreground">
                                                    {item.productCode}
                                                  </div>
                                                </div>
                                              </TableCell>
                                              <TableCell>{item.orderedQuantity}</TableCell>
                                              <TableCell>
                                                <Badge 
                                                  variant={
                                                    item.availableQuantity >= (item.remainingQuantity ?? item.orderedQuantity)
                                                      ? "outline" 
                                                      : "destructive"
                                                  }
                                                >
                                                  {item.availableQuantity}
                                                </Badge>
                                              </TableCell>
                                              <TableCell>{formatBDT(item.unitPrice)}</TableCell>
                                              <TableCell>
                                                {item.availableQuantity >= (item.remainingQuantity ?? item.orderedQuantity) ? (
                                                  <Badge variant="outline" className="bg-green-50 text-green-700">
                                                    In Stock
                                                  </Badge>
                                                ) : (
                                                  <Badge variant="outline" className="bg-red-50 text-red-700">
                                                    Low Stock
                                                  </Badge>
                                                )}
                                              </TableCell>
                                            </TableRow>
                                          ))}
                                        </TableBody>
                                      </Table>
                                    </div>
                                  </div>
                                  {canManage && (
                                    <DialogFooter>
                                      <Button onClick={() => { setViewingOrderId(undefined); setSelectedOrder(bpo); }}>Create Challan</Button>
                                    </DialogFooter>
                                  )}
                                </DialogContent>
                              </Dialog>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </ScrollArea>
              ) : (
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    No purchase orders have quantities available for a new challan.
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* All Challans Tab */}
        <TabsContent value="challans" className="space-y-4">
          <Card>
            <CardHeader className="gap-4">
              <div>
                <CardTitle>All Challans</CardTitle>
                <CardDescription>View delivery challans and track their status.</CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  aria-label="Search challans"
                  placeholder="Search challan, purchase order, or company"
                  className="w-full sm:max-w-xs"
                  value={search}
                  onChange={(event) => { setSearch(event.target.value); setPage(1); }}
                />
                <Select value={statusFilter} onValueChange={(value: ChallanStatus | 'ALL') => { setStatusFilter(value); setPage(1); }}>
                  <SelectTrigger aria-label="Filter challans by status">
                    <SelectValue placeholder="Filter by status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Statuses</SelectItem>
                    {Object.values(ChallanStatus).map((status) => (
                      <SelectItem key={status} value={status}>{status.charAt(0) + status.slice(1).toLowerCase()}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={sortOrder} onValueChange={(value: 'asc' | 'desc') => { setSortOrder(value); setPage(1); }}>
                  <SelectTrigger aria-label="Sort challans by date"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="desc">Newest first</SelectItem>
                    <SelectItem value="asc">Oldest first</SelectItem>
                  </SelectContent>
                </Select>
                {canManage && (
                  <Button onClick={() => setActiveTab('pending')}>
                    <Plus className="h-4 w-4" />
                    Create Challan
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {challansLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Skeleton key={i} className="h-20 w-full" />
                  ))}
                </div>
              ) : challansError ? (
                <p role="alert" className="text-sm text-destructive">Unable to load challans.</p>
              ) : challans && challans.length > 0 ? (
                <ScrollArea className="h-[600px]">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Challan No.</TableHead>
                        <TableHead>BPO No.</TableHead>
                        <TableHead>Company</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Dispatch Date</TableHead>
                        <TableHead>Items</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {challans.map((challan) => (
                        <TableRow key={challan.id}>
                          <TableCell className="font-medium">
                            {challan.challanNumber}
                          </TableCell>
                          <TableCell>
                            {challan.buyerPurchaseOrder?.poNumber || 'N/A'}
                          </TableCell>
                          <TableCell>
                            {challan.buyerPurchaseOrder?.quotation?.companyName || 'N/A'}
                          </TableCell>
                          <TableCell>
                            <Badge 
                              variant={
                                challan.status === 'DELIVERED' ? 'default' :
                                challan.status === 'DISPATCHED' ? 'secondary' :
                                challan.status === 'RETURNED' ? 'destructive' :
                                'outline'
                              }
                            >
                              {challan.status}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {challan.dispatchDate 
                              ? format(new Date(challan.dispatchDate), 'dd MMM yyyy')
                              : 'Not dispatched'
                            }
                          </TableCell>
                          <TableCell>
                            {challan.items?.length || 0} item{(challan.items?.length || 0) !== 1 ? 's' : ''}
                          </TableCell>
                          <TableCell>
                            <Button size="sm" variant="outline" aria-label={`View ${challan.challanNumber}`} onClick={() => setSelectedChallan(challan.id)}>
                              <Eye className="h-4 w-4" />
                              View
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </ScrollArea>
              ) : (
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    No challans found. Create a challan from pending BPOs.
                  </AlertDescription>
                </Alert>
              )}
              {pagination && pagination.totalPages > 1 && (
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <Button variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
                  <span className="px-4 text-sm text-muted-foreground">Page {page} of {pagination.totalPages}</span>
                  <Button variant="outline" disabled={page >= pagination.totalPages} onClick={() => setPage(page + 1)}>Next</Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Dispatch Summary Tab */}
        <TabsContent value="summary" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Dispatch Summary</CardTitle>
              <CardDescription>
                Complete overview of dispatch operations
              </CardDescription>
            </CardHeader>
            <CardContent>
              {summaryLoading ? (
                <div className="space-y-4">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-[400px] w-full" />
                </div>
              ) : dispatchSummary ? (
                <div className="space-y-6">
                  {/* Summary Stats */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Card>
                      <CardContent className="pt-6">
                        <div className="text-center">
                          <div className="text-4xl font-bold text-green-600">
                            {dispatchSummary.fullyDispatched}
                          </div>
                          <p className="text-sm text-muted-foreground">Fully Dispatched BPOs</p>
                        </div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="pt-6">
                        <div className="text-center">
                          <div className="text-4xl font-bold text-yellow-600">
                            {dispatchSummary.partiallyDispatched}
                          </div>
                          <p className="text-sm text-muted-foreground">Partially Dispatched BPOs</p>
                        </div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="pt-6">
                        <div className="text-center">
                          <div className="text-4xl font-bold text-red-600">
                            {dispatchSummary.notDispatched}
                          </div>
                          <p className="text-sm text-muted-foreground">Not Dispatched BPOs</p>
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  {/* BPO Details Table */}
                  <div>
                    <h3 className="text-lg font-semibold mb-4">BPO Dispatch Details</h3>
                    <ScrollArea className="h-[400px]">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>PO Number</TableHead>
                            <TableHead>Company</TableHead>
                            <TableHead>Ordered</TableHead>
                            <TableHead>Dispatched</TableHead>
                            <TableHead>Remaining</TableHead>
                            <TableHead>Value</TableHead>
                            <TableHead>Status</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {dispatchSummary.bpoDetails.map((bpo) => (
                            <TableRow key={bpo.id}>
                              <TableCell className="font-medium">{bpo.poNumber}</TableCell>
                              <TableCell>{bpo.companyName}</TableCell>
                              <TableCell>{bpo.totalQuantity}</TableCell>
                              <TableCell>{bpo.dispatchedQuantity}</TableCell>
                              <TableCell>
                                <Badge 
                                  variant={
                                    bpo.remainingQuantity > 0 
                                      ? "destructive" 
                                      : "outline"
                                  }
                                >
                                  {bpo.remainingQuantity}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <div className="space-y-1">
                                  <div className="text-sm">
                                    Ordered: {formatBDT(bpo.orderedValue)}
                                  </div>
                                  <div className="text-sm font-medium">
                                    Dispatched: {formatBDT(bpo.dispatchedValue)}
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell>
                                {bpo.dispatchedQuantity === 0 ? (
                                  <Badge variant="destructive">Not Started</Badge>
                                ) : bpo.dispatchedQuantity < bpo.totalQuantity ? (
                                  <Badge variant="secondary">In Progress</Badge>
                                ) : (
                                  <Badge variant="default">Completed</Badge>
                                )}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </ScrollArea>
                  </div>

                  {/* Progress Summary */}
                  <Card>
                    <CardHeader>
                      <CardTitle>Dispatch Progress</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        <div>
                          <div className="flex justify-between mb-1">
                            <span className="text-sm font-medium">Items Dispatch Rate</span>
                            <span className="text-sm font-medium">
                              {((dispatchSummary.totalItemsDispatched / dispatchSummary.totalItemsOrdered) * 100 || 0).toFixed(1)}%
                            </span>
                          </div>
                          <div className="h-2 bg-muted rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-green-600 rounded-full transition-all duration-500"
                              style={{
                                width: `${(dispatchSummary.totalItemsDispatched / dispatchSummary.totalItemsOrdered) * 100 || 0}%`
                              }}
                            />
                          </div>
                        </div>
                        <div>
                          <div className="flex justify-between mb-1">
                            <span className="text-sm font-medium">Value Dispatch Rate</span>
                            <span className="text-sm font-medium">
                              {((dispatchSummary.totalValueDispatched / dispatchSummary.totalValueOrdered) * 100 || 0).toFixed(1)}%
                            </span>
                          </div>
                          <div className="h-2 bg-muted rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-blue-600 rounded-full transition-all duration-500"
                              style={{
                                width: `${(dispatchSummary.totalValueDispatched / dispatchSummary.totalValueOrdered) * 100 || 0}%`
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              ) : (
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    Unable to load dispatch summary. Please try again.
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {selectedOrder && (
        <ChallanDialog key={selectedOrder.id} order={selectedOrder} onClose={() => setSelectedOrder(undefined)} onSaved={showSaved} />
      )}
      {editingChallan && (
        <ChallanDialog key={editingChallan.id} draft={editingChallan} onClose={() => showSaved(editingChallan.id)} onSaved={showSaved} />
      )}
      {selectedChallan && (
        <ChallanDetailsDialog
          key={selectedChallan}
          id={selectedChallan}
          onClose={() => setSelectedChallan(undefined)}
          onEdit={canManage ? (challan) => {
            setSelectedChallan(undefined);
            setEditingChallan(challan);
          } : undefined}
        />
      )}
    </div>
    </div>
  );
}
