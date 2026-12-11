"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

// A page link that says when it is the page you are on.
export function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const path = usePathname()
  const here = path === href || path.startsWith(href + "/")
  return <Link href={href} aria-current={here ? "page" : undefined} className={here ? "fd-on" : undefined}>{children}</Link>
}
