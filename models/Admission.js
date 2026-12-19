import mongoose from 'mongoose';

const bedStaySchema = new mongoose.Schema({
  bed: { type: mongoose.Schema.Types.ObjectId, ref: 'Bed', required: true },
  pricePerDay: { type: Number, required: true, min: 0 },
  from: { type: Date, required: true },
  to: { type: Date, default: null },
}, { _id: false });

const admissionSchema = new mongoose.Schema({
  patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
  doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  reason: { type: String, required: true, trim: true },
  status: {
    type: String,
    enum: ['admitted', 'discharged'],
    default: 'admitted',
    index: true,
  },
  admittedAt: { type: Date, required: true, default: Date.now },
  dischargedAt: { type: Date, default: null },
  dischargeSummary: { type: String, trim: true, default: '' },
  bedStays: { type: [bedStaySchema], default: [] },
  days: { type: Number, default: 0 },
  totalBill: { type: Number, default: 0 },
  admittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, {
  timestamps: true,
});

// Guarantee a patient can have at most one active (admitted) admission at a time.
admissionSchema.index(
  { patient: 1 },
  { unique: true, partialFilterExpression: { status: 'admitted' } }
);

const Admission = mongoose.model('Admission', admissionSchema);
export default Admission;
