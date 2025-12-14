const Message = require('./models/Message');

const setupSocket = (io) => {
  io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    // Join a session room
    socket.on('join_session', async (sessionId) => {
      socket.join(sessionId);
      console.log(`User ${socket.id} joined session: ${sessionId}`);
      
      // Send chat history when user joins
      try {
        const messages = await Message.findAll({
          where: { sessionId },
          order: [['createdAt', 'ASC']],
        });
        socket.emit('chat_history', messages);
      } catch (error) {
        console.error('Error fetching chat history:', error);
      }
    });

    // Handle incoming messages
    socket.on('send_message', async (data) => {
      try {
        const { sessionId, message, sender, user } = data; // Added 'user'
        
        // Save message to database
        const newMessage = await Message.create({
          sessionId,
          message,
          sender, // 'user' or 'admin'
          userName: sender === 'user' ? user : null, // Store username for user messages
          timestamp: new Date(),
        });

        // Broadcast to all clients in the session
        io.to(sessionId).emit('receive_message', {
          id: newMessage.id,
          message: newMessage.message,
          sender: newMessage.sender,
          userName: newMessage.userName,
          sessionId: newMessage.sessionId,
          timestamp: newMessage.createdAt,
        });

        // Notify admin panel about new message
        io.emit('new_message_notification', {
          sessionId,
          userName: user || 'User',
          message: message.substring(0, 50), // Preview
        });
      } catch (error) {
        console.error('Error saving message:', error);
        socket.emit('error', { message: 'Failed to send message' });
      }
    });

    // Typing indicator
    socket.on('typing', (data) => {
      socket.to(data.sessionId).emit('user_typing', {
        sessionId: data.sessionId,
        isTyping: data.isTyping,
      });
    });

    socket.on('disconnect', () => {
      console.log('User disconnected:', socket.id);
    });
  });
};

module.exports = setupSocket;
