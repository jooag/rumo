import { redirect } from "next/navigation";

import { getSession, homePathFor } from "@/server/auth/guards";

/*
 * Landing route: sends the visitor to /login, /admin or /inicio.
 * Nothing here is worth prerendering, so the route blocks on the session read and answers with a
 * real HTTP redirect (instead of a streamed client-side one).
 */
export const instant = false;

export default async function Home(): Promise<never> {
  const session = await getSession();
  redirect(session ? homePathFor(session.user.role) : "/login");
}
