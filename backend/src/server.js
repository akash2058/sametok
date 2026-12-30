
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const mongoose = require('mongoose');
const rateLimit = require('express-rate-limit');
const path = require('node:path');

const errorHandler = require('./middleware/errorHandler');

const app = express();

// 1. Security
app.use(helmet({
  crossOriginResourcePolicy: {
    policy: 'cross-origin'
  }
}));

// 2. CORS
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true
}));

// 3. Request parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// 4. Logging
app.use(morgan('dev'));

// 5. Rate limiting
app.use(rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  message: {
    message: 'Too many requests. Please try again later.'
  }
}));

// 6. Local video storage
app.use(
  '/uploads',
  express.static(
    path.join(__dirname, '../uploads')
  )
);

// 7. Root route
app.get('/', (req, res) => {
  res.json({
    message: 'Sametok API is running successfully!'
  });
});

// 8. Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    database: mongoose.connection.readyState === 1
      ? 'connected'
      : 'disconnected'
  });
});

// 9. API routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/videos', require('./routes/videos'));
app.use('/api/users', require('./routes/users'));

// 10. Error handler
app.use(errorHandler);

// 11. Unknown route handler
app.use((req, res) => {
  res.status(404).json({
    message: `Route not found: ${req.method} ${req.originalUrl}`
  });
});

// 12. Start backend
const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error('MONGO_URI is missing from .env');
    }

    await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 15000
    });

    console.log('MongoDB connected successfully');

    app.listen(PORT, () => {
      console.log(`API running on http://localhost:${PORT}`);
    });

  } catch (err) {
    console.error('Server startup failed:', err.message);
    process.exit(1);
  }
}

startServer();
