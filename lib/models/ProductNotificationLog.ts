import mongoose, { Schema, Document } from 'mongoose';

export interface IProductNotificationLog extends Document {
  productId: mongoose.Types.ObjectId;
  email: string;
  studentName: string;
  status: 'pending' | 'sent' | 'failed';
  attempts: number;
  sentAt?: Date;
  lastError: string;
  createdAt: Date;
  updatedAt: Date;
}

const ProductNotificationLogSchema = new Schema<IProductNotificationLog>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'NotesProduct', required: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    studentName: { type: String, default: '', trim: true },
    status: { type: String, enum: ['pending', 'sent', 'failed'], default: 'pending' },
    attempts: { type: Number, default: 0 },
    sentAt: { type: Date },
    lastError: { type: String, default: '' },
  },
  { timestamps: true }
);

// Prevent duplicate emails for the same product to the same recipient
ProductNotificationLogSchema.index({ productId: 1, email: 1 }, { unique: true });
ProductNotificationLogSchema.index({ status: 1, attempts: 1, createdAt: 1 });

export default mongoose.models.ProductNotificationLog ||
  mongoose.model<IProductNotificationLog>('ProductNotificationLog', ProductNotificationLogSchema);
