import mongoose from 'mongoose';

const bedSchema = new mongoose.Schema({
  bedNumber: { type: String, required: true, unique: true, trim: true },
  ward: { type: mongoose.Schema.Types.ObjectId, ref: 'Ward', required: true },
  type: { type: String, enum: ['general', 'cabin', 'icu'], required: true },
  pricePerDay: { type: Number, required: true, min: 0 },
  status: {
    type: String,
    enum: ['available', 'occupied', 'maintenance'],
    default: 'available',
    index: true,
  },
  currentAdmission: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Admission',
    default: null,
  },
}, {
  timestamps: true,
});

bedSchema.index({ ward: 1, status: 1 });
bedSchema.index({ type: 1, status: 1 });

const Bed = mongoose.model('Bed', bedSchema);
export default Bed;
