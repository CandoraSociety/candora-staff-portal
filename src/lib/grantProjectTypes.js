// Proposal types and the wording each one uses for its dates and amount.
export const PROJECT_TYPES = [
  { value: 'grant_application', label: 'Grant Application', description: 'Apply for funding from a government or foundation' },
  { value: 'proposal', label: 'Proposal', description: 'Proposal to a corporate or individual funder' },
  { value: 'contract', label: 'Contract', description: 'Service contract or project agreement' },
  { value: 'partnership', label: 'Partnership', description: 'Collaborative project with another organization' },
  { value: 'other', label: 'Other', description: 'Other project type' },
];

const LABELS = {
  grant_application: { deadline: 'Application Deadline', amount: 'Amount Requested', openDate: 'Application Opens' },
  proposal: { deadline: 'Proposal Due Date', amount: 'Funding Requested', openDate: 'Proposal Start Date' },
  contract: { deadline: 'Contract End Date', amount: 'Contract Value', openDate: 'Contract Start Date' },
  partnership: { deadline: 'Partnership End Date', amount: 'Expected Contribution', openDate: 'Partnership Start Date' },
  other: { deadline: 'Deadline', amount: 'Amount', openDate: 'Start Date' },
};

export const labelsFor = (projectType) => LABELS[projectType] || LABELS.other;