import Counter from '../models/Counter.js';

export const nextPatientId = async () => {
  const counter = await Counter.findOneAndUpdate(
    { _id: 'patientId' },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return `P-${String(counter.seq).padStart(6, '0')}`;
};
