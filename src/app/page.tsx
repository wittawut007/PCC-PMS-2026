import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getHomeRouteForRole } from "@/lib/mobile/role-routing";

export default async function RootPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }
  redirect(getHomeRouteForRole(session.user.role));
}
