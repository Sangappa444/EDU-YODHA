import mongoose, { Schema, Document } from 'mongoose';

export const CAMPAIGN_STATUSES = [
  'No Response',
  'Payment Completed',
  'Interested – Needs More Time',
  'Declined',
  'Email Delivery Failed',
] as const;

export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];
export type EmailDeliveryStatus = 'pending' | 'sent' | 'failed';

export interface IInternshipCampaignRecipient extends Document {
  campaignKey: string;
  email: string;
  studentName: string;
  usn: string;
  status: CampaignStatus;
  emailStatus: EmailDeliveryStatus;
  responseToken: string;
  sentAt?: Date;
  respondedAt?: Date;
  lastError: string;
  notes: string;
  createdAt: Date;
  updatedAt: Date;
}

const InternshipCampaignRecipientSchema = new Schema<IInternshipCampaignRecipient>(
  {
    campaignKey: { type: String, required: true, default: 'vtu-48hr-dec2026', trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    studentName: { type: String, default: '', trim: true },
    usn: { type: String, default: '', trim: true },
    status: {
      type: String,
      enum: CAMPAIGN_STATUSES,
      default: 'No Response',
    },
    emailStatus: {
      type: String,
      enum: ['pending', 'sent', 'failed'],
      default: 'pending',
    },
    responseToken: { type: String, required: true },
    sentAt: { type: Date },
    respondedAt: { type: Date },
    lastError: { type: String, default: '' },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

InternshipCampaignRecipientSchema.index({ campaignKey: 1, email: 1 }, { unique: true });
InternshipCampaignRecipientSchema.index({ responseToken: 1 }, { unique: true });
InternshipCampaignRecipientSchema.index({ campaignKey: 1, status: 1 });

export default mongoose.models.InternshipCampaignRecipient ||
  mongoose.model<IInternshipCampaignRecipient>(
    'InternshipCampaignRecipient',
    InternshipCampaignRecipientSchema
  );
