import type { Metadata } from "next";
import { DemoProvider } from "@/features/demo/demo-provider";
import { localPrototype } from "@/features/workspace/access";
import "./globals.css";
import "./admin-design.css";

export const metadata: Metadata = {
  title: "YEW OS · Show",
  description: "Show schedules, setlists and crew for YEW.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><DemoProvider isolatedStore={!localPrototype()}>{children}</DemoProvider></body></html>;
}
