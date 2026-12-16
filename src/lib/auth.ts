import crypto from 'node:crypto';
import { cookies } from 'next/headers';

const cookieName='sogno_admin_session';
function secret(){const value=process.env.ADMIN_SESSION_SECRET;if(!value||value.length<32)throw new Error('ADMIN_SESSION_SECRET must be at least 32 characters.');return value;}
export type SessionUser={id:string;role:string;name:string;email:string};
export function signSession(user:SessionUser){const payload=Buffer.from(JSON.stringify({...user,exp:Date.now()+12*60*60*1000})).toString('base64url');const sig=crypto.createHmac('sha256',secret()).update(payload).digest('base64url');return `${payload}.${sig}`;}
export async function getSession():Promise<SessionUser|null>{try{const token=(await cookies()).get(cookieName)?.value;if(!token)return null;const [payload,sig]=token.split('.');if(!payload||!sig)return null;const expected=crypto.createHmac('sha256',secret()).update(payload).digest();const actual=Buffer.from(sig,'base64url');if(actual.length!==expected.length||!crypto.timingSafeEqual(actual,expected))return null;const data=JSON.parse(Buffer.from(payload,'base64url').toString());if(data.exp<Date.now()||!data.id||!data.role)return null;return data;}catch{return null;}}
export function sessionCookie(value:string){return {name:cookieName,value,httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict' as const,path:'/',maxAge:12*60*60};}
export async function requireRole(roles:string[]){const user=await getSession();if(!user||!roles.includes(user.role))return null;return user;}
export const adminRoles=['owner','admin','manager','kitchen','finance','support'];
