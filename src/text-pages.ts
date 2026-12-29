export const about = { id: "about", title: "About" } as const;

export const faqPage = { id: "faq", title: "FAQ", path: "/faq" } as const;

export const policyPages = [
  { id: "terms", title: "Terms", path: "/terms" },
  { id: "privacyPolicy", title: "Privacy Policy", path: "/privacy" },
  { id: "refundPolicy", title: "Refund Policy", path: "/refunds" },
] as const;

export const accessibilityPage = { id: "accessibility", title: "Accessibility", path: "/accessibility" } as const;

export type RichText = {
  _type: string;
  style?: string;
  children?: { text?: string }[];
  markDefs?: { _type: string; href?: string }[];
}[];
