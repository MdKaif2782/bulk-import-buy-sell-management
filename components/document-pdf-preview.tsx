'use client';

import { useEffect, useState } from 'react';
import { FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useFetchDocumentPdfMutation } from '@/lib/store/api/documentPdfApi';

interface DocumentPdfPreviewProps {
  resource: 'bills' | 'challans';
  id: string;
  documentNumber: string;
}

export function DocumentPdfPreview({ resource, id, documentNumber }: DocumentPdfPreviewProps) {
  const [open, setOpen] = useState(false);
  const [fetchPdf] = useFetchDocumentPdfMutation();

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <FileText className="h-4 w-4" />
        Preview PDF
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>{documentNumber}</DialogTitle>
            <DialogDescription>Use the PDF viewer to print this document, or download a copy.</DialogDescription>
          </DialogHeader>
          {open && <PdfViewer fetchPdf={fetchPdf} resource={resource} id={id} documentNumber={documentNumber} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function PdfViewer({ fetchPdf, resource, id, documentNumber }: DocumentPdfPreviewProps & {
  fetchPdf: ReturnType<typeof useFetchDocumentPdfMutation>[0];
}) {
  const [url, setUrl] = useState<string>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const loading = !url && !error;

  useEffect(() => {
    let active = true;
    let objectUrl: string | undefined;

    fetchPdf({ resource, id }).unwrap().then((result) => {
      objectUrl = result;
      if (active) setUrl(result);
      else URL.revokeObjectURL(result);
    }).catch(() => {
      if (active) setError(true);
    });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [fetchPdf, resource, id, attempt]);

  return (
    <>
      {loading && <p role="status">Loading PDF…</p>}
      {error && <p role="alert">Unable to load the PDF.</p>}
      {url && <iframe className="h-[65vh] w-full rounded-md border" title={`PDF for ${documentNumber}`} src={url} />}
      <DialogFooter>
        {error && <Button onClick={() => { setError(false); setAttempt(attempt + 1); }}>Retry</Button>}
        {url && (
          <>
            <Button asChild variant="outline"><a href={url} target="_blank" rel="noopener noreferrer">Open PDF</a></Button>
            <Button asChild><a href={url} download={`${documentNumber}.pdf`}>Download PDF</a></Button>
          </>
        )}
      </DialogFooter>
    </>
  );
}
