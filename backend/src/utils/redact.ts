const SENSITIVE_KEY_PATTERN =
  /password|token|secret|authorization|cookie|aadhaar|aadhar/i;

/**
 * Recursively masks sensitive keys so secrets and raw identity data never enter AuditLog.
 */
export const redactSensitiveData = (value: unknown): unknown => {
  if (value === null || value === undefined) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveData(item));
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        result[key] = "[REDACTED]";
      } else {
        result[key] = redactSensitiveData(val);
      }
    }
    return result;
  }

  return value;
};
