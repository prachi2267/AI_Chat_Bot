'use client';
import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { io, Socket } from 'socket.io-client';
import ReactMarkdown from 'react-markdown';
import API from '../utils/api';

interface Message {
  sender: 'user' | 'ai';
  text: string;
  rating?: 'up' | 'down' | null;
}

interface ChatSession {
  _id: string;
  title: string;
  category?: string;
  messages: Message[];
}

export default function ChatPage() {
  const [chats, setChats] = useState<ChatSession[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [category, setCategory] = useState('general');
  const [botName, setBotName] = useState('AI Chat Assistant');
  const [darkMode, setDarkMode] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [deletingChatId, setDeletingChatId] = useState<string | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const router = useRouter();

  const getUserId = (): string | null => {
    try {
      const userStr = localStorage.getItem('user');
      if (userStr) {
        const userObj = JSON.parse(userStr);
        if (userObj?._id || userObj?.id) return userObj._id || userObj.id;
      }
      const token = localStorage.getItem('token');
      if (token) {
        const payload = JSON.parse(atob(token.split('.')[1]));
        return payload?.id || payload?._id || null;
      }
    } catch {
      return null;
    }
    return null;
  };

  const fetchHistory = async () => {
    try {
      const { data } = await API.get('/chat/history');
      if (Array.isArray(data)) {
        setChats(data);
        if (data.length > 0 && !activeChatId) {
          setActiveChatId(data[0]._id);
          setMessages(data[0].messages || []);
          setCategory(data[0].category || 'general');
        }
      }
    } catch (err: any) {
      if (err.response?.status === 401) {
        localStorage.removeItem('token');
        router.push('/login');
      }
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }

    const savedBotName = localStorage.getItem('botName');
    if (savedBotName) setBotName(savedBotName);

    fetchHistory();

    const socket = io(process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:5000', {
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('connect_error', (err) => {
      console.error('Socket connect_error:', err.message);
    });

    socket.on('ai_typing', (status: boolean) => {
      setLoading(status);
    });

    socket.on('receive_message', (data) => {
      setActiveChatId(data.chatId);
      setMessages(data.messages || []);
      fetchHistory();
    });

    socket.on('chat_error', (err) => {
      setLoading(false);
      setMessages((prev) => [
        ...prev,
        { sender: 'ai', text: err.message || 'Error: AI response nahi mil paya.' },
      ]);
    });

    return () => {
      socket.disconnect();
    };
  }, [router]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSelectChat = (chat: ChatSession) => {
    setActiveChatId(chat._id);
    setMessages(chat.messages || []);
    setCategory(chat.category || 'general');
    setSidebarOpen(false);
  };

  const handleNewChat = () => {
    setActiveChatId(null);
    setMessages([]);
    setCategory('general');
    setSidebarOpen(false);
  };

  const handleDeleteChat = async (e: React.MouseEvent, chatId: string) => {
    e.stopPropagation();
    if (deletingChatId) return;

    setDeletingChatId(chatId);
    try {
      await API.delete(`/chat/${chatId}`);
      const remaining = chats.filter((c) => c._id !== chatId);
      setChats(remaining);

      if (activeChatId === chatId) {
        if (remaining.length > 0) {
          setActiveChatId(remaining[0]._id);
          setMessages(remaining[0].messages || []);
          setCategory(remaining[0].category || 'general');
        } else {
          setActiveChatId(null);
          setMessages([]);
          setCategory('general');
        }
      }
    } catch (err) {
      console.error('Failed to delete chat:', err);
    } finally {
      setDeletingChatId(null);
    }
  };

  const handleCopyMessage = async (text: string, index: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIndex(index);
      setTimeout(() => {
        setCopiedIndex((prev) => (prev === index ? null : prev));
      }, 1500);
    } catch (err) {
      console.error('Copy failed:', err);
    }
  };

  const handleRenameBot = () => {
    const newName = prompt('Enter custom chatbot name:', botName);
    if (newName && newName.trim()) {
      setBotName(newName.trim());
      localStorage.setItem('botName', newName.trim());
    }
  };

  const handleRateMessage = (index: number, rating: 'up' | 'down') => {
    setMessages((prev) =>
      prev.map((msg, i) =>
        i === index ? { ...msg, rating: msg.rating === rating ? null : rating } : msg
      )
    );
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userText = input.trim();
    const userId = getUserId();

    setInput('');
    setMessages((prev) => [...prev, { sender: 'user', text: userText }]);

    if (!userId) {
      setMessages((prev) => [
        ...prev,
        {
          sender: 'ai',
          text: 'User ID nahi mili. Kripya Logout karke dobara Login karein.',
        },
      ]);
      return;
    }

    if (!socketRef.current || !socketRef.current.connected) {
      setMessages((prev) => [
        ...prev,
        {
          sender: 'ai',
          text: 'Server socket se connection nahi ban paaya. Kripya page refresh karein.',
        },
      ]);
      return;
    }

    socketRef.current.emit('send_message', {
      userId,
      message: userText,
      chatId: activeChatId,
      category,
    });
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    router.push('/login');
  };

  return (
    <div
      className={`flex h-screen w-full overflow-x-hidden ${
        darkMode ? 'bg-gray-950 text-white' : 'bg-gray-100 text-gray-900'
      }`}
    >
      {/* Left Sidebar - Chat History */}
      <aside
        className={`${
          sidebarOpen ? 'fixed inset-y-0 left-0 z-50 flex' : 'hidden'
        } md:static md:flex flex-col w-64 shrink-0 border-r p-4 ${
          darkMode ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-200'
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-4">
          <button
            onClick={handleNewChat}
            className="flex-1 py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-medium text-sm transition"
          >
            + New Chat
          </button>
          <button
            onClick={() => setSidebarOpen(false)}
            className="md:hidden px-2.5 py-2 text-xs rounded-lg border border-gray-700"
          >
            ✕
          </button>
        </div>

        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
          Recent Chats
        </p>

        <div className="flex-1 overflow-y-auto space-y-1.5">
          {historyLoading ? (
            <p className="text-xs text-gray-500">Loading...</p>
          ) : chats.length === 0 ? (
            <p className="text-xs text-gray-500">No previous chats</p>
          ) : (
            chats.map((chat) => (
              <div
                key={chat._id}
                onClick={() => handleSelectChat(chat)}
                className={`group flex items-center justify-between gap-2 w-full text-left px-3 py-2.5 rounded-lg text-sm cursor-pointer transition ${
                  activeChatId === chat._id
                    ? darkMode
                      ? 'bg-gray-800 text-blue-400 font-medium'
                      : 'bg-blue-50 text-blue-600 font-medium'
                    : darkMode
                    ? 'text-gray-300 hover:bg-gray-800/60'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                <span className="truncate flex-1">{chat.title || 'Untitled Chat'}</span>
                <button
                  type="button"
                  onClick={(e) => handleDeleteChat(e, chat._id)}
                  disabled={deletingChatId === chat._id}
                  title="Delete chat"
                  className="text-xs text-gray-400 hover:text-red-400 px-1 py-0.5 rounded transition shrink-0"
                >
                  {deletingChatId === chat._id ? '...' : '🗑️'}
                </button>
              </div>
            ))
          )}
        </div>
      </aside>

      {/* Main Chat Area */}
      <div className="flex flex-col flex-1 min-w-0">
        <header
          className={`flex flex-wrap items-center justify-between gap-2 px-3 md:px-6 py-3 md:py-4 border-b ${
            darkMode ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-200'
          }`}
        >
          <div className="flex items-center gap-2 md:gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className={`md:hidden px-2.5 py-1.5 text-xs rounded-lg border shrink-0 ${
                darkMode ? 'border-gray-700 text-gray-200' : 'border-gray-300 text-gray-800'
              }`}
            >
              ☰
            </button>
            <h1
              onClick={handleRenameBot}
              title="Click to rename bot"
              className="text-base md:text-xl font-bold text-blue-500 cursor-pointer hover:underline truncate"
            >
              {botName}
            </h1>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className={`border text-xs rounded-lg px-2 py-1.5 focus:outline-none shrink-0 ${
                darkMode
                  ? 'bg-gray-800 border-gray-700 text-gray-200'
                  : 'bg-gray-100 border-gray-300 text-gray-800'
              }`}
            >
              <option value="general">General</option>
              <option value="professional">Professional</option>
              <option value="creative">Creative</option>
              <option value="coding">Coding</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 md:gap-2 shrink-0">
            <button
              onClick={() => setDarkMode(!darkMode)}
              className={`px-2.5 md:px-3 py-1.5 text-xs rounded-lg border transition ${
                darkMode
                  ? 'bg-gray-800 border-gray-700 text-gray-200 hover:bg-gray-700'
                  : 'bg-gray-100 border-gray-300 text-gray-800 hover:bg-gray-200'
              }`}
            >
              {darkMode ? 'Light' : 'Dark'}
            </button>
            <button
              onClick={handleNewChat}
              className="md:hidden px-2.5 py-1.5 text-xs bg-blue-600 text-white rounded-lg"
            >
              + New
            </button>
            <button
              onClick={handleLogout}
              className="px-2.5 md:px-3 py-1.5 text-xs bg-red-600/20 text-red-500 hover:bg-red-600/30 rounded-lg transition"
            >
              Logout
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-4 md:p-6 space-y-4 max-w-4xl w-full mx-auto">
          {messages.length === 0 ? (
            <div className="text-center text-gray-400 mt-20">
              <h2 className="text-2xl font-semibold mb-2">How can I help you today?</h2>
              <p className="text-sm">Neeche apna message type karke conversation shuru karein.</p>
            </div>
          ) : (
            messages.map((msg, idx) => {
              const isUser = msg.sender === 'user';
              return (
                <div key={idx} className={`flex min-w-0 ${isUser ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`min-w-0 max-w-[90%] sm:max-w-[80%] px-4 py-3 rounded-2xl text-sm leading-relaxed break-words ${
                      isUser
                        ? 'bg-blue-600 text-white rounded-br-none whitespace-pre-wrap'
                        : darkMode
                        ? 'bg-gray-800 text-gray-100 border border-gray-700 rounded-bl-none prose prose-sm sm:prose-base prose-invert max-w-none [&_pre]:overflow-x-auto'
                        : 'bg-white text-gray-900 border border-gray-200 rounded-bl-none prose prose-sm sm:prose-base max-w-none [&_pre]:overflow-x-auto'
                    }`}
                  >
                    {isUser ? (
                      msg.text
                    ) : (
                      <div className="min-w-0 break-words">
                        <ReactMarkdown>{msg.text}</ReactMarkdown>
                        <div className="flex items-center gap-2 mt-2 pt-1.5 border-t border-gray-700/40 text-xs">
                          <button
                            type="button"
                            onClick={() => handleRateMessage(idx, 'up')}
                            className={`px-1.5 py-0.5 rounded transition ${
                              msg.rating === 'up'
                                ? 'bg-green-600/30 text-green-400'
                                : 'text-gray-400 hover:text-gray-200'
                            }`}
                            title="Helpful"
                          >
                            👍
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRateMessage(idx, 'down')}
                            className={`px-1.5 py-0.5 rounded transition ${
                              msg.rating === 'down'
                                ? 'bg-red-600/30 text-red-400'
                                : 'text-gray-400 hover:text-gray-200'
                            }`}
                            title="Not helpful"
                          >
                            👎
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopyMessage(msg.text, idx)}
                            className="px-2 py-0.5 rounded text-gray-400 hover:text-gray-200 hover:bg-gray-700/40 transition"
                            title="Copy response"
                          >
                            {copiedIndex === idx ? 'Copied!' : 'Copy'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}

          {loading && (
            <div className="flex justify-start">
              <div
                className={`px-4 py-3 rounded-2xl text-sm animate-pulse ${
                  darkMode ? 'bg-gray-800 text-gray-400' : 'bg-gray-200 text-gray-600'
                }`}
              >
                {botName} is typing...
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </main>

        <form
          onSubmit={handleSend}
          className={`p-3 sm:p-4 border-t ${
            darkMode ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-200'
          }`}
        >
          <div className="max-w-4xl mx-auto flex gap-2 sm:gap-3">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask anything..."
              className={`min-w-0 flex-1 p-3 rounded-xl border focus:outline-none focus:border-blue-500 text-sm ${
                darkMode
                  ? 'bg-gray-800 border-gray-700 text-white'
                  : 'bg-gray-100 border-gray-300 text-gray-900'
              }`}
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="px-4 sm:px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 rounded-xl font-medium text-sm transition shrink-0"
            >
              Send
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}