import mongoose from 'mongoose';
import { DOCUMENT_SCOPES } from '../utils/constants.js';

const documentChunkSchema = new mongoose.Schema(
  {
    documentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Document',
      required: true,
    },
    documentTitle: {
      type: String,
      required: true,
    },
    content: {
      type: String,
      required: true,
    },
    embedding: {
      type: [Number],
      default: [],
    },
    pageNumber: {
      type: Number,
      default: null,
    },
    chunkIndex: {
      type: Number,
      required: true,
    },
    accessScope: {
      type: String,
      enum: DOCUMENT_SCOPES,
      required: true,
    },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

documentChunkSchema.index({ documentId: 1, chunkIndex: 1 });
documentChunkSchema.index({ accessScope: 1, departmentId: 1 });

export const DocumentChunk = mongoose.model('DocumentChunk', documentChunkSchema);
