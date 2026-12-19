import { z } from 'zod';
import { objectIdSchema, idParamSchema, paginationQuerySchema } from './common.js';

export const createBedSchema = {
  body: z.object({
    bedNumber: z.string().trim().min(2, 'Bed number is required').max(30),
    ward: objectIdSchema,
    type: z.enum(['general', 'cabin', 'icu']),
    pricePerDay: z.coerce.number().min(0, 'Price per day must be non-negative'),
    status: z.enum(['available', 'maintenance']).optional(),
  }),
};

export const listBedsSchema = {
  query: z.object({
    ...paginationQuerySchema,
    status: z.enum(['available', 'occupied', 'maintenance']).optional(),
    type: z.enum(['general', 'cabin', 'icu']).optional(),
    ward: objectIdSchema.optional(),
  }),
};

export const updateBedStatusSchema = {
  params: idParamSchema,
  body: z.object({
    status: z.enum(['available', 'maintenance']),
  }),
};
