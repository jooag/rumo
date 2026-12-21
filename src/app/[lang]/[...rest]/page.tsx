import { notFound } from "next/navigation";

/** Any unmatched path (after the proxy's locale rewrite) renders [lang]/not-found.tsx. */
export default function CatchAll(): never {
  notFound();
}
