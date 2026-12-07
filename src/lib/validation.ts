export const PASSWORD_REGEX = /^(?=.*[A-Z]).{6,}$/;

export const PASSWORD_POLICY_MESSAGE =
  "Password must be at least 6 characters and include at least 1 uppercase letter.";

export function validatePassword(password: string): { valid: boolean; error?: string } {
  if (typeof password !== "string" || !PASSWORD_REGEX.test(password)) {
    return { valid: false, error: PASSWORD_POLICY_MESSAGE };
  }
  return { valid: true };
}
