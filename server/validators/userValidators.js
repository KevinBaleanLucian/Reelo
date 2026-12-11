import { z } from 'zod';
import { isRegionCode } from '../utils/regions.js';
const username = z.string().trim().toLowerCase().regex(/^[a-z0-9._]{3,30}$/, 'Invalid username');

const page = z.coerce.number().int().min(1, 'Invalid page').max(500, 'Invalid page').default(1);

const optionalText = (max, message) =>
  z.string().trim().max(max, message).nullable().optional().transform((value) => (value === undefined ? undefined : value || null));

export const usernameSchemas = {
  params: z.object({ username }),
};

export const userReviewsSchemas = {
  params: z.object({ username }),
  query: z.object({ page }),
};

export const userFriendsSchemas = {
  params: z.object({ username }),
  query: z.object({ page }),
};



export const updateProfileSchema = z
  .object({
    firstName: z.string().trim().min(1, 'First name is required').max(50, 'First name is too long').optional(),
    lastName: z.string().trim().min(1, 'Last name is required').max(50, 'Last name is too long').optional(),
    city: optionalText(100, 'City name is too long'),
    bio: optionalText(300, 'Keep your bio under 300 characters'),
    country: z
      .string()
      .trim()
      .toUpperCase()
      .refine(isRegionCode, 'Select a valid country')
      .nullable()
      .optional(),
    genreIds: z
      .array(z.number().int().positive())
      .max(20, 'Choose at most 20 genres')
      .transform((ids) => [...new Set(ids)])
      .optional(),
    favoriteTitle: z
      .object({
        tmdbId: z.number().int().positive().max(2147483647),
        mediaType: z.enum(['movie', 'tv'], { error: 'Invalid media type' }),
      })
      .nullable()
      .optional(),
  })
  .refine((values) => Object.values(values).some((value) => value !== undefined), {
    message: 'Nothing to update',
    path: ['profile'],
  });

export const userSearchQuery = z.object({
  q: z.string().trim().min(2, 'Type at least 2 characters').max(50, 'Search must be at most 50 characters'),
  page: z.coerce.number().int().min(1).max(50).default(1),
});