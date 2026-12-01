export default {
  // Navigation
  nav: {
    home: 'الرئيسية',
    doctors: 'الأطباء',
    myAppointments: 'مواعيدي',
    contact: 'اتصل بنا',
    doctorLogin: 'دخول الأطباء',
    logout: 'تسجيل الخروج'
  },

  // Common
  common: {
    search: 'بحث',
    filter: 'فلتر',
    all: 'الكل',
    next: 'التالي',
    previous: 'السابق',
    close: 'إغلاق',
    cancel: 'إلغاء',
    confirm: 'تأكيد',
    save: 'حفظ',
    edit: 'تعديل',
    delete: 'حذف',
    view: 'عرض',
    loading: 'جاري التحميل...',
    submit: 'إرسال',
    name: 'الاسم',
    email: 'البريد الإلكتروني',
    phone: 'رقم الهاتف',
    date: 'التاريخ',
    time: 'الوقت',
    status: 'الحالة',
    actions: 'الإجراءات',
    notes: 'ملاحظات',
    required: 'مطلوب',
    optional: 'اختياري'
  },

  // Home Page
  home: {
    welcome: 'مرحباً بك في عيادتي',
    subtitle: 'احجز موعدك مع أفضل الأطباء في مصر بكل سهولة',
    searchPlaceholder: 'ابحث عن طبيب أو تخصص...',
    features: {
      quickBooking: {
        title: 'حجز سريع',
        description: 'احجز موعدك في ثوانٍ معدودة'
      },
      certifiedDoctors: {
        title: 'أطباء معتمدون',
        description: 'جميع أطبائنا مُرخصون ومعتمدون'
      },
      easyToUse: {
        title: 'سهولة الاستخدام',
        description: 'واجهة سهلة ومتوافقة مع الهواتف'
      }
    },
    popularSpecialties: 'التخصصات الأكثر طلباً',
    stats: {
      doctors: 'طبيب مُسجل',
      appointments: 'موعد تم حجزه',
      patients: 'مريض راضي',
      specialties: 'تخصص طبي'
    }
  },

  // Doctors Page
  doctors: {
    title: 'الأطباء',
    searchPlaceholder: 'ابحث عن طبيب...',
    resultsFound: 'تم العثور على {count} طبيب',
    noResults: {
      title: 'لا توجد نتائج',
      message: 'جرب البحث بكلمات أخرى أو اختر تخصص مختلف'
    },
    bookAppointment: 'احجز موعد',
    experience: 'سنة خبرة | سنوات خبرة',
    availableToday: 'المواعيد المتاحة اليوم:',
    egp: 'جنيه'
  },

  // Specialties
  specialties: {
    'طب عام': 'طب عام',
    'أطفال': 'أطفال',
    'أسنان': 'أسنان',
    'جلدية': 'جلدية',
    'عيون': 'عيون',
    'قلب': 'قلب',
    'عظام': 'عظام',
    'نساء وولادة': 'نساء وولادة'
  },

  // Booking Page
  booking: {
    title: 'حجز موعد',
    patientInfo: 'معلومات المريض',
    fullName: 'الاسم الكامل',
    appointmentDate: 'تاريخ الموعد',
    appointmentTime: 'توقيت الموعد',
    additionalNotes: 'ملاحظات إضافية',
    notesPlaceholder: 'اكتب أي ملاحظات أو أعراض تريد إخبار الطبيب بها...',
    bookingSummary: 'ملخص الحجز',
    doctor: 'الطبيب',
    specialty: 'التخصص',
    fees: 'الرسوم',
    confirmBooking: 'تأكيد الحجز',
    booking: 'جاري الحجز...',
    success: {
      title: 'تم الحجز بنجاح!',
      message: 'تم حجز موعدك بنجاح!',
      bookingNumber: 'رقم الحجز',
      confirmationMessage: 'سيتم إرسال رسالة تأكيد على رقم الهاتف والبريد الإلكتروني المُسجل'
    }
  },

  // My Appointments
  myAppointments: {
    title: 'مواعيدي',
    subtitle: 'إدارة جميع مواعيدك الطبية',

    edit: 'تعديل',
    delete: 'حذف',
    editTitle: 'تعديل الموعد',
    doctorUnavailable: 'لم يعد الطبيب متاحًا، يمكنك تعديل بيانات التواصل والملاحظات فقط',
    updated: 'تم تعديل الموعد بنجاح',
    deleted: 'تم حذف الموعد',
    
  errors: {
    NOT_EDITABLE: 'لا يمكن تعديل هذا الموعد (يجب أن يكون مؤكدًا وقبل موعده بأكثر من 24 ساعة)',
    NOT_DELETABLE: 'لا يمكن حذف هذا الموعد',
    NOT_FOUND: 'الموعد غير موجود',
    FORBIDDEN: 'ليس لديك صلاحية لهذا الإجراء',
    UNAUTHORIZED: 'انتهت الجلسة، سجّل الدخول من جديد'
  },

  deleteConfirm: {
    title: 'تأكيد حذف الموعد',
    message: 'هل أنت متأكد أنك تريد حذف هذا الموعد؟',
    confirm: 'حذف الموعد',
    cancel: 'إلغاء'
    },

    filters: {
      all: 'الكل',
      upcoming: 'القادمة',
      past: 'السابقة'
    },
    noAppointments: {
      title: 'لا توجد مواعيد',
      message: 'لم تقم بحجز أي موعد بعد',
      bookNew: 'احجز موعد جديد'
    },
    bookingId: 'رقم الحجز',
    cancelAppointment: 'إلغاء',
    reschedule: 'تعديل',
    viewDetails: 'التفاصيل',
    cancelConfirm: {
      title: 'تأكيد الإلغاء',
      message: 'هل أنت متأكد من إلغاء هذا الموعد؟',
      reason: 'سبب الإلغاء (اختياري)',
      reasonPlaceholder: 'أدخل سبب الإلغاء...',
      confirmCancel: 'إلغاء الموعد',
      cancelAction: 'إلغاء العملية'
    },
    appointmentDetails: 'تفاصيل الموعد',
    patientName: 'اسم المريض',
    createdAt: 'تاريخ الحجز',
    additionalNotes: 'ملاحظات إضافية'
  },

  // Contact Page
  contact: {
    title: 'اتصل بنا',
    subtitle: 'نحن هنا لمساعدتك، تواصل معنا في أي وقت',
    contactInfo: 'معلومات التواصل',
    address: 'العنوان',
    addressText: 'شارع التحرير، وسط البلد\nالقاهرة، مصر',
    workingHours: 'مواعيد العمل',
    workingHoursText: 'الأحد - الخميس: 8:00 ص - 8:00 م\nالجمعة - السبت: 10:00 ص - 6:00 م',
    followUs: 'تابعنا على',
    sendMessage: 'أرسل لنا رسالة',
    inquiryType: 'نوع الاستفسار',
    inquiryTypes: {
      booking: 'مشكلة في الحجز',
      technical: 'مشكلة تقنية',
      complaint: 'شكوى',
      suggestion: 'اقتراح',
      general: 'استفسار عام'
    },
    message: 'الرسالة',
    messagePlaceholder: 'اكتب رسالتك هنا...',
    sending: 'جاري الإرسال...',
    sendMessage: 'إرسال الرسالة',
    successMessage: 'تم إرسال رسالتك بنجاح! سنتواصل معك قريباً.',
    errorMessage: 'حدث خطأ أثناء إرسال الرسالة. يرجى المحاولة مرة أخرى.',
    faq: {
      title: 'الأسئلة الشائعة',
      q1: 'كيف يمكنني حجز موعد؟',
      a1: 'يمكنك حجز موعد من خلال الذهاب إلى صفحة "الأطباء" واختيار الطبيب المناسب، ثم النقر على "احجز موعد" وملء البيانات المطلوبة.',
      q2: 'هل يمكنني إلغاء أو تعديل موعدي؟',
      a2: 'نعم، يمكنك إلغاء أو تعديل موعدك من خلال صفحة "مواعيدي" بشرط أن يكون الموعد قبل 24 ساعة على الأقل من الوقت المحدد.',
      q3: 'ما هي رسوم الكشف؟',
      a3: 'تختلف رسوم الكشف حسب التخصص والطبيب. يمكنك رؤية الرسوم في صفحة تفاصيل كل طبيب قبل الحجز.',
      q4: 'هل يمكنني الدفع أونلاين؟',
      a4: 'حالياً الدفع يتم في العيادة، لكن قريباً سنوفر خاصية الدفع الإلكتروني لمزيد من الراحة.',
      q5: 'ماذا لو تأخرت عن موعدي؟',
      a5: 'في حالة التأخير، يرجى الاتصال بالعيادة فوراً. قد يتم تأجيل الموعد حسب جدول الطبيب وتوفر المواعيد.'
    }
  },

  // Doctor Login
  doctorLogin: {
    title: 'دخول الأطباء',
    subtitle: 'سجل دخولك للوصول إلى لوحة التحكم',
    password: 'كلمة المرور',
    rememberMe: 'تذكرني',
    login: 'تسجيل الدخول',
    loggingIn: 'جاري تسجيل الدخول...',
    forgotPassword: 'نسيت كلمة المرور؟',
    demoCredentials: 'بيانات تجريبية للدخول:',
    useDemoCredentials: 'استخدام البيانات التجريبية',
    resetPassword: {
      title: 'استعادة كلمة المرور',
      message: 'أدخل بريدك الإلكتروني وسنرسل لك رابط لاستعادة كلمة المرور',
      send: 'إرسال',
      success: 'تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني'
    }
  },

  // Doctor Dashboard
  doctorDashboard: {
    title: 'لوحة تحكم الطبيب',
    welcome: 'مرحباً',
    stats: {
      todayAppointments: 'مواعيد اليوم',
      upcomingAppointments: 'مواعيد قادمة',
      totalPatients: 'إجمالي المرضى',
      rating: 'التقييم'
    },
    tabs: {
      today: 'مواعيد اليوم',
      upcoming: 'مواعيد قادمة',
      history: 'التاريخ المرضي',
      profile: 'الملف الشخصي'
    },
    todayAppointments: 'مواعيد اليوم',
    noTodayAppointments: 'لا توجد مواعيد اليوم',
    upcomingAppointments: 'المواعيد القادمة',
    noUpcomingAppointments: 'لا توجد مواعيد قادمة',
    patientHistory: 'التاريخ المرضي',
    patientName: 'اسم المريض',
    viewDetails: 'عرض التفاصيل',
    markComplete: 'تم الكشف',
    markNoShow: 'لم يحضر',
    profile: 'الملف الشخصي',
    updateProfile: 'تحديث الملف الشخصي',
    saveChanges: 'حفظ التغييرات',
    profileUpdated: 'تم حفظ التغييرات بنجاح',
    patientDetails: 'تفاصيل المريض',
    patientInfo: 'معلومات المريض',
    appointmentInfo: 'معلومات الموعد',
    patientNotes: 'ملاحظات المريض',

    pendingApproval: 'ملفك قيد المراجعة. لن يظهر للمرضى ولن يستطيعوا الحجز معك حتى يعتمده المسؤول.',

    errors: {
      INVALID_TRANSITION: 'لا يمكن تغيير حالة هذا الموعد',
      TOO_EARLY: 'لا يمكن تسجيل النتيجة قبل يوم الموعد',
    }
  },

  // Status
  status: {
    مؤكد: 'مؤكد',
    'في الانتظار': 'في الانتظار',
    ملغي: 'ملغي',
    مكتمل: 'مكتمل',
    'لم يحضر': 'لم يحضر'
  },

  // Footer
  footer: {
    description: 'نظام حجز المواعيد الطبية الأكثر تطوراً في مصر',
    quickLinks: 'روابط سريعة',
    contactUs: 'تواصل معنا',
    rightsReserved: 'جميع الحقوق محفوظة.'
  },

  // Validation Messages
  validation: {
    required: 'هذا الحقل مطلوب',
    email: 'البريد الإلكتروني غير صحيح',
    phone: 'رقم الهاتف غير صحيح',
    minLength: 'يجب أن يكون {min} أحرف على الأقل',
    futureDate: 'يجب اختيار تاريخ مستقبلي',
    invalidCredentials: 'البريد الإلكتروني أو كلمة المرور غير صحيحة'
  },

  // Theme
  theme: {
    light: 'الوضع المضيء',
    dark: 'الوضع المظلم'
  },

  // Language
  language: {
    arabic: 'العربية',
    english: 'English'
  },

  // Reminders
  reminder: {
    title: 'تذكير بالموعد',
    message: 'لديك موعد مع {doctorName} في {date} الساعة {time}',
    ok: 'حسناً'
  },

  auth: {
    login: 'تسجيل الدخول',
    register: 'حساب جديد',
    registerPatient: 'تسجيل كمريض',
    registerDoctor: 'تسجيل كطبيب',
    dashboard: 'لوحة التحكم',
    roles: { patient: 'مريض', doctor: 'طبيب', admin: 'مسؤول' },

    loginTitle: 'تسجيل الدخول',
    loginSubtitle: 'ادخل بياناتك للمتابعة',
    password: 'كلمة المرور',
    confirmPassword: 'تأكيد كلمة المرور',
    rememberMe: 'تذكرني',
    loggingIn: 'جاري تسجيل الدخول...',
    noAccount: 'ليس لديك حساب؟',
    haveAccount: 'لديك حساب بالفعل؟',

    registerTitle: 'إنشاء حساب جديد',
    registerSubtitle: 'اختر نوع الحساب وأكمل بياناتك',
    iAmPatient: 'أنا مريض',
    iAmDoctor: 'أنا طبيب',
    fullName: 'الاسم الكامل',
    specialty: 'التخصص',
    chooseSpecialty: 'اختر التخصص',
    licenseNumber: 'رقم ترخيص مزاولة المهنة',
    yearsExperience: 'سنوات الخبرة',
    consultationPrice: 'سعر الكشف (ج.م)',
    createAccount: 'إنشاء الحساب',
    creatingAccount: 'جاري إنشاء الحساب...',
    passwordMismatch: 'كلمتا المرور غير متطابقتين',

    devAccounts: 'حسابات تجريبية (وضع التطوير فقط)',
    demoDoctor: 'دخول كطبيب',
    demoPatient: 'دخول كمريض',
    
    loginToBook: 'سجّل الدخول للحجز',
    loginToBookNotice: 'يجب تسجيل الدخول أو إنشاء حساب مريض لإتمام حجز الموعد',
    patientsOnly: 'الحجز متاح لحسابات المرضى فقط',

    sessionExpired: 'انتهت جلستك، سجّل الدخول من جديد',
    passwordTooLong: 'كلمة المرور طويلة جدًا',

    adminLogin: 'دخول المسؤول',

    errors: {
      INVALID_CREDENTIALS: 'البريد الإلكتروني أو كلمة المرور غير صحيحة',
      EMAIL_EXISTS: 'هذا البريد الإلكتروني مسجل بالفعل',
      INVALID_ROLE: 'نوع الحساب غير صحيح',
      REQUEST_FAILED: 'حدث خطأ، حاول مرة أخرى',
      NETWORK_ERROR: 'تعذر الاتصال بالخادم، تأكد من الإنترنت وحاول مرة أخرى',
      TIMEOUT: 'استغرق الطلب وقتًا طويلًا، حاول مرة أخرى',
      VALIDATION_ERROR: 'بعض البيانات غير صحيحة، راجع الحقول وحاول مرة أخرى',
      RATE_LIMITED: 'محاولات كثيرة، انتظر قليلًا ثم حاول مرة أخرى',
      NOT_FOUND: 'العنصر المطلوب غير موجود',
      FORBIDDEN: 'ليس لديك صلاحية لهذا الإجراء',
      UNAUTHORIZED: 'يجب تسجيل الدخول',
      INTERNAL_ERROR: 'حدث خطأ في الخادم، حاول لاحقًا'
    }
  },

  admin: {
    title: 'لوحة تحكم المسؤول',
    welcome: 'مرحبًا،',
    doctorsManagement: 'إدارة الأطباء',
    addDoctor: 'إضافة طبيب',
    editDoctor: 'تعديل بيانات الطبيب',
    searchPlaceholder: 'ابحث بالاسم أو التخصص أو العيادة...',
    filterAll: 'كل الحالات',
    noDoctors: 'لا يوجد أطباء مطابقون',
    approve: 'اعتماد الطبيب',
    stats: { total: 'إجمالي الأطباء', active: 'أطباء معتمدون', pending: 'بانتظار الاعتماد', specialties: 'التخصصات' },
    status: { active: 'معتمد', pending: 'بانتظار الاعتماد' },
    form: {
      nameAr: 'الاسم (عربي)',
      nameEn: 'الاسم (إنجليزي)',
      specialty: 'التخصص',
      status: 'الحالة',
      location: 'العيادة / المستشفى',
      locationAr: 'العيادة / المستشفى (عربي)',
      locationEn: 'العيادة / المستشفى (إنجليزي)',
      years: 'سنوات الخبرة',
      price: 'سعر الكشف (ج.م)',
      slots: 'المواعيد المتاحة',
      slotsHint: 'افصل بين المواعيد بفاصلة، مثال: 09:00, 10:30, 02:00',
      image: 'رابط صورة الطبيب (اختياري)',
      license: 'رقم الترخيص'
    },
    savedCreate: 'تمت إضافة الطبيب بنجاح',
    savedEdit: 'تم حفظ التعديلات',
    approved: 'تم اعتماد {name} وسيظهر الآن للمرضى',
    deleted: 'تم حذف الطبيب',
    confirmDeleteTitle: 'تأكيد الحذف',
    confirmDelete: 'هل أنت متأكد من حذف {name}؟ لا يمكن التراجع عن هذا الإجراء.',
    hasAppointments: 'لهذا الطبيب {count} موعد قادم. الحذف سيلغي هذه المواعيد ويحذف حساب الطبيب.',
    deleteAndCancel: 'احذف وألغِ المواعيد',
    deletedCancelled: 'تم حذف الطبيب وإلغاء {count} موعد',

    errors: {
      NOT_FOUND: 'الطبيب غير موجود',
      BAD_SLOTS: 'صيغة المواعيد غير صحيحة، استخدم الشكل 09:00',
      DUPLICATE_SLOTS: 'يوجد موعد مكرر'
    }
  },

  chat: {
    title: 'المساعد الذكي',
    subtitle: 'حجز المواعيد ونصائح صحية عامة',
    open: 'فتح المحادثة',
    close: 'إغلاق',
    clear: 'محادثة جديدة',
    placeholder: 'اكتب سؤالك هنا...',
    send: 'إرسال',
    greeting: 'أهلًا بك! أنا المساعد الذكي. أساعدك في اختيار الطبيب المناسب وحجز موعد، وأعطيك نصائح صحية عامة. كيف أساعدك؟',
    quick: {
      book: 'أريد حجز موعد',
      headache: 'أعاني من صداع',
      how: 'كيف أحجز موعدًا؟',
      tips: 'نصائح للوقاية من البرد'
    },
    disclaimer: 'المساعد لا يغني عن الطبيب ولا يقدم تشخيصًا أو وصفات علاج.',
    retry: 'إعادة المحاولة',
    book: 'احجز',
    currency: 'ج.م',
    loginHint: 'يلزم تسجيل الدخول لإتمام الحجز.',
    emergencyNote: 'في حالات الطوارئ اتصل بالإسعاف 123 أو توجه لأقرب مستشفى فورًا.',
    errors: {
      CHAT_UNAVAILABLE: 'المساعد غير متاح حاليًا، حاول بعد قليل.',
      RATE_LIMITED: 'أرسلت رسائل كثيرة، انتظر دقيقة ثم حاول مرة أخرى.',
      BAD_REQUEST: 'تعذر فهم الرسالة، حاول صياغتها بشكل آخر.'
    },
    local: {
      suggest: 'بحسب ما ذكرت، قد يناسبك تخصص «{specialty}». هذه ليست تشخيصًا، وهؤلاء أطباء متاحون للحجز:',
      noDoctors: 'قد يناسبك تخصص «{specialty}»، لكن لا يوجد أطباء متاحون في هذا التخصص حاليًا.',
      askSpecialty: 'بكل سرور! ما التخصص أو الأعراض التي تبحث عنها؟ مثل: أسنان، عيون، قلب، جلدية، عظام، أطفال.',
      demo: 'المساعد الذكي غير مفعّل حاليًا (وضع تجريبي). يمكنني مساعدتك في اختيار التخصص والطبيب، اكتب مثلًا: «أريد طبيب أسنان».'
    }
  }
}
