import AuditLog from '../models/AuditLog.js';

export const logAudit = async ({ user, action, resource, resourceId }) => {
  await AuditLog.create({
    user,
    action,
    resource,
    resourceId,
    at: new Date(),
  });
};
