import mongoose, { Schema, Document } from 'mongoose';

export interface INotesProduct extends Document {
  name: string;
  description: string;
  price: number; // INR
  googleDriveFolderId: string;
  isActive: boolean;
  createdAt: Date;
}

const NotesProductSchema = new Schema<INotesProduct>({
  name: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  price: { type: Number, required: true, min: 1 },
  googleDriveFolderId: { type: String, required: true, trim: true },
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now },
});

export default mongoose.models.NotesProduct ||
  mongoose.model<INotesProduct>('NotesProduct', NotesProductSchema);
