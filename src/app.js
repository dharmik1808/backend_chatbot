const express = require('express');
const app = express();
const cors = require('cors');
const adminRoutes = require('./routes/admin');

app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
    res.json({ message: 'Chatbot Backend API is running' });
});

// Admin routes
app.use('/api/admin', adminRoutes);

module.exports = app;