import type { Metadata } from "next"; import "./globals.css";
export const metadata:Metadata={title:"CHERA — Watch Together",applicationName:"CHERA",description:"Watch films together in one synchronized room with live chat."};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}