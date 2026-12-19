import { z } from 'zod';
import { objectIdSchema, idParamSchema, paginationQuerySchema } from './common.js';

const vitalsSchema = z.object({
  bp: z.string().trim().max(30).optional(),
  pulse: z.coerce.number().min(0).max(300).optional(),
  temp: z.coerce.number().min(20).max(50).optional(),
  spo2: z.coerce.number().min(0).max(100).optional(),
});

const prescriptionItemSchema = z.object({
  medicine: z.string().trim().min(1, 'Medicine name is required').max(120),
  dose: z.string().trim().min(1, 'Dose is required').max(60),
  frequency: z.string().trim().min(1, 'Frequency is required').max(60),
  days: z.coerce.number().int().min(1, 'Days must be at least 1').max(365),
});

export const createRecordSchema = {
  params: idParamSchema,
  body: z.object({
    admission: objectIdSchema.nullable().optional(),
    symptoms: z.string().trim().min(2, 'Symptoms are required').max(1000),
    diagnosis: z.string().trim().min(2, 'Diagnosis is required').max(1000),
    vitals: vitalsSchema.optional(),
    prescription: z.array(prescriptionItemSchema).optional(),
    notes: z.string().trim().max(2000).optional(),
  }),
};

export const listPatientRecordsSchema = {
  params: idParamSchema,
  query: z.object({
    ...paginationQuerySchema,
  }),
};

export const recordIdParamSchema = {
  params: idParamSchema,
};

export const updateRecordSchema = {
  params: idParamSchema,
  body: z.object({
    admission: objectIdSchema.nullable().optional(),
    symptoms: z.string().trim().min(2).max(1000).optional(),
    diagnosis: z.string().trim().min(2).max(1000).optional(),
    vitals: vitalsSchema.optional(),
    prescription: z.array(prescriptionItemSchema).optional(),
    notes: z.string().trim().max(2000).optional(),
  }).refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  }),
};
