import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  type: { type: String, required: true, index: true },
  restaurant: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', default: null, index: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  data: { type: mongoose.Schema.Types.Mixed, default: {} },
  status: { type: String, default: 'active' }
}, { timestamps: true });
schema.index({ type: 1, restaurant: 1, createdAt: -1 });
export default mongoose.model('Record', schema);
