export default {
  // Navigation
  nav: {
    home: 'Home',
    doctors: 'Doctors',
    myAppointments: 'My Appointments',
    contact: 'Contact',
    doctorLogin: 'Doctor Login',
    logout: 'Logout'
  },

  // Common
  common: {
    search: 'Search',
    filter: 'Filter',
    all: 'All',
    next: 'Next',
    previous: 'Previous',
    close: 'Close',
    cancel: 'Cancel',
    confirm: 'Confirm',
    save: 'Save',
    edit: 'Edit',
    delete: 'Delete',
    view: 'View',
    loading: 'Loading...',
    submit: 'Submit',
    name: 'Name',
    email: 'Email',
    phone: 'Phone',
    date: 'Date',
    time: 'Time',
    status: 'Status',
    actions: 'Actions',
    notes: 'Notes',
    required: 'Required',
    optional: 'Optional'
  },

  // Home Page
  home: {
    welcome: 'Welcome to My Clinic',
    subtitle: 'Book your appointment with the best doctors in Egypt easily',
    searchPlaceholder: 'Search for doctor or specialty...',
    features: {
      quickBooking: {
        title: 'Quick Booking',
        description: 'Book your appointment in seconds'
      },
      certifiedDoctors: {
        title: 'Certified Doctors',
        description: 'All our doctors are licensed and certified'
      },
      easyToUse: {
        title: 'Easy to Use',
        description: 'User-friendly and mobile-responsive interface'
      }
    },
    popularSpecialties: 'Most Popular Specialties',
    stats: {
      doctors: 'Registered Doctor',
      appointments: 'Appointments Booked',
      patients: 'Satisfied Patient',
      specialties: 'Medical Specialty'
    }
  },

  // Doctors Page
  doctors: {
    title: 'Doctors',
    searchPlaceholder: 'Search for doctor...',
    resultsFound: 'Found {count} doctors',
    noResults: {
      title: 'No Results Found',
      message: 'Try searching with different keywords or select a different specialty'
    },
    bookAppointment: 'Book Appointment',
    experience: 'years experience',
    availableToday: 'Available slots today:',
    egp: 'EGP'
  },

  // Specialties
  specialties: {
    'طب عام': 'General Medicine',
    'أطفال': 'Pediatrics',
    'أسنان': 'Dentistry',
    'جلدية': 'Dermatology',
    'عيون': 'Ophthalmology',
    'قلب': 'Cardiology',
    'عظام': 'Orthopedics',
    'نساء وولادة': 'Obstetrics & Gynecology'
  },

  // Booking Page
  booking: {
    title: 'Book Appointment',
    patientInfo: 'Patient Information',
    fullName: 'Full Name',
    appointmentDate: 'Appointment Date',
    appointmentTime: 'Appointment Time',
    additionalNotes: 'Additional Notes',
    notesPlaceholder: 'Write any notes or symptoms you want to tell the doctor...',
    bookingSummary: 'Booking Summary',
    doctor: 'Doctor',
    specialty: 'Specialty',
    fees: 'Fees',
    confirmBooking: 'Confirm Booking',
    booking: 'Booking...',
    success: {
      title: 'Booking Successful!',
      message: 'Your appointment has been booked successfully!',
      bookingNumber: 'Booking Number',
      confirmationMessage: 'A confirmation message will be sent to your registered phone and email'
    }
  },

  // My Appointments
  myAppointments: {
    title: 'My Appointments',
    subtitle: 'Manage all your medical appointments',
    
    edit: 'Edit',
    delete: 'Delete',
    editTitle: 'Edit appointment',
    doctorUnavailable: 'The doctor is no longer available; you can only edit contact details and notes',
    updated: 'Appointment updated successfully',
    deleted: 'Appointment deleted',
  
  deleteConfirm: {
    title: 'Confirm deletion',
    message: 'This appointment will be permanently deleted and the time slot freed for other patients. Are you sure?',
    confirm: 'Yes, delete appointment'
  },
  errors: {
    NOT_EDITABLE: 'This appointment cannot be edited (it must be confirmed and more than 24 hours away)',
    NOT_DELETABLE: 'This appointment cannot be deleted',
    NOT_FOUND: 'Appointment not found',
    FORBIDDEN: 'You are not allowed to do this',
    UNAUTHORIZED: 'Your session expired, please log in again'
  },

    filters: {
      all: 'All',
      upcoming: 'Upcoming',
      past: 'Past'
    },
    noAppointments: {
      title: 'No Appointments',
      message: 'You haven\'t booked any appointments yet',
      bookNew: 'Book New Appointment'
    },
    bookingId: 'Booking ID',
    cancelAppointment: 'Cancel',
    reschedule: 'Reschedule',
    viewDetails: 'Details',
    cancelConfirm: {
      title: 'Confirm Cancellation',
      message: 'Are you sure you want to cancel this appointment?',
      reason: 'Cancellation Reason (Optional)',
      reasonPlaceholder: 'Enter cancellation reason...',
      confirmCancel: 'Cancel Appointment',
      cancelAction: 'Cancel Action'
    },
    appointmentDetails: 'Appointment Details',
    patientName: 'Patient Name',
    createdAt: 'Booking Date',
    additionalNotes: 'Additional Notes'
  },

  // Contact Page
  contact: {
    title: 'Contact Us',
    subtitle: 'We\'re here to help you, contact us anytime',
    contactInfo: 'Contact Information',
    address: 'Address',
    addressText: 'Tahrir Street, Downtown\nCairo, Egypt',
    workingHours: 'Working Hours',
    workingHoursText: 'Sunday - Thursday: 8:00 AM - 8:00 PM\nFriday - Saturday: 10:00 AM - 6:00 PM',
    followUs: 'Follow Us',
    sendMessage: 'Send us a message',
    inquiryType: 'Inquiry Type',
    inquiryTypes: {
      booking: 'Booking Issue',
      technical: 'Technical Issue',
      complaint: 'Complaint',
      suggestion: 'Suggestion',
      general: 'General Inquiry'
    },
    message: 'Message',
    messagePlaceholder: 'Write your message here...',
    sending: 'Sending...',
    sendMessage: 'Send Message',
    successMessage: 'Your message has been sent successfully! We will contact you soon.',
    errorMessage: 'An error occurred while sending the message. Please try again.',
    faq: {
      title: 'Frequently Asked Questions',
      q1: 'How can I book an appointment?',
      a1: 'You can book an appointment by going to the "Doctors" page and selecting the appropriate doctor, then clicking "Book Appointment" and filling out the required information.',
      q2: 'Can I cancel or reschedule my appointment?',
      a2: 'Yes, you can cancel or reschedule your appointment through the "My Appointments" page, provided the appointment is at least 24 hours away.',
      q3: 'What are the consultation fees?',
      a3: 'Consultation fees vary by specialty and doctor. You can see the fees on each doctor\'s details page before booking.',
      q4: 'Can I pay online?',
      a4: 'Currently payment is made at the clinic, but we will soon provide online payment for more convenience.',
      q5: 'What if I\'m late for my appointment?',
      a5: 'In case of delay, please call the clinic immediately. The appointment may be rescheduled based on the doctor\'s schedule and availability.'
    }
  },

  // Doctor Login
  doctorLogin: {
    title: 'Doctor Login',
    subtitle: 'Login to access your dashboard',
    password: 'Password',
    rememberMe: 'Remember Me',
    login: 'Login',
    loggingIn: 'Logging in...',
    forgotPassword: 'Forgot Password?',
    demoCredentials: 'Demo credentials for login:',
    useDemoCredentials: 'Use Demo Credentials',
    resetPassword: {
      title: 'Reset Password',
      message: 'Enter your email and we\'ll send you a reset link',
      send: 'Send',
      success: 'Password reset link has been sent to your email'
    }
  },

  // Doctor Dashboard
  doctorDashboard: {
    title: 'Doctor Dashboard',
    welcome: 'Welcome',
    stats: {
      todayAppointments: 'Today\'s Appointments',
      upcomingAppointments: 'Upcoming Appointments',
      totalPatients: 'Total Patients',
      rating: 'Rating'
    },
    tabs: {
      today: 'Today\'s Appointments',
      upcoming: 'Upcoming Appointments',
      history: 'Patient History',
      profile: 'Profile'
    },
    todayAppointments: 'Today\'s Appointments',
    noTodayAppointments: 'No appointments today',
    upcomingAppointments: 'Upcoming Appointments',
    noUpcomingAppointments: 'No upcoming appointments',
    patientHistory: 'Patient History',
    patientName: 'Patient Name',
    viewDetails: 'View Details',
    markComplete: 'Mark Complete',
    markNoShow: 'Mark No Show',
    profile: 'Profile',
    updateProfile: 'Update Profile',
    saveChanges: 'Save Changes',
    profileUpdated: 'Changes saved successfully',
    patientDetails: 'Patient Details',
    patientInfo: 'Patient Information',
    appointmentInfo: 'Appointment Information',
    patientNotes: 'Patient Notes',

    pendingApproval: 'Your profile is under review. Patients cannot see it or book with you until the admin approves it.',
    
    errors: {
      INVALID_TRANSITION: 'The status of this appointment cannot be changed',
      TOO_EARLY: 'The result cannot be recorded before the appointment day',
      NOT_FOUND: 'Appointment not found'
    }
  },

  // Status
  status: {
    مؤكد: 'Confirmed',
    'في الانتظار': 'Waiting',
    ملغي: 'Cancelled',
    مكتمل: 'Completed',
    'لم يحضر': 'No Show'
  },

  // Footer
  footer: {
    description: 'The most advanced medical appointment booking system in Egypt',
    quickLinks: 'Quick Links',
    contactUs: 'Contact Us',
    rightsReserved: 'All rights reserved.'
  },

  // Validation Messages
  validation: {
    required: 'This field is required',
    email: 'Invalid email address',
    phone: 'Invalid phone number',
    minLength: 'Must be at least {min} characters',
    futureDate: 'Must select a future date',
    invalidCredentials: 'Invalid email or password'
  },

  // Theme
  theme: {
    light: 'Light Mode',
    dark: 'Dark Mode'
  },

  // Language
  language: {
    arabic: 'العربية',
    english: 'English'
  },

  // Reminders
  reminder: {
    title: 'Appointment Reminder',
    message: 'You have an appointment with {doctorName} on {date} at {time}',
    ok: 'OK'
  },

  auth: {
    login: 'Login',
    register: 'Sign up',
    registerPatient: 'Register as patient',
    registerDoctor: 'Register as doctor',
    dashboard: 'Dashboard',
    roles: { patient: 'Patient', doctor: 'Doctor', admin: 'Admin' },

    loginTitle: 'Login',
    loginSubtitle: 'Enter your details to continue',
    password: 'Password',
    confirmPassword: 'Confirm password',
    rememberMe: 'Remember me',
    loggingIn: 'Logging in...',
    noAccount: "Don't have an account?",
    haveAccount: 'Already have an account?',

    registerTitle: 'Create a new account',
    registerSubtitle: 'Choose your account type and fill in your details',
    iAmPatient: "I'm a patient",
    iAmDoctor: "I'm a doctor",
    fullName: 'Full name',
    specialty: 'Specialty',
    chooseSpecialty: 'Choose specialty',
    licenseNumber: 'Medical license number',
    yearsExperience: 'Years of experience',
    consultationPrice: 'Consultation fee (EGP)',
    createAccount: 'Create account',
    creatingAccount: 'Creating account...',
    passwordMismatch: 'Passwords do not match',

    devAccounts: 'Demo accounts (development only)',
    demoDoctor: 'Login as doctor',
    demoPatient: 'Login as patient',
    
    loginToBook: 'Login to book',
    loginToBookNotice: 'Please log in or create a patient account to book an appointment',
    patientsOnly: 'Booking is available for patient accounts only',

    sessionExpired: 'Your session expired, please log in again',
    passwordTooLong: 'The password is too long',

    adminLogin: 'Admin Login',

    errors: {
      INVALID_CREDENTIALS: 'Incorrect email or password',
      EMAIL_EXISTS: 'This email is already registered',
      INVALID_ROLE: 'Invalid account type',
      REQUEST_FAILED: 'Something went wrong, please try again',

      NETWORK_ERROR: 'Cannot reach the server, check your connection and try again',
      TIMEOUT: 'The request took too long, please try again',
      VALIDATION_ERROR: 'Some data is not valid, please check the fields and try again',
      RATE_LIMITED: 'Too many attempts, please wait a moment and try again',
      NOT_FOUND: 'The requested item was not found',
      FORBIDDEN: 'You are not allowed to do this',
      UNAUTHORIZED: 'You need to log in',
      INTERNAL_ERROR: 'A server error occurred, please try later',
    }
  },

  admin: {
    title: 'Admin Dashboard',
    welcome: 'Welcome,',
    doctorsManagement: 'Doctors management',
    addDoctor: 'Add doctor',
    editDoctor: 'Edit doctor',
    searchPlaceholder: 'Search by name, specialty or clinic...',
    filterAll: 'All statuses',
    noDoctors: 'No matching doctors',
    approve: 'Approve doctor',
    stats: { total: 'Total doctors', active: 'Approved doctors', pending: 'Pending approval', specialties: 'Specialties' },
    status: { active: 'Approved', pending: 'Pending' },
    form: {
      nameAr: 'Name (Arabic)',
      nameEn: 'Name (English)',
      specialty: 'Specialty',
      status: 'Status',
      location: 'Clinic / Hospital',
      locationAr: 'Clinic / Hospital (Arabic)',
      locationEn: 'Clinic / Hospital (English)',
      years: 'Years of experience',
      price: 'Consultation fee (EGP)',
      slots: 'Available time slots',
      slotsHint: 'Separate slots with commas, e.g. 09:00, 10:30, 02:00',
      image: 'Doctor image URL (optional)',
      license: 'License number'
    },
    savedCreate: 'Doctor added successfully',
    savedEdit: 'Changes saved',
    approved: '{name} was approved and is now visible to patients',
    deleted: 'Doctor deleted',
    confirmDeleteTitle: 'Confirm deletion',
    confirmDelete: 'Are you sure you want to delete {name}? This cannot be undone.',

    hasAppointments: 'This doctor has {count} upcoming appointment(s). Deleting will cancel them and delete the doctor account.',
    deleteAndCancel: 'Delete and cancel appointments',
    deletedCancelled: 'Doctor deleted and {count} appointment(s) cancelled',

    errors: {
      NOT_FOUND: 'Doctor not found',
      BAD_SLOTS: 'Invalid time format, use 09:00',
      DUPLICATE_SLOTS: 'Duplicate time slot'
    }
  },

  chat: {
    title: 'Smart assistant',
    subtitle: 'Booking help and general health tips',
    open: 'Open chat',
    close: 'Close',
    clear: 'New conversation',
    placeholder: 'Type your question...',
    send: 'Send',
    greeting: "Hi! I'm the smart assistant. I can help you choose a doctor, book an appointment and share general health tips. How can I help?",
    quick: {
      book: 'I want to book an appointment',
      headache: 'I have a headache',
      how: 'How do I book?',
      tips: 'Tips to prevent colds'
    },
    disclaimer: 'The assistant does not replace a doctor and gives no diagnosis or prescriptions.',
    retry: 'Retry',
    book: 'Book',
    currency: 'EGP',
    loginHint: 'You need to log in to complete the booking.',
    emergencyNote: 'In an emergency call an ambulance (123) or go to the nearest hospital immediately.',
    errors: {
      CHAT_UNAVAILABLE: 'The assistant is unavailable right now, please try again shortly.',
      RATE_LIMITED: 'You sent many messages, please wait a minute and try again.',
      BAD_REQUEST: "I couldn't understand that message, please rephrase it."
    },
    // Demo mode without AI (when no server is configured)
    local: {
      suggest: 'Based on what you said, the "{specialty}" specialty may suit you. This is not a diagnosis. These doctors are available for booking:',
      noDoctors: 'The "{specialty}" specialty may suit you, but there are no available doctors in it right now.',
      askSpecialty: 'Happy to help! Which specialty or symptoms are you looking for? e.g. dental, eyes, heart, skin, bones, children.',
      demo: 'The smart assistant is not enabled yet (demo mode). I can help you pick a specialty and a doctor, e.g. type: "I need a dentist".'
    }
  }
}
