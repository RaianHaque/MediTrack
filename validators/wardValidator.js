import { z } from 'zod';
import { paginationQuerySchema } from './common.js';

export const createWardSchema = {
  body: z.object({
    name: z.string().trim().min(2, 'Ward name must be at least 2 characters').max(100),
    type: z.enum(['general', 'cabin', 'icu']),
  }),
};

export const listWardsSchema = {
  query: z.object({
    ...paginationQuerySchema,
    type: z.enum(['general', 'cabin', 'icu']).optional(),
  }),
};
