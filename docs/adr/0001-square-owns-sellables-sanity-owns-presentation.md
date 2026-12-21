# Square owns what's sellable, Sanity owns presentation, and builds fail on mismatch

Yumi's Desserts needs both Square (to take Preorders) and Sanity (to edit Pop-up and Flavor content without code), so any fact kept in both can drift. Anything Square holds and exposes through its API (item name, price, Preorder limit as stock) is read from Square at build time and never entered in Sanity. Sanity holds only what Square has no place for: Pop-up date, place, Host, text, Flavor photos and descriptions, and each Flavor's link to its Square item. Every build checks the Next Pop-up's Menu against Square and fails if a Flavor is unlinked, archived or has no Preorder limit, so the live site keeps its last good version instead of advertising something Square won't sell.

## Consequences

- Square's preorder pickup date and cutoff are dashboard-only (not in its API), so they are the one duplicated fact. A per-Pop-up "Square ready" confirmation in Sanity guards them: the Preorder button stays hidden until it is ticked, and it clears whenever the Pop-up's date or Preorder cutoff changes.
- The build needs a read-only Square token as a build secret. It is never shipped to the browser.
- Square, not the site, enforces Preorder availability. The site's Preorder button state is advisory.
