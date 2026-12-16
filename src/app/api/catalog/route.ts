import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import Product from '@/models/Product';
import { Category } from '@/models/Core';
import { getStoreSettings } from '@/lib/settings';
export const runtime='nodejs';
export async function GET(){try{await connectDB();const [products,categories,settings]=await Promise.all([Product.find({active:true,availability:{$in:['available','preorder','later']}}).sort({featured:-1,sortOrder:1}).populate('categoryId','name slug').lean(),Category.find({active:true}).sort({sortOrder:1}).lean(),getStoreSettings()]);return NextResponse.json({products,categories,settings:{businessName:settings.businessName,city:settings.city,deliveryEnabled:settings.deliveryEnabled,pickupEnabled:settings.pickupEnabled,codEnabled:settings.codEnabled,upiEnabled:settings.upiEnabled,hoursNotice:settings.hours?.notice||'',minimumOrderPaise:settings.minimumOrderPaise,prepMinutes:settings.prepMinutes}},{headers:{'Cache-Control':'s-maxage=30, stale-while-revalidate=60'}});}catch(e){console.error('Catalog unavailable',e);return NextResponse.json({error:'Menu service is temporarily unavailable.'},{status:503});}}
