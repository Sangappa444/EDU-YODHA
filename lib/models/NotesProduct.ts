import mongoose, { Schema, Document } from 'mongoose';

export type NotesCategory = 'engineering' | 'kea' | 'others';

export interface INotesProduct extends Document {
  name: string;
  description: string;
  price: number; // INR
  googleDriveFolderId: string;
  isActive: boolean;
  category: NotesCategory;
  createdAt: Date;
}

const NotesProductSchema = new Schema<INotesProduct>({
  name: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  price: { type: Number, required: true, min: 1 },
  googleDriveFolderId: { type: String, required: true, trim: true },
  isActive: { type: Boolean, default: true },
  category: { type: String, enum: ['engineering', 'kea', 'others'], default: 'others' },
  createdAt: { type: Date, default: Date.now },
});

export default mongoose.models.NotesProduct ||
  mongoose.model<INotesProduct>('NotesProduct', NotesProductSchema);
