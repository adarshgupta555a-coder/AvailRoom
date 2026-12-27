export const hiCatalog = {
  errors: {
    validationFailed: "डेटा सत्यापन विफल रहा",
    tokenExpired: "टोकन समाप्त हो गया है, कृपया पुनः लॉगिन करें",
    invalidToken: "अमान्य टोकन",
    recordAlreadyExists: "यह रिकॉर्ड पहले से मौजूद है",
    concurrentConflict: "एक साथ अनुरोध टकराव, कृपया पुनः प्रयास करें",
    constraintConflict: "डेटाबेस नियम टकराव",
    recordNotFound: "रिकॉर्ड नहीं मिला",
    databaseSchemaError: "डेटाबेस स्कीमा त्रुटि",
    invalidJsonBody: "अमान्य JSON अनुरोध डेटा",
    internalServerError: "सर्वर में आंतरिक त्रुटि हुई",
    authRequired: "लॉगिन आवश्यक है",
    forbidden: "अनुमति नहीं है",
    badRequest: "अमान्य अनुरोध",
    notFound: "संसाधन नहीं मिला",
    conflict: "संसाधन टकराव",
    accountSuspended:
      "आपका खाता निलंबित कर दिया गया है। कृपया सहायता से संपर्क करें।",
    tenantPortalDisabled: "किरायेदार पोर्टल एक्सेस बंद है",
    invalidCredentials: "गलत मोबाइल नंबर/ईमेल या पासवर्ड",
    tooManyRequests: "बहुत अधिक अनुरोध, कृपया थोड़ी देर बाद प्रयास करें",
  },
  notifications: {
    INVOICE_ISSUED: {
      title: "{{period}} का किराया बिल जारी हुआ",
      body: "कमरा {{roomNumber}} के लिए बिल {{invoiceNumber}} ({{amount}}) की अंतिम तिथि {{dueDate}} है।",
    },
    OVERDUE_REMINDER: {
      title: "किराया बकाया रिमाइंडर ({{invoiceNumber}})",
      body: "कमरा {{roomNumber}} के बिल पर {{balance}} बकाया है (अंतिम तिथि {{dueDate}})।",
    },
    PAYMENT_RECEIVED: {
      title: "भुगतान प्राप्त हुआ ({{amount}})",
      body: "धन्यवाद! कमरा {{roomNumber}} के बिल {{invoiceNumber}} के लिए {{amount}} का {{method}} भुगतान दर्ज हो गया है।",
    },
    PAYMENT_VERIFIED: {
      title: "सब्सक्रिप्शन भुगतान सत्यापित हुआ",
      body: "{{amount}} का सब्सक्रिप्शन भुगतान सत्यापित हो गया है। आपका {{planName}} प्लान अब सक्रिय है।",
    },
    TENANT_CHECKOUT: {
      title: "किरायेदार चेक-आउट (कमरा {{roomNumber}})",
      body: "{{tenantName}} ने {{checkoutDate}} को कमरा {{roomNumber}} से चेक-आउट किया।",
    },
    SUBSCRIPTION_EXPIRY: {
      title: "सब्सक्रिप्शन जल्द समाप्त होने वाला है",
      body: "आपका {{planName}} सब्सक्रिप्शन {{endsAt}} को समाप्त होगा। सेवा जारी रखने के लिए कृपया नवीनीकरण करें।",
    },
  },
};
