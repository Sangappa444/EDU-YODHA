import mongoose, { Schema, Document } from 'mongoose';

export type NotesCategory = 'engineering' | 'kea' | 'others';

export interface INotificationSchedule {
  enabled: boolean;
  intervalMinutes: number;
  currentRound: number;
  maxRounds: number;
  nextRunAt?: Date | null;
  lastRunAt?: Date | null;
}

export interface INotesProduct extends Document {
  name: string;
  description: string;
  price: number; // INR
  imageUrl?: string;
  features?: string;
  googleDriveFolderId: string;
  backupFolderIds: string[];
  maxUsersPerFolder: number;
  isActive: boolean;
  category: NotesCategory;
  notificationSchedule?: INotificationSchedule;
  createdAt: Date;
}

const NotificationScheduleSchema = new Schema<INotificationSchedule>(
  {
    enabled: { type: Boolean, default: false },
    intervalMinutes: { type: Number, default: 1440, min: 20, max: 10080 },
    currentRound: { type: Number, default: 0, min: 0 },
    maxRounds: { type: Number, default: 5, min: 0, max: 100 },
    nextRunAt: { type: Date, default: null },
    lastRunAt: { type: Date, default: null },
  },
  { _id: false }
);

const NotesProductSchema = new Schema<INotesProduct>({
  name: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  price: { type: Number, required: true, min: 1 },
  imageUrl: { type: String, default: '', trim: true },
  features: { type: String, default: '' },
  googleDriveFolderId: { type: String, required: true, trim: true },
  backupFolderIds: { type: [String], default: [] },
  maxUsersPerFolder: { type: Number, default: 450, min: 10, max: 550 },
  isActive: { type: Boolean, default: true },
  category: { type: String, enum: ['engineering', 'kea', 'others'], default: 'others' },
  notificationSchedule: { type: NotificationScheduleSchema, default: () => ({}) },
  createdAt: { type: Date, default: Date.now },
});

export default mongoose.models.NotesProduct ||
  mongoose.model<INotesProduct>('NotesProduct', NotesProductSchema);
