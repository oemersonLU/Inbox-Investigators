/* =========================================================
   Inbox Investigators — site settings
   Edit this file to change prices, the app link, or emails.
   ========================================================= */
window.II_CONFIG = {
  companyName: "Inbox Investigators",
  productName: "Inbox Investigator",

  /* Where subscribers are sent after paying or signing in.
     - If you put the Inbox Investigator program in the "app" folder
       of this same repository, leave this as "app/index.html".
     - If the program is hosted somewhere else (Render, a second
       GitHub Pages repo, etc.), paste its full https:// link here. */
  appUrl: "https://inboxinvestigator.onrender.com/",
  /* Example for a Python app hosted on Render:
     appUrl: "https://inbox-investigator.onrender.com/",          */

  /* Shared code word for handing access to a separately hosted
     Python app. Put the SAME value in the app's
     II_HANDOFF_SECRET environment variable. Change it! */
  appHandoffSecret: "ValorantApexLegendsSilver2PeakGold2Peak",

  /* true = coursework test mode (Test mode button visible, and a
     separately hosted app re-checks access every minute so
     fast-forwarding the calendar takes effect quickly). */
  testMode: true,

  /* Contact form + newsletter go here (via FormSubmit.co, free). */
  contactEmail: "olivia.emerson@lander.edu",

  /* Billing rules */
  billingCycleDays: 30,
  demoDays: 7,
  inactivityPopupMinutes: 5,

  /* Plans — prices are per 30-day cycle */
  plans: [
    {
      id: "personal",
      name: "Personal",
      price: 4.99,
      tagline: "For students and everyday inboxes",
      features: ["1 user", "Unlimited email checks", "Phishing / legit verdict + confidence score", "\"Uncertain\" flag on low-confidence results"],
      featured: true
    },
    {
      id: "family",
      name: "Family",
      price: 9.99,
      tagline: "Protect the whole household",
      features: ["Up to 5 family members", "Everything in Personal", "Shared family PC friendly", "Red Flags checklist for every member"]
    },
    {
      id: "business",
      name: "Small Business",
      price: 19.99,
      tagline: "For micro-businesses and teams",
      features: ["Up to 10 staff", "Everything in Family", "Result log for later review", "Priority email support"]
    }
  ],

  /* Promo codes: code -> percent off every renewal */
  promoCodes: {
    "STUDENT20": { percent: 20, label: "Student discount (20% off)" },
    "REDFLAGS10": { percent: 10, label: "Newsletter subscriber (10% off)" }
  },

  /* Campus partner / affiliate codes (?ref=CODE in a link) */
  affiliates: {
    "CAMPUSCYBER": "Campus cybersecurity club partner",
    "TECHTIPS": "Student tech creator partner"
  }
};
