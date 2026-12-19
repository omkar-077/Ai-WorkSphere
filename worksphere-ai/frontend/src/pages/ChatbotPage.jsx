import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Send,
  Trash2,
  MessageSquare,
  FileText,
  CheckSquare,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { PageHeader } from '../components/UI';
import FormattedMessage from '../components/FormattedMessage';

const SUGGESTED_PROMPTS = [
  'Summarize my currently assigned tasks and upcoming deadlines.',
  'What is our company policy on annual and sick leave?',
  'Give me step-by-step guidance for my highest priority task.',
  'Are there any pending revisions or feedback on my submissions?',
];

export default function ChatbotPage() {
  const { user } = useAuth();
  const toast = useToast();
  const bottomRef = useRef(null);

  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingMsgs, setLoadingMsgs] = useState(false);

  const loadConversations = async () => {
    try {
      const { data } = await api.get('/conversations');
      setConversations(data.data.conversations || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  useEffect(() => {
    loadConversations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const selectConversation = async (id) => {
    setActiveId(id);
    setLoadingMsgs(true);
    try {
      const { data } = await api.get(`/conversations/${id}/messages`);
      setMessages(data.data.messages || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoadingMsgs(false);
    }
  };

  const handleNewChat = () => {
    setActiveId(null);
    setMessages([]);
    setInput('');
  };

  const handleDeleteConversation = async (id, e) => {
    e.stopPropagation();
    try {
      await api.delete(`/conversations/${id}`);
      setConversations((prev) => prev.filter((c) => c._id !== id));
      if (activeId === id) {
        setActiveId(null);
        setMessages([]);
      }
      toast.success('Conversation deleted.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleSend = async (customPrompt) => {
    const text = (customPrompt ?? input).trim();
    if (!text || sending) return;

    setInput('');
    setSending(true);
    const optimisticUserMsg = {
      _id: `temp-${Date.now()}`,
      role: 'user',
      content: text,
    };
    setMessages((prev) => [...prev, optimisticUserMsg]);

    try {
      const { data } = await api.post('/chat', {
        conversationId: activeId,
        message: text,
      });
      const { conversation, userMessage, assistantMessage } = data.data;
      setActiveId(conversation._id);
      setMessages((prev) => [
        ...prev.filter((m) => m._id !== optimisticUserMsg._id),
        userMessage,
        assistantMessage,
      ]);
      loadConversations();
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m._id !== optimisticUserMsg._id));
      toast.error(getErrorMessage(err, 'Failed to reach AI Assistant.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)]">
      <PageHeader
        title="AI Workplace Assistant"
        subtitle={`Grounded strictly in documents and tasks authorized for ${user?.fullName}.`}
      />

      <div className="flex-1 min-h-0 card overflow-hidden flex flex-col md:flex-row">
        {/* Conversations Sidebar */}
        <div className="w-full md:w-64 border-b md:border-b-0 md:border-r border-border flex flex-col bg-slate-50/50 max-h-44 md:max-h-none">
          <div className="p-3 border-b border-border">
            <button type="button" onClick={handleNewChat} className="btn-primary w-full text-xs">
              <Plus className="h-3.5 w-3.5" /> New Chat
            </button>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-border">
            {conversations.length === 0 ? (
              <p className="p-4 text-xs text-muted text-center">No saved sessions yet.</p>
            ) : (
              conversations.map((conv) => (
                <button
                  key={conv._id}
                  type="button"
                  onClick={() => selectConversation(conv._id)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-left text-xs transition-colors ${
                    activeId === conv._id
                      ? 'bg-surface font-medium text-ink'
                      : 'text-muted hover:bg-surface/70 hover:text-ink'
                  }`}
                >
                  <span className="truncate flex items-center gap-1.5">
                    <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{conv.title}</span>
                  </span>
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={(e) => handleDeleteConversation(conv._id, e)}
                    onKeyDown={(e) => e.key === 'Enter' && handleDeleteConversation(conv._id, e)}
                    className="text-slate-400 hover:text-error p-0.5 shrink-0"
                    title="Delete chat"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </span>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Chat Thread */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {loadingMsgs ? (
              <div className="flex items-center justify-center h-full text-sm text-muted gap-2">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading conversation...
              </div>
            ) : messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full max-w-lg mx-auto text-center">
                <div className="h-10 w-10 rounded-md border border-border bg-slate-50 flex items-center justify-center text-primary mb-3">
                  <MessageSquare className="h-5 w-5" />
                </div>
                <h2 className="text-sm font-semibold text-ink">How can I help with your work today?</h2>
                <p className="mt-1 text-xs text-muted">
                  Ask about company policies, department SOPs, or your assigned tasks. Responses cite authorized sources.
                </p>
                <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2 w-full">
                  {SUGGESTED_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => handleSend(prompt)}
                      className="rounded-md border border-border bg-bg p-2.5 text-left text-xs text-ink hover:bg-slate-100 transition-colors"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg._id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-lg px-4 py-3 text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-primary text-white'
                        : 'border border-border bg-slate-50 text-ink'
                    }`}
                  >
                    {msg.role === 'assistant' ? (
                      <FormattedMessage content={msg.content} />
                    ) : (
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    )}

                    {msg.role === 'assistant' && msg.groundingStatus === 'insufficient_context' && (
                      <p className="mt-2 flex items-center gap-1.5 text-xs text-warning">
                        <AlertCircle className="h-3.5 w-3.5" />
                        Insufficient authorized context to confirm additional details.
                      </p>
                    )}

                    {msg.role === 'assistant' && msg.sources?.length > 0 && (
                      <div className="mt-3 pt-2.5 border-t border-border space-y-1.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                          Sources
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.sources.map((src, idx) =>
                            src.sourceType === 'task' && src.taskId ? (
                              <Link
                                key={idx}
                                to={`/tasks/${src.taskId}`}
                                className="inline-flex items-center gap-1 rounded border border-border bg-surface px-2 py-1 text-[11px] text-primary hover:bg-slate-100"
                              >
                                <CheckSquare className="h-3 w-3" />
                                {src.title}
                              </Link>
                            ) : (
                              <span
                                key={idx}
                                title={src.snippet || ''}
                                className="inline-flex items-center gap-1 rounded border border-border bg-surface px-2 py-1 text-[11px] text-ink"
                              >
                                <FileText className="h-3 w-3 text-muted" />
                                {src.title}
                                {src.pageNumber ? ` (p. ${src.pageNumber})` : ''}
                              </span>
                            )
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}

            {sending && (
              <div className="flex justify-start">
                <div className="rounded-lg border border-border bg-slate-50 px-4 py-3 text-xs text-muted flex items-center gap-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Searching authorized knowledge base...
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="border-t border-border p-3 bg-surface flex items-end gap-2"
          >
            <textarea
              rows={1}
              className="input-field resize-none py-2"
              placeholder="Ask about company policies, SOPs, or your assigned tasks..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="btn-primary shrink-0 h-9 px-3.5"
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
