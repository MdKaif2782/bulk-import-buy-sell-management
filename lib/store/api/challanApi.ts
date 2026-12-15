import { baseApi } from './baseApi';
import {
  Challan,
  PendingBPO,
  DispatchSummary,
  CreateChallanDto,
  UpdateChallanDto,
  UpdateChallanStatusDto,
  DispatchBPODto,
  GetChallansQueryParams,
  PaginatedResponse,
  BpoSummary,
  ApiResponse
} from '@/types/challan';

export const challanApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // Get pending BPOs (without challan or not dispatched)
    getPendingBPOs: builder.query<PendingBPO[], void>({
      query: () => ({
        url: '/challans/pending-bpos',
        method: 'GET',
      }),
      providesTags: ['Challan'],
    }),

    // Get dispatch summary
    getDispatchSummary: builder.query<DispatchSummary, void>({
      query: () => ({
        url: '/challans/dispatch-summary',
        method: 'GET',
      }),
      providesTags: ['Challan'],
    }),

    // Get all challans with filters
    getAllChallans: builder.query<
      PaginatedResponse<Challan> | Challan[],
      GetChallansQueryParams
    >({
      query: (params) => ({
        url: '/challans',
        method: 'GET',
        params: {
          page: params.page || 1,
          limit: params.limit || 20,
          status: params.status,
          search: params.search,
          startDate: params.startDate,
          endDate: params.endDate,
          sortBy: params.sortBy,
          sortOrder: params.sortOrder,
        },
      }),
      providesTags: ['Challan'],
    }),

    // Get challan by ID
    getChallanById: builder.query<Challan, string>({
      query: (id) => ({
        url: `/challans/${id}`,
        method: 'GET',
      }),
      providesTags: (result, error, id) => [{ type: 'Challan', id }],
    }),

    // Get challans by BPO ID
    getChallansByBPOId: builder.query<Challan[], string>({
      query: (bpoId) => ({
        url: `/challans/bpo/${bpoId}/challans`,
        method: 'GET',
      }),
      providesTags: ['Challan'],
    }),

    // Create challan
    createChallan: builder.mutation<Challan, CreateChallanDto>({
      query: (challanData) => ({
        url: '/challans',
        method: 'POST',
        body: challanData,
      }),
      invalidatesTags: ['Challan', 'Inventory', 'Quotation', 'Bill', 'Statistics'],
    }),

    // Mark BPO as dispatched (creates challan automatically)
    markAsDispatched: builder.mutation<Challan, DispatchBPODto>({
      query: (dispatchData) => ({
        url: '/challans/dispatch-bpo',
        method: 'POST',
        body: dispatchData,
      }),
      invalidatesTags: ['Challan', 'Inventory', 'Quotation', 'Bill', 'Statistics'],
    }),

    // Update challan status
    updateChallanStatus: builder.mutation<
      ApiResponse<Challan>,
      { id: string; data: UpdateChallanStatusDto }
    >({
      query: ({ id, data }) => ({
        url: `/challans/${id}/status`,
        method: 'PUT',
        body: data,
      }),
      invalidatesTags: ['Challan', 'Inventory', 'Quotation', 'Bill', 'Statistics'],
    }),

    updateChallan: builder.mutation<Challan, { id: string; data: UpdateChallanDto }>({
      query: ({ id, data }) => ({
        url: `/challans/${id}`,
        method: 'PUT',
        body: data,
      }),
      invalidatesTags: ['Challan'],
    }),

    // Get BPO details by ID
    getBPODetails: builder.query<BpoSummary, string>({
      query: (bpoId) => ({
        url: `/challans/bpo/${bpoId}/details`,
        method: 'GET',
      }),
      providesTags: ['Challan'],
    }),

    // Check inventory availability for BPO
    checkInventoryAvailability: builder.query<
      ApiResponse<{
        isAvailable: boolean;
        missingItems: Array<{
          inventoryId: string;
          productName: string;
          required: number;
          available: number;
          shortfall: number;
        }>;
      }>,
      string
    >({
      query: (bpoId) => ({
        url: `/challans/bpo/${bpoId}/check-inventory`,
        method: 'GET',
      }),
      providesTags: ['Challan'],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetPendingBPOsQuery,
  useGetDispatchSummaryQuery,
  useGetAllChallansQuery,
  useGetChallanByIdQuery,
  useGetChallansByBPOIdQuery,
  useCreateChallanMutation,
  useMarkAsDispatchedMutation,
  useUpdateChallanStatusMutation,
  useUpdateChallanMutation,
  useGetBPODetailsQuery,
  useCheckInventoryAvailabilityQuery,
  
  // Hook exports for manual cache updates
  endpoints: {
    getPendingBPOs,
    getDispatchSummary,
    getAllChallans,
    getChallanById,
    getChallansByBPOId,
    createChallan,
    markAsDispatched,
    updateChallanStatus,
    updateChallan,
    getBPODetails,
    checkInventoryAvailability,
  },
} = challanApi;