import mongoose from 'mongoose';

const wardSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true, trim: true },
  type: { type: String, enum: ['general', 'cabin', 'icu'], required: true },
}, {
  timestamps: true,
});

const Ward = mongoose.model('Ward', wardSchema);
export default Ward;
