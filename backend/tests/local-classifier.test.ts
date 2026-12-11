import { describe, expect, it } from 'vitest';
import zlib from 'zlib';
import { LocalClassifierProvider, classifierModelPresent, extractPdfText } from '../src/services/ai/localClassifierProvider.js';
import { ProviderError } from '../src/services/ai/types.js';

// Unit tests for the local deep-learning classifier provider: no model files are installed in the test
// environment, so the provider must honestly report NOT_CONFIGURED, and its PDF text-layer extraction is
// checked against hand-built PDFs (one plain, one FlateDecode-compressed).

function pdfWithText(text: string, compress: boolean): Buffer {
  const stream = `BT /F1 12 Tf 72 720 Td (${text}) Tj ET`;
  const body = compress ? zlib.deflateSync(Buffer.from(stream, 'latin1')) : Buffer.from(stream, 'latin1');
  const filter = compress ? ' /Filter /FlateDecode' : '';
  const pdf = Buffer.concat([
    Buffer.from(`%PDF-1.4\n1 0 obj\n<< /Length ${body.length}${filter} >>\nstream\n`, 'latin1'),
    body,
    Buffer.from('\nendstream\nendobj\ntrailer\n<<>>\n%%EOF\n', 'latin1'),
  ]);
  return pdf;
}

describe('local classifier provider', () => {
  it('extracts the text layer from a plain PDF', () => {
    expect(extractPdfText(pdfWithText('Laboratory Report Hemoglobin', false))).toContain('Laboratory Report Hemoglobin');
  });

  it('extracts the text layer from a FlateDecode-compressed PDF', () => {
    expect(extractPdfText(pdfWithText('Prescription Metformin twice daily', true))).toContain('Prescription Metformin');
  });

  it('reports not-configured when the model folder is absent', () => {
    expect(classifierModelPresent('/nonexistent/path/xyz')).toBe(false);
    const provider = new LocalClassifierProvider();
    expect(provider.name).toBe('local');
    // In the test environment models/classifier is not installed, so it must not claim to be ready.
    expect(provider.isConfigured()).toBe(false);
  });

  it('refuses to analyse when not configured instead of guessing', async () => {
    const provider = new LocalClassifierProvider();
    await expect(provider.analyze({ buffer: pdfWithText('Anything', false), mimeType: 'application/pdf' })).rejects.toBeInstanceOf(ProviderError);
  });
});
