import { z } from 'zod';
import { Conversation } from '../models/Conversation.js';
import { Message } from '../models/Message.js';
import { Task } from '../models/Task.js';
import { TaskSubmission } from '../models/TaskSubmission.js';
import { queryRagAssistant } from '../services/aiServiceClient.js';
import { ROLES } from '../utils/constants.js';
import { ApiError, asyncHandler, sendSuccess } from '../utils/http.js';

export const createConversationSchema = z.object({
  title: z.string().trim().min(1).max(150).optional(),
});

export const renameConversationSchema = z.object({
  title: z.string().trim().min(1).max(150),
});

export const sendChatSchema = z.object({
  conversationId: z.string().optional().nullable(),
  message: z.string().trim().min(1, 'Message cannot be empty.').max(2500),
});

export const listConversations = asyncHandler(async (req, res) => {
  const conversations = await Conversation.find({
    userId: req.user._id,
    isArchived: false,
  })
    .sort({ lastMessageAt: -1 })
    .limit(50);

  sendSuccess(res, { conversations });
});

export const createConversation = asyncHandler(async (req, res) => {
  const conversation = await Conversation.create({
    userId: req.user._id,
    title: req.body.title || 'New Conversation',
    lastMessageAt: new Date(),
  });
  sendSuccess(res, { conversation }, 'Conversation created.', 201);
});

export const getConversationMessages = asyncHandler(async (req, res) => {
  const conversation = await Conversation.findOne({
    _id: req.params.id,
    userId: req.user._id,
  });
  if (!conversation) throw new ApiError(404, 'Conversation not found.');

  const messages = await Message.find({
    conversationId: conversation._id,
    userId: req.user._id,
  }).sort({ createdAt: 1 });

  sendSuccess(res, { conversation, messages });
});

export const deleteConversation = asyncHandler(async (req, res) => {
  const conversation = await Conversation.findOne({
    _id: req.params.id,
    userId: req.user._id,
  });
  if (!conversation) throw new ApiError(404, 'Conversation not found.');

  await Promise.all([
    Message.deleteMany({ conversationId: conversation._id }),
    conversation.deleteOne(),
  ]);

  sendSuccess(res, null, 'Conversation deleted.');
});

export const renameConversation = asyncHandler(async (req, res) => {
  const conversation = await Conversation.findOne({
    _id: req.params.id,
    userId: req.user._id,
  });
  if (!conversation) throw new ApiError(404, 'Conversation not found.');

  conversation.title = req.body.title;
  await conversation.save();
  sendSuccess(res, { conversation }, 'Conversation renamed.');
});

async function buildPersonalTaskContext(user) {
  const taskFilter =
    user.role === ROLES.EMPLOYEE
      ? { assignedTo: user._id }
      : user.role === ROLES.MANAGER
      ? {
          $or: [
            { assignedTo: user._id },
            { createdBy: user._id },
            ...(user.departmentId ? [{ departmentId: user.departmentId }] : []),
          ],
        }
      : {};

  const tasks = await Task.find(taskFilter)
    .populate('assignedTo', 'fullName email')
    .sort({ deadline: 1 })
    .limit(user.role === ROLES.HR_ADMIN ? 25 : 15)
    .lean();

  const taskIds = tasks.map((t) => t._id);
  const mySubmissions = await TaskSubmission.find({
    taskId: { $in: taskIds },
    ...(user.role === ROLES.EMPLOYEE ? { submittedBy: user._id } : {}),
  })
    .sort({ createdAt: -1 })
    .limit(10)
    .lean();

  return {
    tasks: tasks.map((t) => ({
      taskId: t._id.toString(),
      title: t.title,
      description: (t.description || '').slice(0, 500),
      priority: t.priority,
      status: t.status,
      progress: t.progress,
      deadline: t.deadline ? new Date(t.deadline).toISOString().split('T')[0] : null,
      assignees: (t.assignedTo || []).map((a) => a.fullName),
    })),
    submissions: mySubmissions.map((s) => ({
      taskId: s.taskId.toString(),
      status: s.status,
      summary: (s.summary || '').slice(0, 300),
      reviewComment: s.reviewComment || '',
    })),
  };
}

export const sendChatMessage = asyncHandler(async (req, res) => {
  const { conversationId, message } = req.body;
  let conversation = null;

  if (conversationId) {
    conversation = await Conversation.findOne({
      _id: conversationId,
      userId: req.user._id,
    });
    if (!conversation) throw new ApiError(404, 'Conversation not found.');
  } else {
    conversation = await Conversation.create({
      userId: req.user._id,
      title: message.slice(0, 60) + (message.length > 60 ? '...' : ''),
      lastMessageAt: new Date(),
    });
  }

  const recentMessages = await Message.find({
    conversationId: conversation._id,
    userId: req.user._id,
  })
    .sort({ createdAt: -1 })
    .limit(8)
    .lean();

  const chatHistory = recentMessages.reverse().map((m) => ({
    role: m.role,
    content: m.content,
  }));

  const userMessage = await Message.create({
    conversationId: conversation._id,
    userId: req.user._id,
    role: 'user',
    content: message,
    groundingStatus: 'n/a',
  });

  // Personal knowledge strictly scoped to authenticated user's role & ownership
  const personalContext = await buildPersonalTaskContext(req.user);

  const ragResponse = await queryRagAssistant({
    query: message,
    userId: req.user._id.toString(),
    userName: req.user.fullName,
    role: req.user.role,
    departmentId: req.user.departmentId ? req.user.departmentId.toString() : null,
    jobTitle: req.user.jobTitle || '',
    chatHistory,
    personalTasks: personalContext.tasks,
    personalSubmissions: personalContext.submissions,
  });

  const assistantMessage = await Message.create({
    conversationId: conversation._id,
    userId: req.user._id,
    role: 'assistant',
    content: ragResponse.answer,
    sources: (ragResponse.sources || []).map((src) => ({
      sourceType: src.sourceType || 'document',
      documentId: src.documentId || null,
      taskId: src.taskId || null,
      title: src.title || 'Source',
      pageNumber: src.pageNumber ?? null,
      snippet: src.snippet || '',
      score: src.score ?? null,
    })),
    groundingStatus: ragResponse.groundingStatus || 'grounded',
  });

  conversation.lastMessageAt = new Date();
  if (conversation.title === 'New Conversation') {
    conversation.title = message.slice(0, 60) + (message.length > 60 ? '...' : '');
  }
  await conversation.save();

  sendSuccess(res, {
    conversation,
    userMessage,
    assistantMessage,
  });
});
