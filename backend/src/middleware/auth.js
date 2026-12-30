
const jwt = require('jsonwebtoken');

module.exports = (req, res, next) => {
  const header = req.headers.authorization || '';

  if (!header.startsWith('Bearer ')) {
    return res.status(401).json({
      message: 'Authentication token missing'
    });
  }

  const token = header.slice(7).trim();

  if (!token) {
    return res.status(401).json({
      message: 'Empty authentication token'
    });
  }

  try {
    req.user = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    next();

  } catch (error) {
    console.error('JWT verification error:', error.name);

    return res.status(401).json({
      message: error.name === 'TokenExpiredError'
        ? 'Your session has expired. Please log in again.'
        : 'Invalid authentication token.'
    });
  }
};
