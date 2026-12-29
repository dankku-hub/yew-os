import Link from "next/link";
import { localPrototype } from "@/features/workspace/access";

export default function Home() {
  if (!localPrototype()) return <main className="store-wrap content">
    <h1 className="page-title">YEW OS</h1>
    <div className="toolbar-left">
      <Link className="btn btn-primary" href="/login">Sign in to the workspace</Link>
      <Link className="btn" href="/store">View YEW Store</Link>
    </div>
  </main>;

  return <main className="store-wrap" style={{ minHeight: "100vh", display: "grid", alignContent: "center" }}>
    <div className="eyebrow">YEW WORKSPACE · INTERACTIVE PREVIEW</div>
    <h1 style={{ fontSize: "clamp(40px,8vw,76px)", letterSpacing: "-.07em", lineHeight: 1, margin: "15px 0", maxWidth: 700 }}>One place for the work behind the music.</h1>
    <p className="page-subtitle" style={{ maxWidth: 420, lineHeight: 1.7 }}>Explore a local demo of the YEW team workspace and merchandise store. Changes stay in this browser only.</p>
    <div className="toolbar-left" style={{ marginTop: 26 }}><Link className="btn btn-primary" href="/admin">Open YEW Admin <span aria-hidden>↗</span></Link><Link className="btn" href="/store">View YEW Store <span aria-hidden>↗</span></Link></div>
    <div className="notice" style={{ maxWidth: 500, marginTop: 26 }}>Demo mode · No sign-in, payment, or external service is connected.</div>
  </main>;
}
