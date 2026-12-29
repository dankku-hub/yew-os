import { redirect } from "next/navigation";
import { localPrototype } from "@/features/workspace/access";

export default function Home() {
  redirect(localPrototype() ? "/admin/shows" : "/login");
}
