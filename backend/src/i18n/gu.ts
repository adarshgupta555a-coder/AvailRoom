export const guCatalog = {
  errors: {
    validationFailed: "ડેટા ચકાસણી નિષ્ફળ ગઈ",
    tokenExpired: "ટોકન સમાપ્ત થઈ ગયું છે, કૃપા કરીને ફરી લોગિન કરો",
    invalidToken: "અમાન્ય ટોકન",
    recordAlreadyExists: "આ રેકોર્ડ પહેલેથી જ અસ્તિત્વમાં છે",
    concurrentConflict: "એકસાથે વિનંતી ટકરાવ, કૃપા કરીને ફરી પ્રયાસ કરો",
    constraintConflict: "ડેટાબેઝ નિયમ ટકરાવ",
    recordNotFound: "રેકોર્ડ મળ્યો નથી",
    databaseSchemaError: "ડેટાબેઝ સ્કીમા ભૂલ",
    invalidJsonBody: "અમાન્ય JSON વિનંતી ડેટા",
    internalServerError: "સર્વરમાં આંતરિક ભૂલ આવી",
    authRequired: "લોગિન જરૂરી છે",
    forbidden: "પરવાનગી નથી",
    badRequest: "અમાન્ય વિનંતી",
    notFound: "સંસાધન મળ્યું નથી",
    conflict: "સંસાધન ટકરાવ",
    accountSuspended:
      "તમારું ખાતું સસ્પેન્ડ કરવામાં આવ્યું છે. કૃપા કરીને સપોર્ટનો સંપર્ક કરો.",
    tenantPortalDisabled: "ભાડૂત પોર્ટલ ઍક્સેસ બંધ છે",
    invalidCredentials: "ખોટો મોબાઇલ નંબર/ઈમેલ અથવા પાસવર્ડ",
    tooManyRequests: "ઘણી બધી વિનંતીઓ, કૃપા કરીને થોડા સમય પછી પ્રયાસ કરો",
  },
  notifications: {
    INVOICE_ISSUED: {
      title: "{{period}} નું ભાડાનું બિલ જારી થયું",
      body: "રૂમ {{roomNumber}} માટે બિલ {{invoiceNumber}} ({{amount}}) ની છેલ્લી તારીખ {{dueDate}} છે.",
    },
    OVERDUE_REMINDER: {
      title: "બાકી ભાડાની યાદ અપાવણી ({{invoiceNumber}})",
      body: "રૂમ {{roomNumber}} ના બિલ પર {{balance}} બાકી છે (છેલ્લી તારીખ {{dueDate}}).",
    },
    PAYMENT_RECEIVED: {
      title: "ચુકવણી પ્રાપ્ત થઈ ({{amount}})",
      body: "આભાર! રૂમ {{roomNumber}} ના બિલ {{invoiceNumber}} માટે {{amount}} ની {{method}} ચુકવણી નોંધાઈ ગઈ છે.",
    },
    PAYMENT_VERIFIED: {
      title: "સબ્સ્ક્રિપ્શન ચુકવણી ચકાસાઈ ગઈ",
      body: "{{amount}} ની સબ્સ્ક્રિપ્શન ચુકવણી ચકાસાઈ ગઈ છે. તમારો {{planName}} પ્લાન હવે સક્રિય છે.",
    },
    TENANT_CHECKOUT: {
      title: "ભાડૂત ચેક-આઉટ (રૂમ {{roomNumber}})",
      body: "{{tenantName}} એ {{checkoutDate}} ના રોજ રૂમ {{roomNumber}} માંથી ચેક-આઉટ કર્યું.",
    },
    SUBSCRIPTION_EXPIRY: {
      title: "સબ્સ્ક્રિપ્શન ટૂંક સમયમાં સમાપ્ત થશે",
      body: "તમારું {{planName}} સબ્સ્ક્રિપ્શન {{endsAt}} ના રોજ સમાપ્ત થશે. સેવા ચાલુ રાખવા માટે કૃપા કરીને રિન્યુ કરો.",
    },
  },
};
