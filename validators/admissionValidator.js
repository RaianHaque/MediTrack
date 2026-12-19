import { z } from 'zod';
import { objectIdSchema, idParamSchema, paginationQuerySchema } from './common.js';

export const createAdmissionSchema = {
  body: z.object({
    patientId: objectIdSchema,
    bedId: objectIdSchema,
    doctorId: objectIdSchema,
    reason: z.string().trim().min(2, 'Reason for admission is required').max(500),
  }),
};

export const listAdmissionsSchema = {
  query: z.object({
    ...paginationQuerySchema,
    status: z.enum(['admitted', 'discharged']).optional(),
    patient: objectIdSchema.optional(),
  }),
};

export const admissionIdParamSchema = {
  params: idParamSchema,
};

export const transferAdmissionSchema = {
  params: idParamSchema,
  body: z.object({
    newBedId: objectIdSchema,
  }),
};

export const dischargeAdmissionSchema = {
  params: idParamSchema,
  body: z.object({
    dischargeSummary: z.string().trim().max(2000).optional(),
  }),
};
