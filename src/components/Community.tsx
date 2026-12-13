import React, { useState, useEffect, useRef, useCallback } from 'react';
import { User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { toast } from 'sonner';
import { Send, MessageCircle, Trash2, Lock } from 'lucide-react';
import { communityMessageSchema, sanitizeText, getFirstZodError } from '@/lib/validation';

interface Message {
  id: string;
  user_id: string;
  user_name: string;
  message: string;
  created_at: string;
}

interface CommunityProps {
  user: User | null;
  userName: string;
}

const MIN_MESSAGE_INTERVAL_MS = 1500;
const BURST_WINDOW_MS = 10_000;
const BURST_MAX_MESSAGES = 5;

const Community = ({ user, userName }: CommunityProps) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recentSentTimestampsRef = useRef<number[]>([]);

  const fetchMessages = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('community_messages')
        .select('*')
        .order('created_at', { ascending: true })
        .limit(100);

      if (error) throw error;
      setMessages(data || []);
    } catch {
      toast.error('Failed to load messages');
    }
  }, []);

  useEffect(() => {
    fetchMessages();

    const channel = supabase
      .channel('community-messages')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'community_messages',
        },
        (payload) => {
          const incoming = payload.new as Message;
          setMessages((prev) =>
            prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
          );
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'community_messages',
        },
        (payload) => {
          setMessages((prev) => prev.filter((msg) => msg.id !== payload.old.id));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user) {
      toast.error('Please sign in to send messages');
      return;
    }

    const parsed = communityMessageSchema.safeParse({ message: newMessage });
    if (!parsed.success) {
      toast.error(getFirstZodError(parsed.error));
      return;
    }

    const now = Date.now();
    const recent = recentSentTimestampsRef.current.filter(
      (ts) => now - ts < BURST_WINDOW_MS
    );
    const lastSent = recent[recent.length - 1];
    if (lastSent && now - lastSent < MIN_MESSAGE_INTERVAL_MS) {
      toast.warning('You are sending messages too quickly. Please wait a moment.');
      return;
    }
    if (recent.length >= BURST_MAX_MESSAGES) {
      toast.warning('Rate limit reached. Please pause for a few seconds before sending more.');
      return;
    }

    setIsLoading(true);
    try {
      const safeUserName = sanitizeText(userName || 'Student', 80) || 'Student';
      const { error } = await supabase.from('community_messages').insert({
        user_id: user.id,
        user_name: safeUserName,
        message: parsed.data.message,
      });

      if (error) throw error;
      recentSentTimestampsRef.current = [...recent, now];
      setNewMessage('');
    } catch {
      toast.error('Failed to send message');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    if (!user) return;
    try {
      const { error } = await supabase
        .from('community_messages')
        .delete()
        .eq('id', messageId)
        .eq('user_id', user.id);

      if (error) throw error;
      toast.success('Message deleted');
    } catch {
      toast.error('Failed to delete message');
    }
  };

  const getInitials = (name: string) => {
    if (!name) return 'S';
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) {
      return 'Today';
    } else if (date.toDateString() === yesterday.toDateString()) {
      return 'Yesterday';
    }
    return date.toLocaleDateString();
  };

  const groupedMessages = messages.reduce(
    (groups: { [key: string]: Message[] }, message) => {
      const date = formatDate(message.created_at);
      if (!groups[date]) {
        groups[date] = [];
      }
      groups[date].push(message);
      return groups;
    },
    {}
  );

  return (
    <Card className="card-corporate h-[calc(100dvh-13.5rem)] min-h-[420px] max-h-[660px] flex flex-col bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800">
      <CardHeader className="border-b border-slate-200 dark:border-slate-800/80 px-4 sm:px-6 py-3.5 sm:py-4">
        <CardTitle className="flex items-center gap-2.5 text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-100">
          <div className="p-2 bg-indigo-50 dark:bg-indigo-950/60 rounded-xl shrink-0">
            <MessageCircle className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div className="min-w-0">
            <span className="block truncate">Campus Community Chat</span>
            <p className="text-xs text-slate-500 font-normal truncate">
              Authenticated student discussion & announcement channel
            </p>
          </div>
        </CardTitle>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col p-0 overflow-hidden">
        <ScrollArea className="flex-1 p-3 sm:p-6">
          {Object.entries(groupedMessages).map(([date, dateMessages]) => (
            <div key={date}>
              <div className="flex justify-center my-3 sm:my-4">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-full border border-slate-200 dark:border-slate-700">
                  {date}
                </span>
              </div>
              {dateMessages.map((msg) => {
                const isOwnMessage = user?.id === msg.user_id;
                return (
                  <div
                    key={msg.id}
                    className={`flex gap-2.5 sm:gap-3 mb-4 ${
                      isOwnMessage ? 'flex-row-reverse' : ''
                    }`}
                  >
                    <Avatar className="h-8 w-8 shrink-0 ring-1 ring-slate-200 dark:ring-slate-700">
                      <AvatarFallback
                        className={`text-xs font-bold ${
                          isOwnMessage
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {getInitials(msg.user_name)}
                      </AvatarFallback>
                    </Avatar>
                    <div
                      className={`flex flex-col max-w-[82%] sm:max-w-[420px] ${
                        isOwnMessage ? 'items-end' : 'items-start'
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate max-w-[140px] sm:max-w-none">
                          {msg.user_name}
                        </span>
                        <span className="text-[10px] text-slate-400 shrink-0">
                          {formatTime(msg.created_at)}
                        </span>
                        {isOwnMessage && (
                          <button
                            type="button"
                            onClick={() => handleDeleteMessage(msg.id)}
                            aria-label="Delete message"
                            className="p-0.5 text-slate-400 hover:text-red-500 transition-colors rounded"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <div
                        className={`px-3.5 py-2.5 rounded-2xl text-xs sm:text-sm ${
                          isOwnMessage
                            ? 'bg-indigo-600 text-white rounded-tr-xs shadow-xs'
                            : 'bg-slate-100 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 border border-slate-200/80 dark:border-slate-700/60 rounded-tl-xs'
                        }`}
                      >
                        <p className="break-words leading-relaxed">{msg.message}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full text-slate-400 py-14">
              <MessageCircle className="h-12 w-12 mb-2 text-slate-300 dark:text-slate-700" />
              <p className="text-sm font-medium text-center">
                No messages yet. Start the conversation!
              </p>
            </div>
          )}
          <div ref={messagesEndRef} />
        </ScrollArea>

        <div className="p-3 sm:p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40">
          {user ? (
            <form onSubmit={handleSendMessage} className="flex gap-2">
              <Input
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Type a message..."
                disabled={isLoading}
                className="flex-1 rounded-xl bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-base sm:text-xs h-10"
                maxLength={500}
              />
              <Button
                type="submit"
                disabled={isLoading || !newMessage.trim()}
                className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl h-10 px-3.5 sm:px-4 text-xs font-semibold shrink-0"
              >
                <Send className="h-4 w-4 sm:mr-1" />
                <span className="hidden sm:inline">Send</span>
              </Button>
            </form>
          ) : (
            <div className="flex items-center justify-center gap-2 text-slate-500 py-2">
              <Lock className="h-4 w-4" />
              <span className="text-xs">Sign in to join the conversation</span>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default Community;
