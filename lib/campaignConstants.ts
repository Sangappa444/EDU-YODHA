export const CAMPAIGN_STATUSES = [
  'No Response',
  'Payment Completed',
  'Interested – Needs More Time',
  'Declined',
  'Email Delivery Failed',
] as const;

export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];
