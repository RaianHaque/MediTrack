import mongoose from 'mongoose';

const vitalsSchema = new mongoose.Schema({
  bp: { type: String, trim: true, default: '' },
  pulse: { type: Number, min: 0 },
  temp: { type: Number, min: 0 },
  spo2: { type: Number, min: 0, max: 100 },
}, { _id: false });

const prescriptionItemSchema = new mongoose.Schema({
  medicine: { type: String, required: true, trim: true },
  dose: { type: String, required: true, trim: true },
  frequency: { type: String, required: true, trim: true },
  days: { type: Number, required: true, min: 1 },
}, { _id: false });

const medicalRecordSchema = new mongoose.Schema({
  patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
  doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  admission: { type: mongoose.Schema.Types.ObjectId, ref: 'Admission', default: null },
  symptoms: { type: String, required: true, trim: true },
  diagnosis: { type: String, required: true, trim: true },
  vitals: { type: vitalsSchema, default: () => ({}) },
  prescription: { type: [prescriptionItemSchema], default: [] },
  notes: { type: String, trim: true, default: '' },
}, {
  timestamps: true,
});

const MedicalRecord = mongoose.model('MedicalRecord', medicalRecordSchema);
export default MedicalRecord;
