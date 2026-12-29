import type { PDFDocument, PDFFont } from 'pdf-lib';
import regularUrl from 'dejavu-fonts-ttf/ttf/DejaVuSans.ttf?url';
import boldUrl from 'dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf?url';

export interface SymbolFontBytes { regular: ArrayBuffer | Uint8Array; bold: ArrayBuffer | Uint8Array }
export interface TextRun { value: string; face: PDFFont }

export async function fetchSymbolFonts(): Promise<SymbolFontBytes> {
  const load = async (url: string) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error('Symbol font unavailable');
    return response.arrayBuffer();
  };
  const [regular, bold] = await Promise.all([load(regularUrl), load(boldUrl)]);
  return { regular, bold };
}

/**
 * The report keeps its standard fonts, which lack registry symbols such as μ and ≤.
 * Only those characters are drawn with a wider fallback font, so registry wording is
 * never transliterated. A character neither font holds prints as its code point.
 */
export async function createTypesetter(
  pdf: PDFDocument, font: PDFFont, bold: PDFFont, content: string,
  loadFonts: () => Promise<SymbolFontBytes> = fetchSymbolFonts,
) {
  const cache = new Map<string, boolean>();
  const standard = (char: string) => {
    let ok = cache.get(char);
    if (ok === undefined) {
      try { font.encodeText(char); ok = true; } catch { ok = false; }
      cache.set(char, ok);
    }
    return ok;
  };
  let fallback: { regular: PDFFont; bold: PDFFont; regularSet: Set<number>; boldSet: Set<number> } | undefined;
  // Fonts are downloaded only when the loaded records actually need them.
  if (Array.from(new Set(content)).some((char) => !/\s/.test(char) && !standard(char))) {
    try {
      const [bytes, fontkit] = await Promise.all([loadFonts(), import('@pdf-lib/fontkit')]);
      pdf.registerFontkit(fontkit.default);
      const regular = await pdf.embedFont(bytes.regular, { subset: true });
      const heavy = await pdf.embedFont(bytes.bold, { subset: true });
      fallback = { regular, bold: heavy, regularSet: new Set(regular.getCharacterSet()), boldSet: new Set(heavy.getCharacterSet()) };
    } catch { /* The report still downloads, with code points in place of the symbols. */ }
  }
  const runs = (value: string, face: PDFFont): TextRun[] => {
    const result: TextRun[] = [];
    for (const char of value) {
      let out = char;
      let used = face;
      if (!standard(char)) {
        const code = char.codePointAt(0) ?? 0;
        const isBold = face === bold;
        if (/\s/.test(char)) out = ' ';
        else if (fallback && (isBold ? fallback.boldSet : fallback.regularSet).has(code)) used = isBold ? fallback.bold : fallback.regular;
        else out = `[U+${code.toString(16).toUpperCase()}]`;
      }
      const last = result[result.length - 1];
      if (last?.face === used) last.value += out;
      else result.push({ value: out, face: used });
    }
    return result;
  };
  const width = (value: string, size: number, face: PDFFont) =>
    runs(value, face).reduce((sum, run) => sum + run.face.widthOfTextAtSize(run.value, size), 0);
  return { runs, width };
}
