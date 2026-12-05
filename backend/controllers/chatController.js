const Chat = require('../models/Chat');
const { generateAIReply } = require('../services/aiService');

// @route POST /api/chat/send
const sendMessage = async (req, res) => {
  try {
    const { message, chatId, category = 'general' } = req.body;
    const userId = req.user?._id || req.user?.id;

    if (!message || !message.trim()) {
      return res.status(400).json({ message: 'Message cannot be empty' });
    }

    if (!userId) {
      return res.status(401).json({ message: 'User not authorized' });
    }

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

    const aiReplyText = await generateAIReply(message, category, chat.messages);
    chat.messages.push({ sender: 'ai', text: aiReplyText });

    await chat.save();

    res.status(200).json({
      chatId: chat._id,
      title: chat.title,
      reply: aiReplyText,
      messages: chat.messages,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route GET /api/chat/history
const getChatHistory = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id;
    const chats = await Chat.find({ userId }).sort({ updatedAt: -1 });
    res.json(chats);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route DELETE /api/chat/:id
const deleteChat = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id;
    const deleted = await Chat.findOneAndDelete({
      _id: req.params.id,
      userId,
    });

    if (!deleted) {
      return res.status(404).json({ message: 'Chat not found' });
    }

    res.json({ message: 'Chat deleted successfully', id: req.params.id });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { sendMessage, getChatHistory, deleteChat };