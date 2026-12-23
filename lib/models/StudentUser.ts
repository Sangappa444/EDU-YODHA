import mongoose, { Schema, Document } from 'mongoose';

export interface IStudentUser extends Document {
  googleId?: string;
  name: string;
  email: string;
  picture?: string;
  passwordHash?: string | null;
  role: string;
  college?: string;
  branch?: string;
  year?: string;
  referralCode?: string;
  walletBalance: number;
  totalReferralEarned: number;
  totalWalletUsed: number;
  referralCount: number;
  referralBlocked: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const StudentUserSchema = new Schema<IStudentUser>(
  {
    googleId: { type: String, default: '' },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true, unique: true },
    picture: { type: String, default: '' },
    passwordHash: { type: String, default: null },
    role: { type: String, default: 'student' },
    college: { type: String, default: '' },
    branch: { type: String, default: '' },
    year: { type: String, default: '' },
    referralCode: { type: String, unique: true, sparse: true, uppercase: true, trim: true },
    walletBalance: { type: Number, default: 0, min: 0 },
    totalReferralEarned: { type: Number, default: 0, min: 0 },
    totalWalletUsed: { type: Number, default: 0, min: 0 },
    referralCount: { type: Number, default: 0, min: 0 },
    referralBlocked: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'users' }
);

export default mongoose.models.StudentUser ||
  mongoose.model<IStudentUser>('StudentUser', StudentUserSchema);
