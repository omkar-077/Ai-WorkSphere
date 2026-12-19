export const ROLES = Object.freeze({
  HR_ADMIN: 'hr_admin',
  MANAGER: 'manager',
  EMPLOYEE: 'employee',
});

export const INVITABLE_ROLES = [ROLES.MANAGER, ROLES.EMPLOYEE];

export const TASK_PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];

export const TASK_STATUSES = [
  'To Do',
  'In Progress',
  'Under Review',
  'Completed',
  'Revision Requested',
];

export const DOCUMENT_SCOPES = ['organization', 'department', 'confidential_hr'];

export const DOCUMENT_CATEGORIES = [
  'Company Policy',
  'HR Guidelines',
  'SOP',
  'Technical Docs',
  'Project Docs',
  'Handbook',
  'Other',
];

export const LEAVE_TYPES = ['Annual', 'Sick', 'Casual', 'Unpaid', 'Other'];
export const LEAVE_STATUSES = ['Pending', 'Approved', 'Rejected'];

export const ROLE_LABELS = {
  hr_admin: 'HR Administrator',
  manager: 'Manager',
  employee: 'Employee',
};
