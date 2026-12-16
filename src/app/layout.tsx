import type { Metadata, Viewport } from 'next';
import './globals.css';
export const metadata:Metadata={title:'Sogno — Tiramisu, made with a little more dream',description:'Eggless, pure vegetarian tiramisu made in small batches in Moradabad. Choose delivery or pickup.',applicationName:'Sogno',manifest:'/manifest.webmanifest',appleWebApp:{capable:true,title:'Sogno',statusBarStyle:'default'}};
export const viewport:Viewport={themeColor:'#21150e',width:'device-width',initialScale:1,maximumScale:1};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en-IN"><body>{children}</body></html>;}
