import { z } from 'zod';
import { paginationQuerySchema } from './common.js';

export const listUsersSchema = {
  query: z.object({
    ...paginationQuerySchema,
    role: z.enum(['admin', 'doctor', 'staff']).optional(),
    isActive: z.enum(['true', 'false']).optional(),
  }),
};
