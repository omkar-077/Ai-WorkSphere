import mongoose from 'mongoose';
import { DOCUMENT_CATEGORIES, DOCUMENT_SCOPES } from '../utils/constants.js';

const documentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Document title is required'],
      trim: true,
      maxlength: 200,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    category: {
      type: String,
      enum: DOCUMENT_CATEGORIES,
      default: 'Other',
    },
    accessScope: {
      type: String,
      enum: DOCUMENT_SCOPES,
      required: true,
      default: 'organization',
    },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    originalFileName: {
      type: String,
      required: true,
    },
    storedFileName: {
      type: String,
      required: true,
    },
    filePath: {
      type: String,
      required: true,
    },
    fileType: {
      type: String,
      enum: ['pdf', 'docx', 'txt'],
      required: true,
    },
    fileSize: {
      type: Number,
      default: 0,
    },
    version: {
      type: Number,
      default: 1,
    },
    processingStatus: {
      type: String,
      enum: ['pending', 'processing', 'indexed', 'failed'],
      default: 'pending',
    },
    processingError: {
      type: String,
      default: '',
    },
    chunkCount: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

documentSchema.index({ accessScope: 1, departmentId: 1 });
documentSchema.index({ category: 1 });
documentSchema.index({ processingStatus: 1 });

export const Document = mongoose.model('Document', documentSchema);
