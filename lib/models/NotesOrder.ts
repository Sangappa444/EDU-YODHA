import mongoose, { Schema, Document } from 'mongoose';

export interface INotesOrder extends Document {
  studentName: string;
  studentEmail: string;
  googleEmail: string;
  mobileNumber: string;
  productId: mongoose.Types.ObjectId;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  paymentStatus: 'pending' | 'paid' | 'failed';
  accessStatus: 'pending' | 'granted' | 'failed' | 'revoked';
  drivePermissionId: string;
  driveFolderId: string;
  lastError?: string;
  reminderSentAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const NotesOrderSchema = new Schema<INotesOrder>(
  {
    studentName: { type: String, required: true, trim: true },
    studentEmail: { type: String, required: true, lowercase: true, trim: true },
    googleEmail: { type: String, required: true, lowercase: true, trim: true },
    mobileNumber: { type: String, default: '' },
    productId: { type: Schema.Types.ObjectId, ref: 'NotesProduct', required: true },
    razorpayOrderId: { type: String, required: true, unique: true },
    razorpayPaymentId: { type: String, default: '' },
    paymentStatus: { type: String, enum: ['pending', 'paid', 'failed'], default: 'pending' },
    accessStatus: { type: String, enum: ['pending', 'granted', 'failed', 'revoked'], default: 'pending' },
    drivePermissionId: { type: String, default: '' },
    driveFolderId: { type: String, default: '' },
    lastError: { type: String, default: '' },
    reminderSentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

NotesOrderSchema.index({ razorpayOrderId: 1 }, { unique: true });
NotesOrderSchema.index({ studentEmail: 1 });
NotesOrderSchema.index({ googleEmail: 1 });
NotesOrderSchema.index({ productId: 1, accessStatus: 1, driveFolderId: 1 });
NotesOrderSchema.index({ paymentStatus: 1, accessStatus: 1 });

export default mongoose.models.NotesOrder ||
  mongoose.model<INotesOrder>('NotesOrder', NotesOrderSchema);
