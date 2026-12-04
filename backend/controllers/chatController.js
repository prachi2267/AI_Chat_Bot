const Chat = require('../models/Chat');
const { generateAIReply } = require('../services/aiService');

// @route POST /api/chat/send
const sendMessage = async (req, res) => {
  try {
    const { message, chatId, category = 'general' } = req.body;

    if (!message || !message.trim()) {
      return res.status(400).json({ message: 'Message cannot be empty' });
    }

    let chat;
    if (chatId) {
      chat = await Chat.findOne({ _id: chatId, userId: req.user._id });
    }

    if (!chat) {
      chat = await Chat.create({
        userId: req.user._id,
        title: message.slice(0, 40),
        category,
        messages: []
      });
    }

    chat.messages.push({ sender: 'user', text: message });

    const aiReplyText = await generateAIReply(message, category);
    chat.messages.push({ sender: 'ai', text: aiReplyText });

    await chat.save();

    res.status(200).json({
      chatId: chat._id,
      title: chat.title,
      reply: aiReplyText,
      messages: chat.messages
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route GET /api/chat/history
const getChatHistory = async (req, res) => {
  try {
    const chats = await Chat.find({ userId: req.user._id }).sort({ updatedAt: -1 });
    res.json(chats);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { sendMessage, getChatHistory };