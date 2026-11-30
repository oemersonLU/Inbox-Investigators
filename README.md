# Inbox Investigators — Storefront (CIS 250)

Subscription storefront for **Inbox Investigator**, the phishing email checker built by Olivia Emerson and Nolan Clark (CIS 321).
It is a static website that runs on free GitHub Pages without a server.

## Pages
| Page | File | What it does |
|---|---|---|
| Home | `index.html` | Introduces the company and product, offers the free 7-day demo, and has a contact form that emails olivia.emerson@lander.edu |
| About the Product | `about.html` | Team bios, how the product works, project timeline |
| Subscribe | `subscribe.html` | One-time 7-day demo, 3 plans, checkout, and the 5-minute inactivity safety pop-up |
| Sign in / Create account | `login.html` | Accounts. Subscribers go straight to the app after signing in |
| My Account | `account.html` | Plan status, next billing date, cancel or resume, update card, billing history |
| Launch gate | `launch.html` | Checks access, then sends the user to the program |
| Field Guide | `blog.html` | SEO article "How to spot a phishing email" |
| Checklist | `checklist.html` | Free printable "Phishing Red Flags" checklist (the email sign-up incentive) |
| App | `app/index.html` | Placeholder where the Inbox Investigator program goes |

## Business rules (all in `js/store.js`)
- You must be signed in to start the demo or buy a plan.
- Plans bill automatically every 30 days.
- The 7-day demo can be used **once per account** and access ends when it runs out.
- If a subscriber cancels, or a renewal payment fails, access ends **at the end of the current cycle**.
- If the renewal payment goes through, the subscription continues and the end date moves forward 30 days.
- The program pages (`app/`) check access every 30 seconds, so access is cut off as soon as the end date passes.

## Testing (for graders)
This is a **test-mode store**: no real money moves, and only these test cards are accepted (any future expiry such as `12/30`, any CVC):

| Card | Result |
|---|---|
| `4242 4242 4242 4242` | Payment succeeds and renewals succeed |
| `4000 0000 0000 0341` | First payment succeeds, then renewals **fail** |
| `4000 0000 0000 0002` | Declined at checkout |

Promo codes: `STUDENT20` (20% off), `REDFLAGS10` (10% off). Partner links: add `?ref=TECHTIPS` to any page link.

Use the **🧪 Test mode** button (bottom left of every page) to move the calendar forward +1, +7 or +30 days, force the next renewal to fail, show the inactivity pop-up right away, or erase all test data.
To see the pop-up after a short wait instead of 5 minutes, open `subscribe.html?popupSeconds=10`.

## Settings
Edit `js/config.js` to change prices, plans, promo codes, the contact email, or **`appUrl`**, which is where users are sent after paying.

## Limits of a static site
Accounts and billing are stored in the visitor's browser (localStorage) and renewals are processed when the visitor opens the site. A production version would move this to a server with a payment processor such as Stripe Billing, which charges cards automatically and reports failed payments to the server.
