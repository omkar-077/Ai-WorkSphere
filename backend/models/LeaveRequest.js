import mongoose from 'mongoose';
import { LEAVE_STATUSES, LEAVE_TYPES } from '../utils/constants.js';

const leaveRequestSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
    },
    leaveType: {
      type: String,
      enum: LEAVE_TYPES,
      required: true,
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
    },
    totalDays: {
      type: Number,
      required: true,
      min: 0.5,
    },
    reason: {
      type: String,
      required: [true, 'Leave reason is required'],
      trim: true,
      maxlength: 1000,
    },
    status: {
      type: String,
      enum: LEAVE_STATUSES,
      default: 'Pending',
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewComment: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

leaveRequestSchema.index({ employeeId: 1, createdAt: -1 });
leaveRequestSchema.index({ departmentId: 1, status: 1 });
leaveRequestSchema.index({ status: 1, startDate: 1 });

export const LeaveRequest = mongoose.model('LeaveRequest', leaveRequestSchema);
