import express from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import Record from '../models/Record.js';
import User from '../models/User.js';
import Restaurant from '../models/Restaurant.js';
import { protect, allow } from '../middleware/authMiddleware.js';
const router = express.Router();
router.use(protect);
const types = ['category','menu','table','reservation','order','inventory','invoice','payment','staff'];
const ownerRoles = ['owner'];
const staffRoles = ['owner','chef','waiter'];
const restaurantId = (req) => req.user.restaurant?._id || req.user.restaurant;
const scope = (req) => req.user.role === 'admin' ? {} : { restaurant: restaurantId(req) };
const canRead = (type, role) => ({
  category: ['admin','owner','customer'], menu: ['owner','customer'], table: ['owner','waiter','customer'],
  reservation: ['owner','waiter','customer'], order: ['owner','chef','waiter','customer'],
  inventory: ['owner'], invoice: ['owner','customer'], payment: ['admin','owner','customer'], staff: ['owner']
}[type] || []).includes(role);
router.get('/public/restaurants', async (req,res)=>res.json({restaurants:await Restaurant.find({status:'approved'}).select('name cuisine description address image')}));
router.get('/public/restaurants/:id/menu', async (req,res)=>{const restaurant=await Restaurant.findOne({_id:req.params.id,status:'approved'});if(!restaurant)return res.status(404).json({message:'Restaurant not found.'});const records=await Record.find({type:'menu',restaurant:restaurant._id});res.json({restaurant,records});});
router.get('/public/restaurants/:id/tables',async(req,res)=>{const restaurant=await Restaurant.findOne({_id:req.params.id,status:'approved'});if(!restaurant)return res.status(404).json({message:'Restaurant not found.'});const tables=await Record.find({type:'table',restaurant:restaurant._id,'data.status':{$nin:['occupied','maintenance']}});res.json({tables});});
router.get('/dashboard', async (req,res) => {
  try {
    const s = scope(req); const role=req.user.role;
    if (role==='admin') {
      const [users, restaurants, orders, payments] = await Promise.all([
        User.countDocuments(), Restaurant.countDocuments(), Record.countDocuments({type:'order'}), Record.countDocuments({type:'payment'})
      ]);
      const pendingOwners=await User.countDocuments({role:'owner',status:'pending'});
      const pendingCustomers=await User.countDocuments({role:'customer',status:'pending'});
      return res.json({stats:{users,restaurants,orders,payments,pendingOwners,pendingCustomers}});
    }
    const rid=restaurantId(req); const [orders,reservations,menu,tables,inventory,payments]=await Promise.all([
      Record.countDocuments({type:'order',restaurant:rid}), Record.countDocuments({type:'reservation',restaurant:rid}),
      Record.countDocuments({type:'menu',restaurant:rid}), Record.countDocuments({type:'table',restaurant:rid}),
      Record.countDocuments({type:'inventory',restaurant:rid}), Record.countDocuments({type:'payment',restaurant:rid})
    ]);
    const mine = role==='customer' ? {customer:req.user._id} : {};
    const myOrders=await Record.countDocuments({type:'order',...mine,...(role==='customer'?{}:{restaurant:rid})});
    const myReservations=role==='customer'?await Record.countDocuments({type:'reservation',customer:req.user._id}):reservations;
    const myPayments=role==='customer'?await Record.countDocuments({type:'payment',customer:req.user._id}):payments;
    res.json({stats:{orders:role==='customer'?myOrders:orders,reservations:myReservations,menu,tables,inventory,payments:myPayments}});
  } catch(e){res.status(500).json({message:e.message});}
});
router.get('/admin/users',allow('admin'),async(req,res)=>{
  const users=await User.find().select('-password').populate('restaurant','name').sort({createdAt:-1}); res.json({users});
});
router.patch('/admin/users/:id/status',allow('admin'),async(req,res)=>{
  const {status}=req.body; if(!['approved','suspended','pending'].includes(status)) return res.status(400).json({message:'Invalid status.'});
  const user=await User.findByIdAndUpdate(req.params.id,{status},{new:true}).select('-password');
  if(!user)return res.status(404).json({message:'User not found.'});
  if(user.role==='owner' && user.restaurant) await Restaurant.findByIdAndUpdate(user.restaurant,{status});
  res.json({user});
});
router.get('/admin/restaurants',allow('admin'),async(req,res)=>res.json({restaurants:await Restaurant.find().populate('owner','name email').sort({createdAt:-1})}));
router.patch('/admin/restaurants/:id/status',allow('admin'),async(req,res)=>{
  const {status}=req.body; if(!['approved','suspended','pending'].includes(status))return res.status(400).json({message:'Invalid status.'});
  const r=await Restaurant.findByIdAndUpdate(req.params.id,{status},{new:true}); if(!r)return res.status(404).json({message:'Restaurant not found.'});
  await User.findByIdAndUpdate(r.owner,{status}); res.json({restaurant:r});
});
router.get('/records/:type',async(req,res)=>{
  const {type}=req.params; if(!types.includes(type)||!canRead(type,req.user.role))return res.status(403).json({message:'You cannot view this section.'});
  let filter=req.user.role==='customer'?{type}:{type,...scope(req)};
  if(req.user.role==='customer' && type==='menu'){const active=await Restaurant.find({status:'approved'}).select('_id');filter.restaurant={$in:active.map(x=>x._id)};}
  else if(req.user.role==='admin' && type==='category'){filter.restaurant=null;}
  else if(req.user.role==='owner' && type==='category'){filter={$and:[{type},{ $or:[{restaurant:restaurantId(req)},{restaurant:null}]}]};}
  else if(req.user.role==='customer' && type==='category'){/* platform and restaurant categories are visible */}
  else if(req.user.role==='customer') filter.customer=req.user._id;
  if(type==='table' && req.user.role==='waiter')filter['data.assignedWaiter']=req.user.email;
  if(type==='staff' && req.user.role==='owner'){const staff=await User.find({restaurant:restaurantId(req),role:{$in:['chef','waiter']}}).select('name email role status createdAt').sort({createdAt:-1});return res.json({records:staff.map(u=>({_id:u._id,status:u.status,createdAt:u.createdAt,data:{name:u.name,email:u.email,role:u.role,status:u.status}}))});}
  const records=await Record.find(filter).populate('customer','name email').sort({createdAt:-1}).limit(250);
  res.json({records});
});
router.post('/records/:type',async(req,res)=>{
  const {type}=req.params; if(!types.includes(type))return res.status(404).json({message:'Unknown module.'});
  const allowed={category:['admin','owner'],menu:['owner'],table:['owner'],reservation:['customer','owner','waiter'],order:['customer','waiter','owner'],inventory:['owner'],invoice:['owner'],payment:['owner'],staff:['owner']};
  if(!allowed[type]?.includes(req.user.role))return res.status(403).json({message:'You cannot create this record.'});
  const rid=type==='category'&&req.user.role==='admin'?null:(req.user.role==='customer'?(req.body.restaurant||null):restaurantId(req));
  if(req.user.role==='customer' && ['reservation','order','payment'].includes(type)){const chosen=await Restaurant.findOne({_id:rid,status:'approved'});if(!chosen)return res.status(400).json({message:'Choose an approved restaurant first.'});}
  if(req.user.role!=='admin' && req.user.role!=='customer' && !rid)return res.status(400).json({message:'Your account is not linked to an approved restaurant.'});
  const data={...req.body}; delete data.restaurant; delete data.role; delete data.password;
  let customer=null;
  if(type==='reservation'||type==='order'||type==='payment'||type==='invoice') customer=req.user.role==='customer'?req.user._id:(req.body.customer||null);
  if(type==='staff'){
    const {name,email,password,role,phone}=req.body;
    if(!['chef','waiter'].includes(role))return res.status(400).json({message:'Staff role must be Chef or Waiter.'});
    if(!name||!email||!password||password.length<8)return res.status(400).json({message:'Name, email and a password of at least 8 characters are required.'});
    if(await User.findOne({email:email.toLowerCase()}))return res.status(409).json({message:'Email already exists.'});
    const staff=await User.create({name,email,password:await bcrypt.hash(password,12),role,status:'approved',restaurant:rid,phone});
    return res.status(201).json({staff:{id:staff._id,name:staff.name,email:staff.email,role:staff.role,status:staff.status}});
  }
  if(type==='order') {
    data.status='received';data.items=Array.isArray(data.items)?data.items:[];
    if(req.user.role==='customer'){
      if(!data.items.length)return res.status(400).json({message:'Add at least one menu item to your cart.'});
      const verifiedItems=[];let verifiedTotal=0;
      for(const item of data.items){const menuItem=await Record.findOne({_id:item.menuItemId,type:'menu',restaurant:rid});if(!menuItem)return res.status(400).json({message:'One of the selected menu items is unavailable.'});const quantity=Math.max(1,Math.min(20,Number(item.quantity||1)));const price=Number(menuItem.data.price||0);verifiedItems.push({menuItemId:menuItem._id,name:menuItem.data.name,quantity,price});verifiedTotal+=price*quantity;}
      data.items=verifiedItems;data.total=verifiedTotal;
    }else{data.total=Number(data.total||0);}
  }
  if(type==='reservation') {
    if(!data.date||!data.time||!data.tableName)return res.status(400).json({message:'Choose a date, time and available table.'});
    const chosenTable=await Record.findOne({type:'table',restaurant:rid,'data.name':data.tableName,'data.status':{$nin:['occupied','maintenance']}});
    if(!chosenTable)return res.status(400).json({message:'That table is not available. Please choose another table.'});
    const conflict=await Record.findOne({type:'reservation',restaurant:rid,'data.tableName':data.tableName,'data.date':data.date,'data.time':data.time,'data.status':{$nin:['cancelled','completed']}});
    if(conflict)return res.status(409).json({message:'That table is already reserved for the selected date and time.'});
    data.status='pending';
  }
  delete data.restaurant;
  const record=await Record.create({type,restaurant:rid,createdBy:req.user._id,customer,data,status:data.status||'active'});
  res.status(201).json({record});
});
router.patch('/records/:id',async(req,res)=>{
  const record=await Record.findById(req.params.id); if(!record)return res.status(404).json({message:'Record not found.'});
  const role=req.user.role; const rid=restaurantId(req);
  if(role==='admin' && !(record.type==='category' && !record.restaurant)) return res.status(403).json({message:'Admin cannot edit restaurant operational records.'});
  if(role==='admin' && record.type==='category' && record.restaurant) return res.status(403).json({message:'Admin can only manage platform master categories.'});
  if(role!=='admin' && String(record.restaurant)!==String(rid) && !(role==='customer'&&String(record.customer)===String(req.user._id)))return res.status(403).json({message:'This record does not belong to your account or restaurant.'});
  const allowed={admin:['category'],owner:['menu','category','table','reservation','order','inventory','invoice','payment'],chef:['order'],waiter:['order','reservation'],customer:['reservation']};
  if(!allowed[role]?.includes(record.type))return res.status(403).json({message:'You cannot edit this record.'});
  const patch={...req.body};
  if(role==='chef' && patch.status && !['preparing','ready'].includes(patch.status))return res.status(403).json({message:'Chef can only mark an order as preparing or ready.'});
  if(role==='waiter' && patch.status){const waiterStatuses=record.type==='order'?['served','completed','cancelled']:['confirmed','seated','completed','cancelled'];if(!waiterStatuses.includes(patch.status))return res.status(403).json({message:'Waiter cannot set this status.'});}
  if(role==='customer' && (record.type!=='reservation'||patch.status!=='cancelled'))return res.status(403).json({message:'Customers can only cancel their own reservation.'});
  delete patch.restaurant; delete patch.customer; delete patch.createdBy;
  record.data={...record.data,...patch}; if(patch.status)record.status=patch.status; await record.save(); res.json({record});
});
router.delete('/records/:id',allow('admin','owner'),async(req,res)=>{
  const record=await Record.findById(req.params.id); if(!record)return res.status(404).json({message:'Record not found.'});
  if(req.user.role==='admin' && (record.type!=='category'||record.restaurant))return res.status(403).json({message:'Admin can only delete platform master categories.'});
  if(req.user.role==='owner' && String(record.restaurant)!==String(restaurantId(req)))return res.status(403).json({message:'This record belongs to another restaurant.'});
  if(!['menu','table','inventory','category'].includes(record.type))return res.status(403).json({message:'This record cannot be deleted here.'});
  await record.deleteOne();res.json({message:'Record deleted.'});
});

router.post('/payments/create-order',allow('customer'),async(req,res)=>{
  try{
    if(!process.env.RAZORPAY_KEY_ID||!process.env.RAZORPAY_KEY_SECRET)return res.status(503).json({message:'Online payments are not configured yet. Add Razorpay test keys to server/.env.'});
    const {orderId}=req.body;const order=await Record.findOne({_id:orderId,type:'order',customer:req.user._id});
    if(!order)return res.status(404).json({message:'Order not found.'});
    const amount=Math.round(Number(order.data.total||0)*100);if(amount<100)return res.status(400).json({message:'Order total must be at least ₹1.'});
    const response=await fetch('https://api.razorpay.com/v1/orders',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Basic ${Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64')}`},body:JSON.stringify({amount,currency:'INR',receipt:String(order._id),notes:{dineflowOrderId:String(order._id)}})});
    const payload=await response.json();if(!response.ok)return res.status(502).json({message:payload.error?.description||'Payment gateway could not create an order.'});
    order.data={...order.data,razorpayOrderId:payload.id};await order.save();
    res.json({keyId:process.env.RAZORPAY_KEY_ID,razorpayOrder:payload,orderId:String(order._id)});
  }catch(e){res.status(500).json({message:'Could not start online payment.'});}
});
router.post('/payments/verify',allow('customer'),async(req,res)=>{
  try{
    const {razorpay_order_id,razorpay_payment_id,razorpay_signature,orderId}=req.body;
    if(!process.env.RAZORPAY_KEY_SECRET)return res.status(503).json({message:'Payment verification is not configured.'});
    const expected=crypto.createHmac('sha256',process.env.RAZORPAY_KEY_SECRET).update(`${razorpay_order_id}|${razorpay_payment_id}`).digest('hex');
    const a=Buffer.from(expected);const b=Buffer.from(razorpay_signature||'');if(a.length!==b.length||!crypto.timingSafeEqual(a,b))return res.status(400).json({message:'Payment signature verification failed.'});
    const order=await Record.findOne({_id:orderId,type:'order',customer:req.user._id});if(!order)return res.status(404).json({message:'Order not found.'});
    if(order.data.razorpayOrderId!==razorpay_order_id)return res.status(400).json({message:'Payment does not match this order.'});
    const paymentCheck=await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(razorpay_payment_id)}`,{headers:{Authorization:`Basic ${Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64')}`}});
    const paymentDetails=await paymentCheck.json();if(!paymentCheck.ok||paymentDetails.order_id!==razorpay_order_id||paymentDetails.amount!==Math.round(Number(order.data.total||0)*100)||paymentDetails.status!=='captured')return res.status(409).json({message:'Payment has not been captured for this order yet.'});
    order.data={...order.data,paymentStatus:'paid',paymentReference:razorpay_payment_id};await order.save();
    let payment=await Record.findOne({type:'payment','data.orderId':String(order._id)});if(!payment)payment=await Record.create({type:'payment',restaurant:order.restaurant,createdBy:req.user._id,customer:req.user._id,data:{reference:razorpay_payment_id,amount:order.data.total,method:'Razorpay',status:'paid',orderId:String(order._id)},status:'paid'});
    let invoice=await Record.findOne({type:'invoice','data.orderId':String(order._id)});if(!invoice)invoice=await Record.create({type:'invoice',restaurant:order.restaurant,createdBy:req.user._id,customer:req.user._id,data:{invoiceNumber:`DF-${String(order._id).slice(-8).toUpperCase()}`,customerName:req.user.name,amount:order.data.total,tax:0,paymentStatus:'paid',orderId:String(order._id),items:order.data.items},status:'paid'});
    res.json({message:'Payment verified successfully.',payment,invoice});
  }catch(e){res.status(500).json({message:'Payment verification failed.'});}
});
router.get('/reports/global',allow('admin'),async(req,res)=>{
  const [orders,payments,restaurants,users]=await Promise.all([
    Record.find({type:'order'}),Record.find({type:'payment'}),Restaurant.countDocuments(),User.countDocuments()
  ]);
  res.json({restaurants,users,totalOrders:orders.length,totalPayments:payments.length,grossSales:orders.filter(o=>o.data.paymentStatus==='paid').reduce((s,o)=>s+Number(o.data.total||0),0)});
});
export default router;
