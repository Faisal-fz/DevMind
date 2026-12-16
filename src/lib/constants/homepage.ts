export interface HomeLink {
  label: string;
  href: string;
}

// Section links start with "/" so they also work from the legal pages
export const FEATURES_LINK: HomeLink = { label: "Features", href: "/#features" };
export const AI_LINK: HomeLink = { label: "AI", href: "/#ai" };
export const PRICING_LINK: HomeLink = { label: "Pricing", href: "/#pricing" };
export const SIGN_IN_LINK: HomeLink = { label: "Sign In", href: "/sign-in" };
export const GET_STARTED_LINK: HomeLink = { label: "Get Started", href: "/register" };
