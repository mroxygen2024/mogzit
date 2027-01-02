import { Button } from '../../components/ui';
import { useT } from '../../i18n';

const PDF = 'data:application/pdf;base64,';

/** The document arrives in an authorized response; it never has a shareable address. */
export function DocumentView({ dataUrl, label }: { dataUrl: string; label: string }) {
  const t = useT();
  if (!dataUrl.startsWith(PDF)) {
    return (
      <img
        src={dataUrl}
        alt={label}
        className="border-line rounded-card bg-subtle max-h-[70dvh] w-full border object-contain"
      />
    );
  }
  const open = () => {
    const bytes = Uint8Array.from(atob(dataUrl.slice(PDF.length)), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    window.open(url, '_blank', 'noopener');
    // Long enough for the new tab to load it.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };
  return (
    <Button variant="secondary" className="self-start" onClick={open}>
      {t('credential.openPdf')}
    </Button>
  );
}
