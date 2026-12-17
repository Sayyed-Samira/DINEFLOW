import jwt from 'jsonwebtoken';
import User from '../models/User.js';
export const protect = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.startsWith('Bearer ')
      ? req.headers.authorization.split(' ')[1] : null;
    if (!token) return res.status(401).json({ message: 'Please log in to continue.' });
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).populate('restaurant');
    if (!user) return res.status(401).json({ message: 'Account not found.' });
    if (user.status === 'suspended') return res.status(403).json({ message: 'Your account is suspended. Contact support.' });
    if (user.role !== 'admin' && user.status !== 'approved') return res.status(403).json({ message: 'Your account is awaiting Admin approval.' });
    req.user = user;
    next();
  } catch (error) { res.status(401).json({ message: 'Invalid or expired login session.' }); }
};
export const allow = (...roles) => (req, res, next) => roles.includes(req.user.role)
  ? next() : res.status(403).json({ message: 'You do not have permission to perform this action.' });
