import mongoose from 'mongoose';

const taskCommentSchema = new mongoose.Schema(
  {
    taskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      required: true,
    },
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    content: {
      type: String,
      required: [true, 'Comment content is required'],
      trim: true,
      maxlength: 2000,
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
  },
  { timestamps: true }
);

taskCommentSchema.index({ taskId: 1, createdAt: 1 });

export const TaskComment = mongoose.model('TaskComment', taskCommentSchema);
