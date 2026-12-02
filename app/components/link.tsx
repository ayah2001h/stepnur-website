import type { AnchorHTMLAttributes } from "react";

// Plain anchor link. Full page navigation is used on purpose: the client-side
// router in the current vinext build fails to load its navigation module, so
// next/link clicks throw. Pages are small and server-rendered, so this is fine.
type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

export default function Link({ href, ...rest }: LinkProps) {
  return <a href={href} {...rest} />;
}
