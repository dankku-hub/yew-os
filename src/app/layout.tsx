import type { Metadata } from "next";
import { DemoProvider } from "@/features/demo/demo-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "YEW OS — Demo",
  description: "A local interactive preview of YEW Admin and YEW Store.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><DemoProvider>{children}</DemoProvider></body></html>;
}
