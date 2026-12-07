"use client";

import Link from "next/link";
import { useDemo } from "@/features/demo/demo-provider";

export function StoreShell({ children }: { children: React.ReactNode }) {
  const { state } = useDemo();
  const count = state.cart.reduce((sum, line) => sum + line.quantity, 0);
  return <><div className="demo-strip"><strong>Store preview</strong> · Sample merchandise · No payment is connected</div><header className="store-header"><Link className="store-logo" href="/store">YEW<span style={{ fontWeight: 350 }}> STORE</span></Link><nav className="store-links" aria-label="Store navigation"><Link href="/store">Shop</Link><Link href="/cart">Bag{count > 0 ? ` (${count})` : ""}</Link><Link href="/admin">Admin preview</Link></nav></header><main>{children}</main><footer className="store-footer">YEW STORE · DEMO PREVIEW · <Link href="/admin">Open admin</Link></footer></>;
}
