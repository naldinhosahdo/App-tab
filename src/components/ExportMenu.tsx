import { useState } from 'react';
import { fileSlug } from '../export/describe';
import { downloadBlob } from '../export/download';
import { arrangementToText } from '../export/text';
import type { Arrangement } from '../types/music';

export function ExportMenu({ arrangement, showChords }: { arrangement: Arrangement; showChords: boolean }) {
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const text = () => arrangementToText(arrangement, { showChords });

  const downloadTxt = () =>
    downloadBlob(new Blob([text()], { type: 'text/plain;charset=utf-8' }), `${fileSlug(arrangement.title)}.txt`);

  const downloadPdfFile = async () => {
    setBusy(true);
    try {
      const { downloadPdf } = await import('../export/pdf');
      await downloadPdf(arrangement, showChords);
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    await navigator.clipboard.writeText(text());
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="export">
      <button className="btn" onClick={downloadTxt}>
        ⬇ Texto (.txt)
      </button>
      <button className="btn" onClick={downloadPdfFile} disabled={busy}>
        {busy ? <span className="spinner" /> : '⬇'} PDF
      </button>
      <button className="btn btn--ghost" onClick={copy}>
        {copied ? '✓ Copiado' : '⧉ Copiar'}
      </button>
    </div>
  );
}
