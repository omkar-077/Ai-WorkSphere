import mongoose from 'mongoose';

const sourceSchema = new mongoose.Schema(
  {
    sourceType: {
      type: String,
      enum: ['document', 'task', 'profile'],
      required: true,
    },
    documentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Document',
      default: null,
    },
    taskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      default: null,
    },
    title: { type: String, required: true },
    pageNumber: { type: Number, default: null },
    snippet: { type: String, default: '' },
    score: { type: Number, default: null },
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    role: {
      type: String,
      enum: ['user', 'assistant'],
      required: true,
    },
    content: {
      type: String,
      required: true,
    },
    sources: [sourceSchema],
    groundingStatus: {
      type: String,
      enum: ['grounded', 'insufficient_context', 'n/a'],
      default: 'n/a',
    },
  },
  { timestamps: true }
);

messageSchema.index({ conversationId: 1, createdAt: 1 });
messageSchema.index({ userId: 1 });

export const Message = mongoose.model('Message', messageSchema);
