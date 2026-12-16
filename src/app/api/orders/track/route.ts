import { NextResponse } from 'next/server';
import { z } from 'zod';
import { connectDB } from '@/lib/db';
import Order from '@/models/Order';
import { rateLimit } from '@/lib/rate-limit';
export const runtime='nodejs';
const schema=z.object({orderNumber:z.string().min(10).max(32),phone:z.string().regex(/^([6-9]\d{9}|\d{4})$/)});
export async function POST(req:Request){const ip=req.headers.get('x-forwarded-for')?.split(',')[0]||'unknown';if(!rateLimit(`track:${ip}`,10))return NextResponse.json({error:'Too many lookups. Try again shortly.'},{status:429});try{const input=schema.parse(await req.json());await connectDB();const order=await Order.findOne({orderNumber:input.orderNumber.toUpperCase(),'customer.phone':input.phone.length===4?{$regex:`${input.phone}$`}:input.phone}).select('orderNumber orderStatus paymentStatus paymentMethod createdAt updatedAt fulfillment.type fulfillment.slotStart fulfillment.slotEnd items.productName items.quantity items.variantName amounts.totalPaise events.type events.message events.createdAt paymentDeadline').lean();if(!order)return NextResponse.json({error:'We could not find that order. Check the reference and last four phone digits.'},{status:404});return NextResponse.json({order});}catch(e){if(e instanceof z.ZodError)return NextResponse.json({error:'Enter an order reference and the last 4 digits of the checkout phone.'},{status:400});console.error('Order lookup failed',e);return NextResponse.json({error:'Tracking is temporarily unavailable.'},{status:503});}}
