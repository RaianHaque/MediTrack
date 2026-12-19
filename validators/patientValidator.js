import { z } from 'zod';
import { idParamSchema, paginationQuerySchema } from './common.js';

const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const emergencyContactSchema = z.object({
  name: z.string().trim().max(100).optional(),
  phone: z.string().trim().max(30).optional(),
});

const patientBodyFields = {
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  dob: z.coerce.date({ invalid_type_error: 'Valid date of birth is required' }),
  gender: z.enum(['male', 'female', 'other']),
  phone: z.string().trim().min(5, 'Valid phone number is required').max(30),
  bloodGroup: z.enum(bloodGroups).optional(),
  address: z.string().trim().max(300).optional(),
  emergencyContact: emergencyContactSchema.optional(),
  allergies: z.array(z.string().trim().min(1).max(80)).optional(),
};

export const createPatientSchema = {
  body: z.object(patientBodyFields),
};

export const updatePatientSchema = {
  params: idParamSchema,
  body: z.object({
    name: patientBodyFields.name.optional(),
    dob: patientBodyFields.dob.optional(),
    gender: patientBodyFields.gender.optional(),
    phone: patientBodyFields.phone.optional(),
    bloodGroup: patientBodyFields.bloodGroup,
    address: patientBodyFields.address,
    emergencyContact: patientBodyFields.emergencyContact,
    allergies: patientBodyFields.allergies,
  }).refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  }),
};

export const patientIdParamSchema = {
  params: idParamSchema,
};

export const listPatientsSchema = {
  query: z.object({
    ...paginationQuerySchema,
    search: z.string().trim().max(100).optional(),
    bloodGroup: z.enum(bloodGroups).optional(),
    gender: z.enum(['male', 'female', 'other']).optional(),
  }),
};
