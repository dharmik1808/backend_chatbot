const express = require('express');
const router = express.Router();
const Message = require('../models/Message');
const { Op, Sequelize } = require('sequelize');

// Simple hardcoded admin authentication
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';

// Admin login
router.post('/login', (req, res) => {
  const { username, password } = req.body;
  
  if (username === ADMIN_USERNAME && password === ADMIN_PASSWORD) {
    res.json({ success: true, message: 'Login successful' });
  } else {
    res.status(401).json({ success: false, message: 'Invalid credentials' });
  }
});

// Get dashboard stats
router.get('/stats', async (req, res) => {
  try {
    // Total unique sessions
    const totalSessions = await Message.findAll({
      attributes: [
        [Sequelize.fn('DISTINCT', Sequelize.col('sessionId')), 'sessionId']
      ],
      raw: true
    });
    const totalChats = totalSessions.length;

    // Active sessions (last 24 hours)
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    
    const activeSessions = await Message.findAll({
      where: {
        createdAt: {
          [Op.gte]: yesterday,
        },
      },
      attributes: [
        [Sequelize.fn('DISTINCT', Sequelize.col('sessionId')), 'sessionId']
      ],
      raw: true
    });
    const activeChats = activeSessions.length;

    // Active now (last 5 minutes)
    const fiveMinutesAgo = new Date();
    fiveMinutesAgo.setMinutes(fiveMinutesAgo.getMinutes() - 5);
    
    const activeNowSessions = await Message.findAll({
      where: {
        createdAt: {
          [Op.gte]: fiveMinutesAgo,
        },
      },
      attributes: [
        [Sequelize.fn('DISTINCT', Sequelize.col('sessionId')), 'sessionId']
      ],
      raw: true
    });
    const activeNow = activeNowSessions.length;

    res.json({
      totalChats,
      activeChats,
      activeNow,
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({ error: 'Failed to fetch stats', details: error.message });
  }
});

// Get all unique sessions with user info
router.get('/sessions', async (req, res) => {
  try {
    // Get all messages first
    const allMessages = await Message.findAll({
      order: [['createdAt', 'DESC']],
    });

    // Group by sessionId and extract user info
    const sessionMap = new Map();
    
    allMessages.forEach(msg => {
      if (!sessionMap.has(msg.sessionId)) {
        // Get username from the first user message in this session
        const userMessage = allMessages.find(m => 
          m.sessionId === msg.sessionId && m.sender === 'user' && m.userName
        );
        
        sessionMap.set(msg.sessionId, {
          sessionId: msg.sessionId,
          user: userMessage?.userName || 'User',
          username: userMessage?.userName || 'User', // For compatibility
          lastMessage: msg.message,
          lastMessageTime: msg.createdAt,
          timestamp: msg.createdAt,
          messageCount: 0,
          createdAt: msg.createdAt,
        });
      }
      const session = sessionMap.get(msg.sessionId);
      session.messageCount++;
      // Update last message if this one is newer
      if (new Date(msg.createdAt) > new Date(session.lastMessageTime)) {
        session.lastMessage = msg.message;
        session.lastMessageTime = msg.createdAt;
        session.timestamp = msg.createdAt;
      }
    });

    const sessions = Array.from(sessionMap.values()).sort(
      (a, b) => new Date(b.lastMessageTime) - new Date(a.lastMessageTime)
    );

    res.json(sessions);
  } catch (error) {
    console.error('Error fetching sessions:', error);
    res.status(500).json({ error: 'Failed to fetch sessions', details: error.message });
  }
});

// Get messages for a specific session
router.get('/sessions/:sessionId/messages', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const messages = await Message.findAll({
      where: { sessionId },
      order: [['createdAt', 'ASC']],
    });
    res.json(messages);
  } catch (error) {
    console.error('Error fetching messages:', error);
    res.status(500).json({ error: 'Failed to fetch messages' });
  }
});

// Get active sessions (sessions with messages in last 24 hours)
router.get('/sessions/active', async (req, res) => {
  try {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    const activeMessages = await Message.findAll({
      where: {
        createdAt: {
          [Op.gte]: yesterday,
        },
      },
      order: [['createdAt', 'DESC']],
    });

    // Group by sessionId
    const sessionMap = new Map();
    activeMessages.forEach(msg => {
      if (!sessionMap.has(msg.sessionId)) {
        const userMessage = activeMessages.find(m => 
          m.sessionId === msg.sessionId && m.sender === 'user' && m.userName
        );
        
        sessionMap.set(msg.sessionId, {
          sessionId: msg.sessionId,
          user: userMessage?.userName || 'User',
          username: userMessage?.userName || 'User',
          lastMessage: msg.message,
          lastMessageTime: msg.createdAt,
          timestamp: msg.createdAt,
        });
      } else {
        const session = sessionMap.get(msg.sessionId);
        if (new Date(msg.createdAt) > new Date(session.lastMessageTime)) {
          session.lastMessage = msg.message;
          session.lastMessageTime = msg.createdAt;
          session.timestamp = msg.createdAt;
        }
      }
    });

    const activeSessions = Array.from(sessionMap.values()).sort(
      (a, b) => new Date(b.lastMessageTime) - new Date(a.lastMessageTime)
    );

    res.json(activeSessions);
  } catch (error) {
    console.error('Error fetching active sessions:', error);
    res.status(500).json({ error: 'Failed to fetch active sessions' });
  }
});

module.exports = router;

