import express from 'express';
import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const app = express();
const databasePath = process.env.DB_PATH || path.join(root, 'data/sogno.sqlite');
fs.mkdirSync(path.dirname(databasePath), { recursive: true });
const db = new Database(databasePath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.exec(`CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS products (id TEXT PRIMARY KEY, name TEXT NOT NULL, price INTEGER NOT NULL, available INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, customer TEXT NOT NULL, phone TEXT NOT NULL, address TEXT NOT NULL, area TEXT NOT NULL, pincode TEXT NOT NULL, note TEXT DEFAULT '', items TEXT NOT NULL, subtotal INTEGER NOT NULL, delivery_fee INTEGER NOT NULL, total INTEGER NOT NULL, payment_method TEXT NOT NULL, payment_status TEXT NOT NULL DEFAULT 'pending', status TEXT NOT NULL DEFAULT 'placed', created_at TEXT NOT NULL, eta_minutes INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS order_events (id INTEGER PRIMARY KEY AUTOINCREMENT, order_id TEXT NOT NULL REFERENCES orders(id), event_type TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL);`);
if (!db.prepare("PRAGMA table_info(orders)").all().some(column => column.name === 'payment_reference')) db.exec("ALTER TABLE orders ADD COLUMN payment_reference TEXT NOT NULL DEFAULT ''");

const defaults = { open: true, deliveryEnabled: true, deliveryFee: 79, freeDeliveryMinimum: 899, prepMinutes: 35, deliveryMinutes: 30, serviceablePincodes: ['244001','244002','244221','244102','244103','244104','244105','244106','244107','244108'], pincodeDeliveryFees: {}, upiId: '', whatsappNumber: '', storeName: 'Sogno Tiramisù Atelier', storeAddress: '' };
const getSetting = (key, fallback) => { const row = db.prepare('SELECT value FROM settings WHERE key=?').get(key); return row ? JSON.parse(row.value) : fallback; };
const setSetting = (key, value) => db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key, JSON.stringify(value));
for (const [k,v] of Object.entries(defaults)) if (getSetting(k, undefined) === undefined) setSetting(k,v);
const seedProducts = [
  ['classica','La Classica',599], ['pistachio','Pistachio Paradiso',799], ['belgian','Belgian Dark',699],
  ['rose','Rose & Cardamom',699], ['mango','Mango & Saffron',649], ['celebration','The Celebration Cake',2299],
];
const addProduct = db.prepare('INSERT OR IGNORE INTO products(id,name,price,available) VALUES(?,?,?,1)');
for (const product of seedProducts) addProduct.run(...product);
const addOrderEvent = db.prepare('INSERT INTO order_events(order_id,event_type,detail,created_at) VALUES(?,?,?,?)');
const recordEvent = (id,type,detail='') => addOrderEvent.run(id,type,detail,new Date().toISOString());

app.use(express.json({ limit: '32kb' }));
app.use((req,res,next)=>{ res.setHeader('X-Content-Type-Options','nosniff'); res.setHeader('Referrer-Policy','strict-origin-when-cross-origin'); next(); });
const cookieToken = req => (req.headers.cookie || '').split(';').map(x=>x.trim()).find(x=>x.startsWith('sogno_admin='))?.slice('sogno_admin='.length);
const adminOnly = (req,res,next) => {
  const token = cookieToken(req); if (!token) return res.status(401).json({error:'Admin sign-in required'});
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  const session = db.prepare('SELECT expires_at FROM sessions WHERE token_hash=?').get(hash);
  if (!session || session.expires_at < Date.now()) { db.prepare('DELETE FROM sessions WHERE token_hash=?').run(hash); return res.status(401).json({error:'Session expired'}); }
  next();
};
const rateMap = new Map();
app.post('/api/admin/login',(req,res)=>{
  const ip=req.ip; const now=Date.now(); const record=rateMap.get(ip) || {count:0,start:now}; if(now-record.start>600000){record.count=0;record.start=now;} record.count++; rateMap.set(ip,record);
  if(record.count>12) return res.status(429).json({error:'Too many sign-in attempts. Try again in ten minutes.'});
  const {password}=req.body || {}; const hash=process.env.ADMIN_PASSWORD_HASH;
  if(!hash || !password || !bcrypt.compareSync(password,hash)) return res.status(401).json({error:'Incorrect admin password. Configure ADMIN_PASSWORD_HASH on the server.'});
  const token=crypto.randomBytes(32).toString('hex'); const tokenHash=crypto.createHash('sha256').update(token).digest('hex');
  db.prepare('INSERT INTO sessions VALUES(?,?)').run(tokenHash,now+12*60*60*1000);
  res.setHeader('Set-Cookie',`sogno_admin=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200${process.env.NODE_ENV==='production'?'; Secure':''}`); res.json({ok:true});
});
app.post('/api/admin/logout',(req,res)=>{ const token=cookieToken(req); if(token) db.prepare('DELETE FROM sessions WHERE token_hash=?').run(crypto.createHash('sha256').update(token).digest('hex')); res.setHeader('Set-Cookie','sogno_admin=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'); res.json({ok:true}); });
app.get('/api/store',(_req,res)=>res.json({settings:Object.fromEntries(Object.keys(defaults).map(k=>[k,getSetting(k,defaults[k])])),products:db.prepare('SELECT * FROM products').all()}));
app.get('/api/admin/session',adminOnly,(_req,res)=>res.json({ok:true}));
app.get('/api/admin/orders',adminOnly,(_req,res)=>res.json(db.prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT 300').all().map(o=>({...o,items:JSON.parse(o.items),events:db.prepare('SELECT event_type,detail,created_at FROM order_events WHERE order_id=? ORDER BY id').all(o.id)}))));
app.patch('/api/admin/orders/:id',adminOnly,(req,res)=>{ const allowed=['accepted','preparing','ready','out_for_delivery','delivered','cancelled']; if(!allowed.includes(req.body.status)) return res.status(400).json({error:'Invalid order status'}); const result=db.prepare('UPDATE orders SET status=? WHERE id=?').run(req.body.status,req.params.id); if(!result.changes) return res.status(404).json({error:'Order not found'}); recordEvent(req.params.id,req.body.status); res.json({ok:true}); });
app.patch('/api/admin/orders/:id/payment',adminOnly,(req,res)=>{const allowed=['awaiting_payment','verified','due_on_delivery','failed','refunded'];if(!allowed.includes(req.body.paymentStatus))return res.status(400).json({error:'Invalid payment status'});const reference=typeof req.body.reference==='string'?req.body.reference.slice(0,100):'';const result=db.prepare('UPDATE orders SET payment_status=?,payment_reference=? WHERE id=?').run(req.body.paymentStatus,reference,req.params.id);if(!result.changes)return res.status(404).json({error:'Order not found'});recordEvent(req.params.id,'payment_'+req.body.paymentStatus,reference);res.json({ok:true});});
app.patch('/api/admin/settings',adminOnly,(req,res)=>{ for(const k of Object.keys(defaults)){ if(req.body[k] !== undefined){ if(k==='serviceablePincodes' && (!Array.isArray(req.body[k])||req.body[k].length>500||req.body[k].some(x=>typeof x!=='string'||!/^\d{6}$/.test(x)))) return res.status(400).json({error:'PIN codes must be a list of up to 500 six-digit codes'}); if(k==='pincodeDeliveryFees'&&(!req.body[k]||typeof req.body[k]!=='object'||Array.isArray(req.body[k])||Object.entries(req.body[k]).some(([pin,fee])=>!/^\d{6}$/.test(pin)||!Number.isSafeInteger(fee)||fee<0||fee>100000)))return res.status(400).json({error:'PIN delivery fee overrides must map six-digit PINs to valid fees'}); if(['deliveryFee','freeDeliveryMinimum','prepMinutes','deliveryMinutes'].includes(k) && (!Number.isSafeInteger(req.body[k])||req.body[k]<0||req.body[k]>1000000)) return res.status(400).json({error:`Invalid ${k}`}); if(['open','deliveryEnabled'].includes(k)&&typeof req.body[k]!=='boolean')return res.status(400).json({error:`Invalid ${k}`}); if(['upiId','whatsappNumber','storeName','storeAddress'].includes(k)&&(typeof req.body[k]!=='string'||req.body[k].length>300))return res.status(400).json({error:`Invalid ${k}`}); setSetting(k,req.body[k]); } } res.json({ok:true}); });
app.patch('/api/admin/products/:id',adminOnly,(req,res)=>{ if(typeof req.body.available!=='boolean')return res.status(400).json({error:'available must be boolean'}); const result=db.prepare('UPDATE products SET available=? WHERE id=?').run(req.body.available?1:0,req.params.id); if(!result.changes)return res.status(404).json({error:'Product not found'}); res.json({ok:true}); });
app.post('/api/orders',(req,res)=>{
  const {customer,phone,address,area,pincode,note='',items,paymentMethod='cod',giftWrap=false}=req.body||{};
  if(typeof customer!=='string'||customer.trim().length<2||typeof phone!=='string'||! /^[6-9]\d{9}$/.test(phone.replace(/\s/g,''))||typeof address!=='string'||address.trim().length<8||typeof area!=='string'||!/^\d{6}$/.test(pincode)||!Array.isArray(items)||!items.length||!['cod','upi'].includes(paymentMethod))return res.status(400).json({error:'Please check the delivery and order details.'});
  const settings=Object.fromEntries(Object.keys(defaults).map(k=>[k,getSetting(k,defaults[k])])); if(!settings.open||!settings.deliveryEnabled)return res.status(409).json({error:'Ordering or delivery is temporarily paused.'}); if(!settings.serviceablePincodes.includes(pincode))return res.status(400).json({error:'This PIN code is outside our current delivery area.'});
  const catalog=db.prepare('SELECT * FROM products').all();
  const normalized=[]; for(const line of items){const p=catalog.find(x=>x.id===line.id);const qty=Number(line.qty);if(!p||!p.available)return res.status(409).json({error:`${p?.name||'An item'} is currently unavailable.`});if(!Number.isInteger(qty)||qty<1||qty>12)return res.status(400).json({error:'Item quantity must be from 1 to 12.'});normalized.push({id:p.id,name:p.name,price:p.price,qty});}
  if(paymentMethod==='upi'&&!settings.upiId)return res.status(409).json({error:'Online UPI is not configured yet. Choose cash on delivery or contact the store.'});
  if(typeof giftWrap!=='boolean')return res.status(400).json({error:'Invalid gift wrap option.'});
  const subtotal=normalized.reduce((n,x)=>n+x.price*x.qty,0)+(giftWrap?99:0); if(giftWrap)normalized.push({id:'gift-wrap',name:'Gift wrap + note',price:99,qty:1}); const pinFee=settings.pincodeDeliveryFees?.[pincode]??settings.deliveryFee; const fee=subtotal>=settings.freeDeliveryMinimum?0:pinFee; const total=subtotal+fee; const id='SNG-'+crypto.randomBytes(8).toString('hex').toUpperCase(); const eta=settings.prepMinutes+settings.deliveryMinutes;
  const paymentStatus=paymentMethod==='upi'?'awaiting_payment':'due_on_delivery';
  db.prepare('INSERT INTO orders(id,customer,phone,address,area,pincode,note,items,subtotal,delivery_fee,total,payment_method,payment_status,created_at,eta_minutes) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(id,customer.trim(),phone,address.trim(),area,pincode,String(note).slice(0,500),JSON.stringify(normalized),subtotal,fee,total,paymentMethod,paymentStatus,new Date().toISOString(),eta);
  recordEvent(id,'placed');
  const upiLink=paymentMethod==='upi'?`upi://pay?pa=${encodeURIComponent(settings.upiId)}&pn=${encodeURIComponent(settings.storeName)}&am=${total.toFixed(2)}&cu=INR&tn=${encodeURIComponent(`Sogno order ${id}`)}`:'';
  const mapUrl=`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(settings.storeAddress)}&destination=${encodeURIComponent(`${address}, ${area}, ${pincode}, India`)}`;
  res.status(201).json({id,total,deliveryFee:fee,etaMinutes:eta,status:'placed',paymentMethod,paymentStatus,upiLink,mapUrl,whatsappNumber:settings.whatsappNumber});
});
app.post('/api/orders/track',(req,res)=>{const {id,phone}=req.body||{};if(typeof id!=='string'||typeof phone!=='string')return res.status(400).json({error:'Enter your order number and mobile number.'});const o=db.prepare('SELECT * FROM orders WHERE id=? AND phone=?').get(id.trim().toUpperCase(),phone.replace(/\s/g,''));if(!o)return res.status(404).json({error:'We could not find that order and phone number combination.'});const settings=Object.fromEntries(Object.keys(defaults).map(k=>[k,getSetting(k,defaults[k])]));res.json({id:o.id,status:o.status,paymentStatus:o.payment_status,paymentMethod:o.payment_method,total:o.total,createdAt:o.created_at,etaMinutes:o.eta_minutes,items:JSON.parse(o.items),events:db.prepare('SELECT event_type,detail,created_at FROM order_events WHERE order_id=? ORDER BY id').all(o.id),mapUrl:`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(settings.storeAddress)}&destination=${encodeURIComponent(`${o.address}, ${o.area}, ${o.pincode}, India`)}`});});

const dist=path.join(root,'dist');
app.use(express.static(dist));
app.get(/.*/,(req,res,next)=>{if(req.path.startsWith('/api/'))return next();res.sendFile(path.join(dist,'index.html'),err=>{if(err)res.status(404).send('Build the storefront first with npm run build.');});});
const port=Number(process.env.PORT||3001); app.listen(port,'0.0.0.0',()=>console.log(`Sogno API listening on ${port}`));
