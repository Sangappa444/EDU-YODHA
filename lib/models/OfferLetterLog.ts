import mongoose, { Schema, Document } from 'mongoose';

export interface IOfferLetterLog extends Document {
  offerRef: string;
  studentName: string;
  studentEmail: string;
  usn: string;
  domain: string;
  offerDate: string;
  startDate: string;
  duration: string;
  mode: string;
  signatoryName: string;
  signatoryTitle: string;
  status: 'sent' | 'failed';
  error?: string;
  sentAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const OfferLetterLogSchema = new Schema<IOfferLetterLog>(
  {
    offerRef: { type: String, required: true, trim: true },
    studentName: { type: String, required: true, trim: true },
    studentEmail: { type: String, required: true, lowercase: true, trim: true },
    usn: { type: String, default: '', trim: true },
    domain: { type: String, required: true, trim: true },
    offerDate: { type: String, required: true, trim: true },
    startDate: { type: String, default: 'To Be Announced', trim: true },
    duration: { type: String, default: '3 Months', trim: true },
    mode: { type: String, default: 'Online / Remote', trim: true },
    signatoryName: { type: String, required: true, trim: true },
    signatoryTitle: { type: String, required: true, trim: true },
    status: { type: String, enum: ['sent', 'failed'], default: 'sent' },
    error: { type: String, default: '' },
    sentAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

OfferLetterLogSchema.index({ offerRef: 1 });
OfferLetterLogSchema.index({ studentEmail: 1, sentAt: -1 });

export default mongoose.models.OfferLetterLog ||
  mongoose.model<IOfferLetterLog>('OfferLetterLog', OfferLetterLogSchema);
