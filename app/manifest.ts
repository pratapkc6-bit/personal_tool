import type {MetadataRoute} from "next";
export default function manifest():MetadataRoute.Manifest{return {name:"Zoro Command",short_name:"Zoro",start_url:"/",display:"standalone",background_color:"#101716",theme_color:"#101716",icons:[{src:"/mark.svg",sizes:"any",type:"image/svg+xml",purpose:"any"}]};}
