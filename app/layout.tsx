import type {Metadata,Viewport} from "next";
import "./style.css";
export const metadata:Metadata={title:"Zoro · Command",description:"Your personal command intelligence.",manifest:"/manifest.webmanifest",appleWebApp:{capable:true,title:"Zoro"}};
export const viewport:Viewport={width:"device-width",initialScale:1,viewportFit:"cover",themeColor:"#101716"};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
