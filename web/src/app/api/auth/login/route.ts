import { fail } from "@/lib/http";

export async function POST() {
  return fail("Ask for an email code instead.", 410);
}
