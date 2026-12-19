import { z } from 'zod';
import { ApiError } from '../utils/http.js';

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').toLowerCase(),
  password: z.string().min(1, 'Password is required.'),
});

export async function authenticateCredentials({ email, password, findUser, comparePassword }) {
  const user = await findUser(email);
  if (!user) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const isMatch = await comparePassword(password, user.passwordHash);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'Your account has been deactivated. Please contact HR.');
  }

  return user;
}
