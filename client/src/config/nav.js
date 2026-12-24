export const HOME = { student: '/dashboard', office: '/office', admin: '/admin/offices' };
export const ROLE_LABEL = { student: 'Student', office: 'Office', admin: 'Admin' };

export const NAV = {
  student: [
    { to: '/dashboard', label: 'Dashboard' },
    { to: '/forms', label: 'Available Forms' },
    { to: '/applications', label: 'My Applications' },
  ],
  office: [
    { to: '/office', label: 'Dashboard', end: true }, 
    { to: '/office/forms/new', label: 'Create Form' },
    { to: '/office/forms', label: 'My Forms', end: true },
    { to: '/office/pending', label: 'Pending Applications' },
    { to: '/office/analytics', label: 'Analytics' },
  ],
  admin: [
    { to: '/admin/offices', label: 'Departments & Offices' },
    { to: '/admin/analytics', label: 'Analytics' },
  ],
};

const TITLES = {
  '/dashboard': 'Dashboard',
  '/forms': 'Available Forms',
  '/applications': 'My Applications',
  '/office': 'Dashboard',
  '/office/forms/new': 'Create Form',
  '/office/forms': 'My Forms',
  '/office/pending': 'Pending Applications',
  '/office/analytics': 'Analytics',
  '/admin/offices': 'Departments & Offices',
  '/account': 'Account',
  '/admin/analytics': 'Analytics',
};

export function titleFor(pathname, role) {
  if (TITLES[pathname]) return TITLES[pathname];
  if (pathname.startsWith('/applications/')) return role === 'student' ? 'Application' : 'Review Application';
  if (pathname.startsWith('/forms/')) return 'Fill Form';
  if (pathname.endsWith('/submissions')) return 'Submissions';
  return 'SpiderForms';
}