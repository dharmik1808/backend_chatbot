const { DataTypes } = require('sequelize');
const sequelize = require('../db');

const Message = sequelize.define('Message', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  sessionId: {
    type: DataTypes.STRING,
    allowNull: false,
    index: true,
  },
  sender: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: {
      isIn: [['user', 'admin']],
    },
  },
  userName: {
    type: DataTypes.STRING,
    allowNull: true, // Can be null for admin messages
  },
  message: {
    type: DataTypes.TEXT,
    allowNull: false,
  },
  timestamp: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
}, {
  timestamps: true,
  createdAt: 'createdAt',
  updatedAt: false,
});

module.exports = Message;