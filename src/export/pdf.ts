import type { Arrangement } from '../types/music';
import { arrangementToText } from './text';
import { fileSlug } from './describe';

/**
 * Exporta a tablatura em PDF (A4, fonte monoespaçada).
 * jsPDF é carregado sob demanda para não pesar no carregamento inicial.
 */
export async function downloadPdf(arr: Arrangement, showChords: boolean) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 40;
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  // Courier (fonte padrão do PDF) só cobre Latin-1: remove caracteres fora dela
  const latin1 = (s: string) => s.replace(/—/g, '-').replace(/[^\x00-\xFF]/g, '');

  const lines = arrangementToText(arr, { showChords, measuresPerLine: 3 }).split('\n').map(latin1);
  const longest = Math.max(...lines.map((l) => l.length));
  // ajusta o tamanho da fonte para caber na largura útil (Courier: 0,6 em por caractere)
  const fontSize = Math.min(10, (pageW - margin * 2) / (longest * 0.6));
  const lineH = fontSize * 1.25;

  doc.setFont('courier', 'normal');
  doc.setFontSize(fontSize);

  // Mantém os blocos de tablatura (separados por linha em branco) inteiros na página
  const blocks: string[][] = [[]];
  for (const l of lines) {
    if (l === '') blocks.push([]);
    else blocks[blocks.length - 1].push(l);
  }

  let y = margin;
  blocks.forEach((block, bi) => {
    const h = block.length * lineH;
    if (y + h > pageH - margin && y > margin) {
      doc.addPage();
      y = margin;
    }
    block.forEach((line, li) => {
      if (bi === 0 && li === 0) {
        doc.setFont('courier', 'bold');
        doc.text(line, margin, y);
        doc.setFont('courier', 'normal');
      } else doc.text(line, margin, y);
      y += lineH;
    });
    y += lineH * 0.6;
  });

  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setFontSize(8);
    doc.text(`${latin1(arr.title)} - pagina ${p}/${pages}`, pageW - margin, pageH - 20, { align: 'right' });
  }
  doc.save(`${fileSlug(arr.title)}.pdf`);
}
