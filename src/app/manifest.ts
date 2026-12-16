import type { MetadataRoute } from 'next';
export default function manifest():MetadataRoute.Manifest{return {name:'Sogno — Tiramisu Atelier',short_name:'Sogno',description:'Eggless tiramisu made with a little more dream.',start_url:'/',display:'standalone',background_color:'#fdfaf4',theme_color:'#21150e',icons:[{src:'/icon.svg',sizes:'any',type:'image/svg+xml',purpose:'any'}]};}
