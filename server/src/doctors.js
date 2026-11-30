/** Where the chat bot gets the doctors it may recommend: active doctors only. */
import { Doctor } from './models/index.js'

export async function getActiveDoctors() {
  const list = await Doctor.find({ status: 'active' }).select('name nameEn specialty location locationEn price').lean()
  return list.map((d) => ({
    id: String(d._id),
    name: d.name,
    nameEn: d.nameEn,
    specialty: d.specialty,
    location: d.location,
    locationEn: d.locationEn,
    price: d.price
  }))
}