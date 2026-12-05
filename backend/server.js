const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const dotenv = require('dotenv');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const connectDB = require('./config/db');
const Chat = require('./models/Chat');
const { generateAIReply } = require('./services/aiService');

dotenv.config();
connectDB();

const app = express();
app.set('trust proxy', 1); // Render proxy ke liye zaroori

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

app.use(cors());
app.use(express.json());

// Rate Limiter (Day 10 Security)
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Per IP max 100 requests
  message: { message: 'Too many requests, please try again after 15 minutes.' },
});
app.use('/api', apiLimiter);

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/chat', require('./routes/chatRoutes'));

app.get('/', (req, res) => {
  res.send('AI Chatbot Backend API is running...');
});

// Real-Time Socket.io Events
io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on('send_message', async ({ userId, message, chatId, category = 'general' }) => {
    try {
      if (!message || !message.trim()) return;
      if (!userId) {
        socket.emit('chat_error', { message: 'User ID missing. Please log in again.' });
        return;
      }

      socket.emit('ai_typing', true);

      let chat;
      if (chatId) {
        chat = await Chat.findOne({ _id: chatId, userId });
      }

      if (!chat) {
        chat = await Chat.create({
          userId,
          title: message.slice(0, 40),
          category,
          messages: [],
        });
      }

      chat.messages.push({ sender: 'user', text: message });

      // Pichhle messages (history) ke saath AI reply generate karein
      const aiReplyText = await generateAIReply(message, category, chat.messages);
      chat.messages.push({ sender: 'ai', text: aiReplyText });

      await chat.save();

      socket.emit('ai_typing', false);
      socket.emit('receive_message', {
        chatId: chat._id,
        title: chat.title,
        reply: aiReplyText,
        messages: chat.messages,
      });
    } catch (error) {
      console.error('Socket send_message error:', error);
      socket.emit('ai_typing', false);
      socket.emit('chat_error', { message: error.message || 'Failed to generate AI reply' });
    }
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
app.use('/api/admin', require('./routes/adminRoutes'));