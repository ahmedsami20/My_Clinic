/**
 * A display-only file name. It is cleaned (no folders, no control characters, limited length) and is NEVER used to
 * build a path on disk: files are stored under a random id.
 */
export function safeDisplayName(rawName, extension) {
  // browsers send the name as UTF-8 bytes but the multipart parser reads them as latin1: restore Arabic names
  let name = Buffer.from(String(rawName ?? ''), 'latin1').toString('utf8')
  if (name.includes('\uFFFD')) name = String(rawName ?? '') // not valid UTF-8 after all: keep as received

  name = name
    .split(/[\\/]/)
    .pop() // drop any folder part: "../../x.png" -> "x.png"
    .replace(/[\u0000-\u001f\u007f<>:"|?*]/g, '') // control and troublesome characters
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+/, '') // no hidden / dot-only names

  if (!name) name = `file.${extension}`
  if (name.length > 100) {
    const dot = name.lastIndexOf('.')
    const ext = dot > 0 && name.length - dot <= 8 ? name.slice(dot) : ''
    name = name.slice(0, 100 - ext.length) + ext
  }
  return name
}

/** Content-Disposition value with a safe ASCII fallback and the real (UTF-8) name for modern browsers. */
export function contentDisposition(type, name) {
  const ascii = name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_')
  return `${type}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`
}