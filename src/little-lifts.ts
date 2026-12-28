export const LITTLE_LIFTS = {
  title: "Little Lifts · Bellevue, OH 44811",
  summary: "Help local kids with warm clothes, pantry staples and everyday care.",
  drive: "https://little-lifts-bellevue.givingbanjo16.chatgpt.site/",
  where: "https://little-lifts-bellevue.givingbanjo16.chatgpt.site/#where",
  video: "https://little-lifts-bellevue.givingbanjo16.chatgpt.site/Little-Lifts-Bellevue.mp4",
  flyer: "https://little-lifts-bellevue.givingbanjo16.chatgpt.site/Little-Lifts-Flyer.pdf",
  announcement:
    "Bellevue neighbors, has your child outgrown a winter coat? A clean coat or a pair of mittens can help another kid stay warm on the way to school. If you’d like to give food or toiletries, call Fish & Loaves first to see what families could use this week. Even one item helps. Local businesses can put the flyer in a window, and anyone can share the drive.",
  disclosure:
    "Independent invitation to donate directly to Pass It On Clothing Closet and Bellevue Fish & Loaves. No partnership or new collection point is arranged. Illustrated children are fictional. The campaign page collects no payments or donor information.",
  disclosureLong:
    "This is an independent invitation to donate directly to these organizations. No partnership or new collection point has been arranged. The illustrated children are fictional, and the campaign page collects no payments or donor information.",
} as const;

export const LITTLE_LIFTS_LINKS = [
  { id: "drive", label: "Open drive", href: LITTLE_LIFTS.drive },
  { id: "where", label: "Donation details", href: LITTLE_LIFTS.where },
  { id: "video", label: "Watch video", href: LITTLE_LIFTS.video },
  { id: "flyer", label: "Print flyer", href: LITTLE_LIFTS.flyer },
] as const;

export const SHARE_TEMPLATES = {
  post: {
    label: "Neighbor post",
    note: "Full announcement, word for word from the handoff, with the drive link.",
    text: `${LITTLE_LIFTS.announcement} ${LITTLE_LIFTS.drive}`,
  },
  window: {
    label: "Window note",
    note: "Short note for a shop window beside the printed QR flyer.",
    text: `Little Lifts · Bellevue, OH 44811. Help local kids with warm clothes, pantry staples and everyday care. Clean coats and mittens go to Pass It On Clothing Closet, 203 Maple St., Unit B. Food and toiletries: call Fish & Loaves at 419-484-2814 first. Scan the flyer QR code or visit ${LITTLE_LIFTS.drive}`,
  },
  sms: {
    label: "Short text",
    note: "Condensed for a text message.",
    text: `Little Lifts, Bellevue: outgrown winter coats or mittens can help another kid stay warm. Food or toiletries? Call Fish & Loaves first at 419-484-2814. ${LITTLE_LIFTS.drive}`,
  },
} as const;

export const DONATION_SITES = {
  clothes: {
    organization: "Pass It On Clothing Closet",
    address: "203 Maple St., Unit B, Bellevue, OH 44811",
    accepts: "Clean, gently used or new clothing",
    schedule:
      "Closes the weeks of Christmas and New Year's; check the schedule before visiting",
    website: "https://passitonbellevue.com/",
  },
  food: {
    organization: "Bellevue Fish & Loaves",
    address: "203 Maple St., Bellevue, OH 44811",
    phone: "419-484-2814",
    phoneHref: "tel:+14194842814",
    before: "Call before shopping to confirm current needs and delivery times",
    listing: "https://www.foodpantries.org/li/fish_and_loaves_food_pantry_44811",
  },
} as const;

export const RELEASE_CHECKS = [
  "Confirm James's admin source and Jacob's owner deployment before merging.",
  "Verify owner and admin access in staging (ordinary account must not gain admin actions).",
  "On a phone, open the drive, check Maple Street details, play the MP4, and open the PDF from each panel.",
  "Scan the flyer in a signed-out browser and confirm it leads to the public campaign.",
  "Keep the public URL stable (if it changes, update both cards, share URL, social preview, and flyer QR together).",
  "Rollback plan: revert panel changes only; leave the live drive and printed QR destination intact.",
] as const;

export const FREEWAY_URL = "https://freeway.planandstack.finux.tech";
export const FREEWAY_ADMIN_URL = "https://freeway.planandstack.finux.tech/admin";
export const PLAN_AND_STACK_ADMIN_URL = "https://admin.planandstack.finux.tech/";

export const EXTERNAL_LINK_ATTRS =
  'target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer"';

export const ADMIN_CARD_SNIPPET = `<!-- Little Lifts card: place INSIDE the existing authenticated admin template
     of james.finux.tech, after its existing admin authorization check.
     Plain public links only: no session values, account identifiers,
     tokens, or admin credentials in any href or attribute. -->
<section class="campaign-card" aria-labelledby="little-lifts-title">
  <h2 id="little-lifts-title">Little Lifts · Bellevue, OH 44811</h2>
  <p>Help local kids with warm clothes, pantry staples and everyday care.</p>
  <ul>
    <li><a href="https://little-lifts-bellevue.givingbanjo16.chatgpt.site/"
           target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">Open and share the drive</a></li>
    <li><a href="https://little-lifts-bellevue.givingbanjo16.chatgpt.site/#where"
           target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">Donation details</a></li>
    <li><a href="https://little-lifts-bellevue.givingbanjo16.chatgpt.site/Little-Lifts-Bellevue.mp4"
           target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">Watch the 26-second video</a></li>
    <li><a href="https://little-lifts-bellevue.givingbanjo16.chatgpt.site/Little-Lifts-Flyer.pdf"
           target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">Print the QR flyer</a></li>
  </ul>
  <p><small>Independent invitation to donate directly to Pass It On Clothing Closet
     and Bellevue Fish &amp; Loaves. No partnership or new collection point is arranged.
     Illustrated children are fictional. The campaign page collects no payments or donor information.</small></p>
</section>`;

export function littleLiftsAnchor(href: string, label: string, className = "btn"): string {
  return `<a class="${className}" href="${href}" ${EXTERNAL_LINK_ATTRS}>${label}</a>`;
}
