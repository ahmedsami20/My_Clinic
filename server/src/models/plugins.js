/**
 * Makes every model's JSON look like what the Vue app expects:
 * `_id` -> `id`, no `__v`, and no secrets. Extra keys to hide can be passed per model.
 */
export function cleanJSON(schema, { hide = [], rename = {} } = {}) {
  schema.set('toJSON', {
    virtuals: false,
    versionKey: false,
    transform(doc, ret) {
      ret.id = String(ret._id)
      delete ret._id
      for (const [from, to] of Object.entries(rename)) {
        if (ret[from] !== undefined) {
          ret[to] = String(ret[from])
          delete ret[from]
        }
      }
      for (const key of hide) delete ret[key]
      return ret
    }
  })
}