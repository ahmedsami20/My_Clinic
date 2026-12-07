import { createRouter, createWebHistory } from 'vue-router'
import Home from '@/views/Home.vue'
import Doctors from '@/views/Doctors.vue'
import BookAppointment from '@/views/BookAppointment.vue'
import MyAppointments from '@/views/MyAppointments.vue'
import Contact from '@/views/Contact.vue'
import Login from '@/views/Login.vue'
import Register from '@/views/Register.vue'
import DoctorDashboard from '@/views/DoctorDashboard.vue'
import AdminDashboard from '@/views/AdminDashboard.vue'
import Records from '@/views/Records.vue'
import ForgotPassword from '@/views/ForgotPassword.vue'
import ResetPassword from '@/views/ResetPassword.vue'
import NewRecord from '@/views/NewRecord.vue'
import MedicalRecord from '@/views/MedicalRecord.vue'
import { authState, homePathFor } from '@/stores/auth'

/*
 * Route meta:
 *   requiresAuth : must be logged in
 *   roles        : allowed roles (omit = any logged-in user)
 *   guestOnly    : logged-in users are sent to their home page
 */
const routes = [
  { path: '/', name: 'Home', component: Home },
  { path: '/doctors', name: 'Doctors', component: Doctors },
  // Booking is only for logged-in patients; visitors are sent to /login and come back afterwards
  {
    path: '/book/:doctorId',
    name: 'BookAppointment',
    component: BookAppointment,
    props: true,
    meta: { requiresAuth: true, roles: ['patient'], reason: 'book' }
  },
  { path: '/my-appointments', name: 'MyAppointments', component: MyAppointments, meta: { requiresAuth: true, roles: ['patient'] } },
  { path: '/contact', name: 'Contact', component: Contact },

  { path: '/login', name: 'Login', component: Login, meta: { guestOnly: true } },
  { path: '/register', name: 'Register', component: Register, meta: { guestOnly: true } },

  // Forgotten password. Open to everyone (even a logged-in person may follow a reset link from an e-mail).
  { path: '/forgot-password', name: 'ForgotPassword', component: ForgotPassword },
  { path: '/reset-password', name: 'ResetPassword', component: ResetPassword },

  { path: '/admin-login', name: 'AdminLogin', component: Login, meta: { guestOnly: true, adminOnly: true } },

  // The old doctor-only login page is replaced by the shared /login page
  { path: '/doctor-login', redirect: '/login' },

  {
    path: '/doctor-dashboard',
    name: 'DoctorDashboard',
    component: DoctorDashboard,
    meta: { requiresAuth: true, roles: ['doctor'] }
  },
  // Medical records: only the patient and their treating doctor (the admin has no access)
  { path: '/records', name: 'Records', component: Records, meta: { requiresAuth: true, roles: ['patient', 'doctor'] } },
  { path: '/records/new', name: 'NewRecord', component: NewRecord, meta: { requiresAuth: true, roles: ['doctor'] } }, // before /records/:id
  { path: '/records/:id', name: 'MedicalRecord', component: MedicalRecord, meta: { requiresAuth: true, roles: ['patient', 'doctor'] } },

  {
    path: '/admin',
    name: 'AdminDashboard',
    component: AdminDashboard,
    meta: { requiresAuth: true, roles: ['admin'], loginRoute: 'AdminLogin' }
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach((to) => {
  const loggedIn = !!authState.token && !!authState.user
  const role = authState.user?.role

  if (to.meta.guestOnly && loggedIn) {
    return homePathFor(role)
  }

  if (to.meta.requiresAuth) {
    if (!loggedIn) {
      return {
        name: to.meta.loginRoute || 'Login',
        query: { redirect: to.fullPath, ...(to.meta.reason ? { reason: to.meta.reason } : {}) }
      }
    }
    if (to.meta.roles && !to.meta.roles.includes(role)) {
      return homePathFor(role)
    }
  }
})

export default router