import { z } from 'zod';

// Strip ASCII control characters (excluding \t, \n, \r) to prevent control-char injection.
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS_REGEX = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;
const RASTER_DATA_URL_REGEX = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX_AVATAR_DATA_URL_LENGTH = 300_000;
const MAX_RAW_AVATAR_BYTES = 5 * 1024 * 1024;
const ALLOWED_AVATAR_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);

export const ALLOWED_CATEGORY_ICONS = [
  'DollarSign',
  'IndianRupee',
  'ShoppingCart',
  'Home',
  'Car',
  'Utensils',
  'Gamepad2',
  'GraduationCap',
] as const;

/** Trim, strip unsafe ASCII control characters, and enforce a maximum length. */
export function sanitizeText(input: string, maxLength: number): string {
  return input
    .replace(CONTROL_CHARS_REGEX, '')
    .trim()
    .slice(0, maxLength);
}

/** Validate a 6-digit CSS hex color string. */
export function isValidHexColor(color: string): boolean {
  return HEX_COLOR_REGEX.test(color);
}

/** Check if an avatar URL is either empty, safe HTTPS, or a bounded raster image data URL. */
export function isSafeAvatarUrl(url: string | null | undefined): boolean {
  if (!url || !url.trim()) {
    return true;
  }

  const trimmed = url.trim();
  if (trimmed.startsWith('data:')) {
    return (
      trimmed.length <= MAX_AVATAR_DATA_URL_LENGTH &&
      RASTER_DATA_URL_REGEX.test(trimmed)
    );
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return false;
    }
    if (parsed.username || parsed.password) {
      return false;
    }
    return trimmed.length <= 2048;
  } catch {
    return false;
  }
}

/**
 * Validate, resize (max 256x256), and re-encode a raster image upload via Canvas
 * to strip EXIF/polyglot metadata and prevent SVG XSS or oversized payloads.
 */
export async function compressAvatarFile(file: File): Promise<string> {
  if (!ALLOWED_AVATAR_MIMES.has(file.type)) {
    throw new Error('Only PNG, JPEG, or WebP images are permitted.');
  }

  if (file.size > MAX_RAW_AVATAR_BYTES) {
    throw new Error('Image file size must be less than 5MB.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Failed to decode image file.'));
      image.src = objectUrl;
    });

    const maxDim = 256;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas image processing is unavailable.');
    }

    ctx.drawImage(img, 0, 0, width, height);

    let dataUrl = canvas.toDataURL('image/webp', 0.82);
    if (!dataUrl.startsWith('data:image/webp')) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.84);
    }

    if (!isSafeAvatarUrl(dataUrl)) {
      throw new Error('Compressed image exceeded size limits. Please choose a smaller photo.');
    }

    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Very Weak' | 'Weak' | 'Fair' | 'Strong' | 'Very Strong';
  checks: {
    minLength: boolean;
    hasUpper: boolean;
    hasLower: boolean;
    hasNumber: boolean;
    hasSpecial: boolean;
  };
}

/** Evaluate password strength across length and character class requirements. */
export function checkPasswordStrength(password: string): PasswordStrengthResult {
  const checks = {
    minLength: password.length >= 8,
    hasUpper: /[A-Z]/.test(password),
    hasLower: /[a-z]/.test(password),
    hasNumber: /\d/.test(password),
    hasSpecial: /[^A-Za-z0-9]/.test(password),
  };

  const passed = Object.values(checks).filter(Boolean).length;
  let score: 0 | 1 | 2 | 3 | 4 = 0;
  if (passed >= 5 && password.length >= 12) score = 4;
  else if (passed >= 5) score = 3;
  else if (passed >= 3) score = 2;
  else if (password.length > 0) score = 1;

  const labels: Record<0 | 1 | 2 | 3 | 4, PasswordStrengthResult['label']> = {
    0: 'Very Weak',
    1: 'Weak',
    2: 'Fair',
    3: 'Strong',
    4: 'Very Strong',
  };

  return { score, label: labels[score], checks };
}

const strongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long')
  .max(128, 'Password must be 128 characters or less')
  .refine((val) => /[A-Z]/.test(val), 'Password must include an uppercase letter')
  .refine((val) => /[a-z]/.test(val), 'Password must include a lowercase letter')
  .refine((val) => /\d/.test(val), 'Password must include a number')
  .refine((val) => /[^A-Za-z0-9]/.test(val), 'Password must include a special character');

export const signInSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').max(254),
  password: z.string().min(1, 'Password is required').max(128),
});

export const signUpSchema = z
  .object({
    fullName: z
      .string()
      .transform((v) => sanitizeText(v, 100))
      .pipe(z.string().min(2, 'Full name must be at least 2 characters').max(100)),
    email: z.string().trim().email('Please enter a valid email address').max(254),
    password: strongPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const changePasswordSchema = z
  .object({
    newPassword: strongPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const taskSchema = z.object({
  title: z
    .string()
    .transform((v) => sanitizeText(v, 200))
    .pipe(z.string().min(1, 'Task title is required').max(200)),
  description: z
    .string()
    .transform((v) => sanitizeText(v, 2000))
    .optional()
    .default(''),
  due_date: z.string().regex(ISO_DATE_REGEX, 'Please select a valid due date'),
  priority: z.enum(['Low', 'Medium', 'High']),
});

export const courseSchema = z.object({
  code: z
    .string()
    .transform((v) => sanitizeText(v, 24))
    .pipe(z.string().min(1, 'Course code is required').max(24)),
  name: z
    .string()
    .transform((v) => sanitizeText(v, 150))
    .pipe(z.string().min(1, 'Course name is required').max(150)),
  instructor: z
    .string()
    .transform((v) => sanitizeText(v, 120))
    .pipe(z.string().min(1, 'Instructor name is required').max(120)),
  schedule: z
    .string()
    .transform((v) => sanitizeText(v, 120))
    .pipe(z.string().min(1, 'Schedule is required').max(120)),
  location: z
    .string()
    .transform((v) => sanitizeText(v, 120))
    .optional()
    .default(''),
  credits: z.coerce.number().int('Credits must be a whole number').min(0).max(30),
  description: z
    .string()
    .transform((v) => sanitizeText(v, 2000))
    .optional()
    .default(''),
});

export const budgetCategorySchema = z.object({
  name: z
    .string()
    .transform((v) => sanitizeText(v, 60))
    .pipe(z.string().min(1, 'Category name is required').max(60)),
  color: z.string().regex(HEX_COLOR_REGEX, 'Please select a valid hex color'),
  icon: z.enum(ALLOWED_CATEGORY_ICONS),
});

export const budgetSchema = z
  .object({
    category_id: z.string().uuid('Please select a category'),
    amount: z.coerce
      .number({ invalid_type_error: 'Please enter a valid budget amount' })
      .finite()
      .positive('Budget amount must be greater than 0')
      .max(100_000_000, 'Budget amount is too large'),
    period: z.enum(['weekly', 'monthly', 'yearly']),
    start_date: z.string().regex(ISO_DATE_REGEX, 'Please select a valid start date'),
    end_date: z.string().regex(ISO_DATE_REGEX, 'Please select a valid end date'),
  })
  .refine((data) => data.end_date >= data.start_date, {
    message: 'End date must be on or after start date',
    path: ['end_date'],
  });

export const expenseSchema = z.object({
  category_id: z.string().uuid('Please select a category'),
  amount: z.coerce
    .number({ invalid_type_error: 'Please enter a valid expense amount' })
    .finite()
    .positive('Expense amount must be greater than 0')
    .max(100_000_000, 'Expense amount is too large'),
  description: z
    .string()
    .transform((v) => sanitizeText(v, 300))
    .pipe(z.string().min(1, 'Expense description is required').max(300)),
  date: z.string().regex(ISO_DATE_REGEX, 'Please select a valid expense date'),
});

export const profileSchema = z.object({
  full_name: z.string().transform((v) => sanitizeText(v, 100)),
  student_id: z.string().transform((v) => sanitizeText(v, 50)),
  major: z.string().transform((v) => sanitizeText(v, 100)),
  year: z.string().transform((v) => sanitizeText(v, 60)),
  gpa: z.coerce.number().finite().min(0, 'GPA cannot be negative').max(10, 'GPA cannot exceed 10'),
  phone: z.string().transform((v) => sanitizeText(v, 30)),
  address: z.string().transform((v) => sanitizeText(v, 300)),
  bio: z.string().transform((v) => sanitizeText(v, 600)),
  avatar_url: z
    .string()
    .trim()
    .refine((val) => isSafeAvatarUrl(val), 'Avatar must be a valid HTTPS image URL or compressed photo upload'),
});

export const communityMessageSchema = z.object({
  message: z
    .string()
    .transform((v) => sanitizeText(v, 500))
    .pipe(z.string().min(1, 'Message cannot be empty').max(500, 'Message cannot exceed 500 characters')),
});

export const studySessionSchema = z.object({
  duration_minutes: z.coerce.number().int().min(1).max(1440),
  notes: z
    .string()
    .transform((v) => sanitizeText(v, 2000))
    .optional()
    .default(''),
});

export const pomodoroSettingsSchema = z.object({
  workTime: z.coerce.number().int().min(1, 'Focus duration must be 1-120 minutes').max(120),
  shortBreak: z.coerce.number().int().min(1, 'Short break must be 1-60 minutes').max(60),
  longBreak: z.coerce.number().int().min(1, 'Long break must be 1-90 minutes').max(90),
  longBreakInterval: z.coerce.number().int().min(1).max(12),
});

/** Extract the first human-readable message from a failed Zod safeParse result. */
export function getFirstZodError(error: z.ZodError): string {
  return error.issues[0]?.message || 'Please check your input values.';
}
