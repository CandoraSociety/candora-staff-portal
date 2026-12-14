// Candora departments a proposal can belong to. `other` asks for a typed name.
export const DEPARTMENTS = [
  { value: 'family_programs', label: 'Family Programs' },
  { value: 'employment', label: 'Employment' },
  { value: 'social_enterprise', label: 'Social Enterprise' },
  { value: 'community_resources', label: 'Community Resources' },
  { value: 'events', label: 'Events' },
  { value: 'other', label: 'Other' },
];

// What to show for a saved proposal's department, including the typed-in name.
export const departmentLabel = (project) => {
  if (!project?.department) return '';
  const found = DEPARTMENTS.find(d => d.value === project.department);
  if (project.department === 'other') return project.department_other || 'Other';
  return found?.label || project.department;
};