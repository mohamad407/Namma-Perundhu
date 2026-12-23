import { describe, expect, it } from 'vitest';
import { unzipSync, strFromU8 } from 'fflate';
import { buildXlsxBlob } from '../../src/lib/excel';

/** Reads the first worksheet XML and the shared strings out of the .xlsx container. */
async function readSheet(blob: Blob) {
  const files = unzipSync(new Uint8Array(await blob.arrayBuffer()));
  const sheet = strFromU8(files['xl/worksheets/sheet1.xml']);
  const strings = files['xl/sharedStrings.xml'] ? strFromU8(files['xl/sharedStrings.xml']) : '';
  return { sheet, strings, files };
}

describe('reports workbook', () => {
  it('is a real xlsx container with the expected text cells', async () => {
    const blob = await buildXlsxBlob(
      [
        { Route: 'SAMPLE route', Stop: 'SAMPLE stop A', Status: 'valid' },
        { Route: 'SAMPLE route', Stop: 'SAMPLE stop B', Status: 'removed' },
      ],
      'Reports',
    );
    const { sheet, strings, files } = await readSheet(blob);
    expect(Object.keys(files)).toContain('[Content_Types].xml');
    expect(strings).toContain('SAMPLE stop A');
    expect(strings).toContain('Stop');
    expect(sheet).toContain('<sheetData');
  });

  it('freezes the header row and applies a filter over the table', async () => {
    const blob = await buildXlsxBlob([{ Route: 'a', Stop: 'b' }], 'Reports');
    const { sheet } = await readSheet(blob);
    expect(sheet).toMatch(/<pane[^>]*ySplit="1"/);
    expect(sheet).toMatch(/<autoFilter/);
  });

  it('stores values that start with = + - or @ as text, never as formulas', async () => {
    const blob = await buildXlsxBlob([{ Route: '=HYPERLINK("http://x")', Stop: '+1+1', Status: '@cmd' }], 'Reports');
    const { sheet, strings } = await readSheet(blob);
    expect(sheet).not.toMatch(/<f[ >]/);
    expect(strings).toMatch(/<t[^>]*>=HYPERLINK\(/);
    expect(strings).toContain('+1+1');
    expect(strings).toContain('@cmd');
  });

  it('builds without throwing for an empty dataset', async () => {
    const blob = await buildXlsxBlob([], 'Reports');
    expect(blob.size).toBeGreaterThan(0);
  });

  it('truncates sheet names longer than Excel allows', async () => {
    const blob = await buildXlsxBlob([{ A: '1' }], 'x'.repeat(40));
    const { files } = await readSheet(blob);
    const wb = strFromU8(files['xl/workbook.xml']);
    const name = /name="([^"]+)"/.exec(wb)?.[1] ?? '';
    expect(name.length).toBeLessThanOrEqual(31);
  });
});
