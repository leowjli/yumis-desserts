export const about = { id: "about", title: "About" } as const;

export const faqPage = { id: "faq", title: "FAQ", path: "/faq" } as const;

export const policyPages = [
  { id: "terms", title: "Terms", path: "/terms" },
  { id: "privacyPolicy", title: "Privacy Policy", path: "/privacy" },
  { id: "refundPolicy", title: "Refund Policy", path: "/refunds" },
] as const;

export type RichText = { _type: string; children?: { text?: string }[] }[];

export function hasText(body: RichText | null | undefined): body is RichText {
  return Boolean(body?.some(({ children }) => children?.some(({ text }) => text?.trim())));
}

const webAddress = /^https:\/\/[^\s/]\S*$/;
const emailLink = /^mailto:[^\s@]+@[^\s@]+$/;
// A second slash or a backslash would make the browser read the link as another site.
const sitePath = /^\/(?![/\\])\S*$/;

export function isAllowedLink(href: string): boolean {
  return [webAddress, emailLink, sitePath].some((pattern) => pattern.test(href));
}
