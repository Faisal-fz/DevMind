# Homepage

## Overview

Build the real marketing homepage at `/` from the mockup in `prototypes/homepage/`, replacing the placeholder in `src/app/page.tsx`. The mockup is the reference for layout, copy, animations and responsive behavior.

## Requirements

- All mockup sections, in order: nav, hero, features, AI, pricing, CTA, footer
- Server components by default, client components only where interactivity needs them
- Tailwind v4 and shadcn/ui, like the rest of the app
- Clean, DRY code: repeated content (features, pricing, checklists, footer links) lives in data arrays and is mapped
- Buttons and links go to the correct places (see Links)
- Page stays public and static: no session check, no proxy changes
- Responsive as in the mockup: hero stacks and the arrow points down on mobile, grids become one column
- With reduced motion: no icon drifting, arrow pulse or fade-ins
- Page title and description metadata from the mockup

## Components

Put these in `src/components/homepage/`. `page.tsx` only composes the sections.

**Server**

- `HeroSection`, `FeaturesSection`, `AiSection`, `PricingSection`, `CtaSection`, `HomeFooter`
- `DashboardPreview`: static dashboard mockup in the hero
- Shared pieces for anything used more than once: logo, section heading, checklist

**Client**

- `HomeNav`: more opaque on scroll
- `ChaosIcons`: `requestAnimationFrame` drift, wall bounce and cursor repel; runs only while on screen and cleans up on unmount
- `PricingCards`: monthly/yearly toggle
- `FadeIn`: scroll fade-in wrapper that takes server-rendered `children`, so sections stay server components

## Links

| Element                                             | Destination               |
| --------------------------------------------------- | ------------------------- |
| Logo (nav and footer)                               | `/`                       |
| Features / See Features                             | `#features`               |
| AI                                                  | `#ai`                     |
| Pricing                                             | `#pricing`                |
| Sign In (nav and footer)                            | `/sign-in`                |
| Get Started / Get Started Free (all)                | `/register`               |
| Get Pro                                             | `/register` (until Stripe) |

- Use `next/link` for routes, styled with `buttonVariants` for buttons
- Leave out the footer's Privacy and Terms links, since those pages don't exist yet
- Anchored sections need scroll margin so the fixed nav doesn't cover their headings

## Technical

- Reuse theme colors from `globals.css`, the `ITEM_TYPE_*` constants, Lucide icons, and the shadcn `Button` and `Badge`; don't port the mockup's CSS file or SVG sprite
- Inline SVGs only for the brand logos (Notion, GitHub, Slack, VS Code)
- No Monaco in the AI section: keep the code sample as static markup
- `cacheComponents` is on, so the footer's current year can't call `new Date()` directly in a server component; use a cached one (`"use cache"`)
- Content must be visible without JavaScript: `FadeIn` can't leave server-rendered sections hidden
- Custom keyframes go in `globals.css`
- No new dependencies
- Don't change or delete `prototypes/homepage/`
