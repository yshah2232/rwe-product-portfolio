import { readFileSync } from 'node:fs';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { createTypesetter } from '@/lib/reportSymbols';

const file = (name: string) => new Uint8Array(readFileSync(`node_modules/dejavu-fonts-ttf/ttf/${name}`));
const loadFonts = async () => ({ regular: file('DejaVuSans.ttf'), bold: file('DejaVuSans-Bold.ttf') });
const registry = 'Dose 350-1000 \u03bcg; aspirin \u22641.3 g; eGFR \u226530';

describe('registry symbols in the report', () => {
  const setup = async (content: string, loader = loadFonts) => {
    const pdf = await PDFDocument.create();
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
    return { pdf, font, bold, type: await createTypesetter(pdf, font, bold, content, loader) };
  };

  it('keeps the registry symbols instead of printing codes', async () => {
    const { pdf, font, bold, type } = await setup(registry);
    for (const face of [font, bold]) {
      const runs = type.runs(registry, face);
      expect(runs.map((r) => r.value).join('')).toBe(registry);
      expect(runs.find((r) => r.value.includes('\u2264'))?.face).not.toBe(face);
    }
    await expect(pdf.save()).resolves.toBeInstanceOf(Uint8Array);
  });

  it('still builds with codes when the symbol font cannot load', async () => {
    const { font, type } = await setup(registry, async () => { throw new Error('offline'); });
    expect(type.runs('\u2264', font)[0].value).toBe('[U+2264]');
  });
});
