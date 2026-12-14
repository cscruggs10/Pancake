import Landing from "@/components/landing/Landing";
import { currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await currentUser();
  return <Landing signedIn={Boolean(user)} />;
}
