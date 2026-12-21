import mongoose, { Document, Schema } from 'mongoose';
import {
  buildUniqueKey,
  ClassId,
  MarksGrid,
  normalizeFullName,
  StudentStatus,
  VALID_CLASSES,
} from '../config/constants.js';

export interface IStudent extends Document {
  fullName: string;
  class: ClassId;
  rollNumber: number;
  uniqueKey: string;
  marks: MarksGrid | Record<string, never>;
  status: StudentStatus;
  submittedAt: Date | null;
  verifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const studentSchema = new Schema<IStudent>(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
    },
    class: {
      type: String,
      required: true,
      enum: VALID_CLASSES,
    },
    rollNumber: {
      type: Number,
      required: true,
    },
    uniqueKey: {
      type: String,
      required: true,
      unique: true,
    },
    marks: {
      type: Schema.Types.Mixed,
      default: {},
    },
    status: {
      type: String,
      enum: ['NOT_SUBMITTED', 'SUBMITTED', 'VERIFIED'],
      default: 'NOT_SUBMITTED',
    },
    submittedAt: {
      type: Date,
      default: null,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    minimize: false,
  }
);

studentSchema.index({ class: 1, rollNumber: 1 }, { unique: true });

studentSchema.pre('validate', function (next) {
  if (this.fullName) {
    this.fullName = normalizeFullName(this.fullName);
  }
  if (this.fullName && this.class && this.rollNumber !== undefined) {
    this.uniqueKey = buildUniqueKey(this.fullName, this.class, this.rollNumber);
  }
  next();
});

export const Student = mongoose.model<IStudent>('Student', studentSchema);
