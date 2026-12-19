import mongoose from 'mongoose';

const taskSubmissionSchema = new mongoose.Schema(
  {
    taskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      required: true,
    },
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    summary: {
      type: String,
      required: [true, 'Submission summary is required'],
      trim: true,
      maxlength: 3000,
    },
    attachments: [
      {
        originalFileName: { type: String, required: true },
        storedFileName: { type: String, required: true },
        filePath: { type: String, required: true },
        mimeType: { type: String, default: '' },
        fileSize: { type: Number, default: 0 },
      },
    ],
    status: {
      type: String,
      enum: ['pending', 'approved', 'revision_requested'],
      default: 'pending',
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewComment: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

taskSubmissionSchema.index({ taskId: 1, createdAt: -1 });
taskSubmissionSchema.index({ submittedBy: 1, status: 1 });

export const TaskSubmission = mongoose.model('TaskSubmission', taskSubmissionSchema);
