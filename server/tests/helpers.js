/**
 * Each test file gets its OWN throwaway database (node runs the files in parallel):
 *   TEST_MONGODB_URI=mongodb://127.0.0.1:27017/clinic_test  ->  clinic_auth_test, clinic_doctors_test, ...
 * The base name must end with "_test" so these tests can never touch real data.
 */
export function testDbUri(suffix) {
  const uri = process.env.TEST_MONGODB_URI || ''
  const m = uri.match(/^(.*\/)([^/?]+)(\?.*)?$/)
  if (!m || !m[2].endsWith('_test')) {
    console.error('Set TEST_MONGODB_URI to a database whose name ends with "_test" (e.g. mongodb://127.0.0.1:27017/clinic_test)')
    process.exit(1)
  }
  return `${m[1]}${m[2].slice(0, -'_test'.length)}_${suffix}_test${m[3] || ''}`
}