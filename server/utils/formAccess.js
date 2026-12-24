
exports.visibleTo = (form, student) =>
  form.isOpen &&
  (form.audience.departments.length === 0 || form.audience.departments.includes(student.department)) &&
  (form.audience.years.length === 0 || form.audience.years.includes(student.year));