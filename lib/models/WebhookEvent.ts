import mongoose, { Schema, Document } from 'mongoose';

export interface IWebhookEvent extends Document {
  razorpayEventId: string;
  eventType: string;
  processingStatus: 'received' | 'processed' | 'failed' | 'duplicate';
  payload: Record<string, unknown>;
  createdAt: Date;
}

const WebhookEventSchema = new Schema<IWebhookEvent>({
  razorpayEventId: { type: String, required: true, unique: true },
  eventType: { type: String, required: true },
  processingStatus: {
    type: String,
    enum: ['received', 'processed', 'failed', 'duplicate'],
    default: 'received',
  },
  payload: { type: Schema.Types.Mixed, default: {} },
  createdAt: { type: Date, default: Date.now },
});

WebhookEventSchema.index({ razorpayEventId: 1 }, { unique: true });

export default mongoose.models.WebhookEvent ||
  mongoose.model<IWebhookEvent>('WebhookEvent', WebhookEventSchema);
