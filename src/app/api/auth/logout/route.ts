import { NextResponse } from 'next/server';
export const runtime='nodejs';
export async function POST(){const response=NextResponse.json({ok:true});response.cookies.set({name:'sogno_admin_session',value:'',httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict',path:'/',maxAge:0});return response;}
