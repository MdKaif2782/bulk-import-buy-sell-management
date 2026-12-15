import { baseApi } from './baseApi';

type DocumentPdf = {
  resource: 'bills' | 'challans';
  id: string;
};

export const { useFetchDocumentPdfMutation } = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    fetchDocumentPdf: builder.mutation<string, DocumentPdf>({
      query: ({ resource, id }) => ({
        url: `/${resource}/${encodeURIComponent(id)}/pdf`,
        method: 'GET',
        responseHandler: async (response: Response) => {
          if (!response.ok) return response.text();
          if (!response.headers.get('content-type')?.includes('application/pdf')) {
            throw new Error('Expected a PDF document');
          }
          return URL.createObjectURL(await response.blob());
        },
      }),
    }),
  }),
});
