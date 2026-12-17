import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true }, description: String,
  address: String, phone: String, cuisine: String, image: String,
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  status: { type: String, enum: ['pending','approved','suspended'], default: 'pending' }
}, { timestamps: true });
export default mongoose.model('Restaurant', schema);
