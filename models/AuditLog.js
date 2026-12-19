import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  action: {
    type: String,
    enum: [
      'CREATE_RECORD',
      'READ_RECORD',
      'UPDATE_RECORD',
      'ADMIT',
      'DISCHARGE',
      'TRANSFER',
    ],
    required: true,
  },
  resource: { type: String, required: true, trim: true },
  resourceId: { type: mongoose.Schema.Types.ObjectId, required: true },
  at: { type: Date, default: Date.now },
});

auditLogSchema.index({ resource: 1, resourceId: 1 });
auditLogSchema.index({ user: 1, at: -1 });

const AuditLog = mongoose.model('AuditLog', auditLogSchema);
export default AuditLog;
