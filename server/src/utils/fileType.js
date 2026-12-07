/**
 * Detects the REAL type of an uploaded file from its first bytes ("magic numbers").
 * The file name and the Content-Type sent by the browser are never trusted: a renamed .html or .exe is rejected.
 * Allowed: JPEG, PNG, WebP images and PDF documents.
 */
const startsWith = (buf, bytes, offset = 0) => bytes.every((b, i) => buf[offset + i] === b)

export function detectFileType(buffer) {
  if (!buffer || buffer.length < 12) return null
  if (startsWith(buffer, [0xff, 0xd8, 0xff])) return { mime: 'image/jpeg', ext: 'jpg' }
  if (startsWith(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { mime: 'image/png', ext: 'png' }
  if (startsWith(buffer, [0x52, 0x49, 0x46, 0x46]) && startsWith(buffer, [0x57, 0x45, 0x42, 0x50], 8)) {
    return { mime: 'image/webp', ext: 'webp' } // "RIFF" .... "WEBP"
  }
  if (startsWith(buffer, [0x25, 0x50, 0x44, 0x46, 0x2d])) return { mime: 'application/pdf', ext: 'pdf' } // "%PDF-"
  return null
}