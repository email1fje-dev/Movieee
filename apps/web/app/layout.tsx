import type { Metadata } from "next"; import "./globals.css";
export const metadata:Metadata={title:"Movieee — Enter a Magical Cinema World",description:"Explore a fantasy 3D cinema, meet friends and watch together."};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}