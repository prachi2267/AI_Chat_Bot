const User = require('../models/User');
const Chat = require('../models/Chat');

// @route GET /api/admin/stats
const getAdminStats = async (req, res) => {
  try {
    const [totalUsers, totalChats, chats, recentUsers] = await Promise.all([
      User.countDocuments(),
      Chat.countDocuments(),
      Chat.find({}, 'category messages'),
      User.find({}, 'name email role createdAt').sort({ createdAt: -1 }).limit(10),
    ]);

    let totalMessages = 0;
    const categoryBreakdown = {
      general: 0,
      professional: 0,
      creative: 0,
      coding: 0,
    };

    for (const chat of chats) {
      const msgCount = Array.isArray(chat.messages) ? chat.messages.length : 0;
      totalMessages += msgCount;
      const cat = chat.category || 'general';
      categoryBreakdown[cat] = (categoryBreakdown[cat] || 0) + 1;
    }

    res.json({
      totalUsers,
      totalChats,
      totalMessages,
      categoryBreakdown,
      recentUsers,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { getAdminStats };