import { describe, expect, it } from 'vitest';
import {
  computeBrookeSusScore,
  escapeHtml,
  generateResetToken,
  hashResetToken,
  sanitizeSpreadsheetCell,
} from './security';
import { detectAllowedUploadType } from './storage';

describe('Publish-Ready Security & SUS Utilities', () => {
  it('neutralizes CSV and Excel formula injection payloads safely', () => {
    expect(sanitizeSpreadsheetCell('=CMD|\' /C calc\'!A0')).toBe("'=CMD|' /C calc'!A0");
    expect(sanitizeSpreadsheetCell('+1+1')).toBe("'+1+1");
    expect(sanitizeSpreadsheetCell('-2*3')).toBe("'-2*3");
    expect(sanitizeSpreadsheetCell('@SUM(A1:A5)')).toBe("'@SUM(A1:A5)");
    expect(sanitizeSpreadsheetCell('RT-2026-001')).toBe('RT-2026-001');
    expect(sanitizeSpreadsheetCell(null)).toBe('');
  });

  it('escapes HTML special characters in email templates', () => {
    expect(escapeHtml('<script>alert("xss")</script> & \'test\'')).toBe(
      '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &#39;test&#39;'
    );
  });

  it('detects authentic PNG/JPEG/WebP/PDF magic bytes and rejects spoofed XSS files', () => {
    const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    const jpgBytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const webpBytes = Buffer.from('RIFF\x00\x00\x00\x00WEBP', 'binary');
    const pdfBytes = Buffer.from('%PDF-1.7\n...', 'utf8');
    const fakeHtml = Buffer.from('<html><script>alert(1)</script></html>', 'utf8');
    const fakeSvg = Buffer.from('<svg onload="alert(1)">', 'utf8');

    expect(detectAllowedUploadType(pngBytes)).toEqual({ ext: 'png', mime: 'image/png' });
    expect(detectAllowedUploadType(jpgBytes)).toEqual({ ext: 'jpg', mime: 'image/jpeg' });
    expect(detectAllowedUploadType(webpBytes)).toEqual({ ext: 'webp', mime: 'image/webp' });
    expect(detectAllowedUploadType(pdfBytes)).toEqual({ ext: 'pdf', mime: 'application/pdf' });
    expect(detectAllowedUploadType(fakeHtml)).toBeNull();
    expect(detectAllowedUploadType(fakeSvg)).toBeNull();
    expect(detectAllowedUploadType(Buffer.alloc(0))).toBeNull();
  });

  it('generates cryptographically strong reset tokens and deterministic SHA-256 hashes', () => {
    const t1 = generateResetToken();
    const t2 = generateResetToken();
    expect(t1.rawToken).toHaveLength(64);
    expect(t1.tokenHash).toHaveLength(64);
    expect(t1.rawToken).not.toBe(t1.tokenHash);
    expect(t1.rawToken).not.toBe(t2.rawToken);
    expect(hashResetToken(t1.rawToken)).toBe(t1.tokenHash);
  });

  it('computes exact Brooke (1996) SUS scores across boundary cases', () => {
    expect(computeBrookeSusScore([5, 1, 5, 1, 5, 1, 5, 1, 5, 1])).toBe(100);
    expect(computeBrookeSusScore([1, 5, 1, 5, 1, 5, 1, 5, 1, 5])).toBe(0);
    expect(computeBrookeSusScore([3, 3, 3, 3, 3, 3, 3, 3, 3, 3])).toBe(50);
    expect(computeBrookeSusScore([4, 2, 4, 2, 4, 2, 4, 2, 4, 2])).toBe(75);
    expect(() => computeBrookeSusScore([5, 1, 5])).toThrow();
    expect(() => computeBrookeSusScore([6, 1, 5, 1, 5, 1, 5, 1, 5, 1])).toThrow();
  });
});
