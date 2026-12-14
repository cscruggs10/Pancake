import { cookies } from "next/headers";
import { seal, SESSION_COOKIE, verifyToken } from "./token";

export { SESSION_COOKIE, verifyToken, seal };

export async function getSession() {
  const jar = await cookies();
  return verifyToken(jar.get(SESSION_COOKIE)?.value);
}

export async function setSession(uid: string, fid: string) {
  const token = await seal({ uid, fid, exp: Date.now() + 30 * 24 * 3600 * 1000 });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 30 * 24 * 3600,
  });
}

export async function clearSession() {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
}
