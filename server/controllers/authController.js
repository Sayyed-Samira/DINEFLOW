import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Restaurant from '../models/Restaurant.js';
const tokenFor = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '7d' });
const safeUser = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role, status: u.status, restaurant: u.restaurant?._id || u.restaurant || null });
export const register = async (req, res) => {
  try {
    const { name, email, password, role = 'customer', phone, restaurantName, address, cuisine } = req.body;
    if (!name || !email || !password) return res.status(400).json({ message: 'Name, email and password are required.' });
    if (!['customer','owner'].includes(role)) return res.status(400).json({ message: 'Only customers and restaurant owners can self-register.' });
    if (password.length < 8) return res.status(400).json({ message: 'Password must contain at least 8 characters.' });
    if (await User.findOne({ email: email.toLowerCase() })) return res.status(409).json({ message: 'An account with this email already exists.' });
    const user = await User.create({
      name,
     email,
      password: await bcrypt.hash(password, 12),
     role,
     phone,
     status: role === 'owner' ? 'pending' : 'approved'
    });
    if (role === 'owner') {
      if (!restaurantName) { await User.findByIdAndDelete(user._id); return res.status(400).json({ message: 'Restaurant name is required for owner registration.' }); }
      const restaurant = await Restaurant.create({ name: restaurantName, address, cuisine, owner: user._id, status: 'pending' });
      user.restaurant = restaurant._id; await user.save();
    }
    res.status(201).json({
      message: role === 'owner'
      ? 'Registration submitted. Your account is pending Admin approval.'
       : 'Registration successful. You can now log in.',
      user: safeUser(user)
    });
  } catch (e) { res.status(500).json({ message: e.message || 'Registration failed.' }); }
};
export const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: (email || '').toLowerCase() }).select('+password').populate('restaurant');
    if (!user || !(await bcrypt.compare(password || '', user.password))) return res.status(401).json({ message: 'Invalid email or password.' });
    if (user.status === 'suspended') return res.status(403).json({ message: 'This account is suspended. Contact the platform Admin.' });
    if (user.status !== 'approved' && user.role !== 'admin') return res.status(403).json({ message: 'Your registration is awaiting Admin approval.' });
    res.json({ token: tokenFor(user._id), user: safeUser(user) });
  } catch (e) { res.status(500).json({ message: 'Login failed.' }); }
};
export const me = (req, res) => res.json({ user: safeUser(req.user) });
