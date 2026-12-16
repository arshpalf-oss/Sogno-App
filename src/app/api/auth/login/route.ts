import { NextRequest,NextResponse } from 'next/server';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { connectDB } from '@/lib/db';
import { AdminUser } from '@/models/Core';
import { sessionCookie,signSession } from '@/lib/auth';
export const runtime='nodejs';
const schema=z.object({email:z.email().max(254),password:z.string().min(1).max(200)});
export async function POST(req:NextRequest){try{const body=schema.parse(await req.json());await connectDB();let user=await AdminUser.findOne({email:body.email.toLowerCase()});if(!user&&body.email.toLowerCase()===(process.env.ADMIN_EMAIL||'').toLowerCase()&&body.password===process.env.ADMIN_PASSWORD&&process.env.ADMIN_EMAIL&&process.env.ADMIN_PASSWORD){user=await AdminUser.create({name:'Store Owner',email:body.email.toLowerCase(),passwordHash:await bcrypt.hash(body.password,12),role:'owner'});}if(!user||!user.active||!await bcrypt.compare(body.password,user.passwordHash))return NextResponse.json({error:'Email or password is incorrect.'},{status:401});user.lastLoginAt=new Date();await user.save();const response=NextResponse.json({ok:true,user:{name:user.name,email:user.email,role:user.role}});response.cookies.set(sessionCookie(signSession({id:String(user._id),role:user.role,name:user.name,email:user.email})));return response;}catch(e){if(e instanceof z.ZodError)return NextResponse.json({error:'Enter a valid email and password.'},{status:400});console.error('Admin login failed',e);return NextResponse.json({error:'Login service unavailable. Check MongoDB and admin environment configuration.'},{status:503});}}
