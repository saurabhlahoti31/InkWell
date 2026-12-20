import { AsyncLocalStorage } from "node:async_hooks";
import type { Request, Response, CookieOptions } from "express";
export const requestScope = new AsyncLocalStorage<{
  req: Request;
  res: Response;
}>();
export function headers() {
  return requestScope.getStore()!.req;
}
export function cookies() {
  const { req, res } = requestScope.getStore()!;
  return {
    get: (name: string) => ({ value: req.cookies[name] }),
    set: (name: string, value: string, opts: CookieOptions) =>
      res.cookie(name, value, { ...opts, maxAge: opts.maxAge! * 1000 }),
    delete: (name: string) => res.clearCookie(name, { path: "/" }),
  };
}
export class Navigation extends Error {
  constructor(
    public status: number,
    public location = "",
  ) {
    super("Navigation");
  }
}
export function redirect(path: string): never {
  throw new Navigation(303, path);
}
export function notFound(): never {
  throw new Navigation(404);
}
