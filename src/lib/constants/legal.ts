// Shown publicly on the legal pages
export const SUPPORT_EMAIL = "faisalfaizff24@gmail.com";
export const LEGAL_OPERATOR = "Faisal Faiz";
// Change this whenever the text of a legal page changes
export const LEGAL_UPDATED = "December 16, 2026";

export interface LegalLink {
  label: string;
  href: string;
}

export const PRIVACY_LINK: LegalLink = { label: "Privacy Policy", href: "/privacy" };
export const TERMS_LINK: LegalLink = { label: "Terms of Service", href: "/terms" };
export const REFUNDS_LINK: LegalLink = { label: "Cancellation and Refunds", href: "/refunds" };
export const CONTACT_LINK: LegalLink = { label: "Contact", href: "/contact" };
