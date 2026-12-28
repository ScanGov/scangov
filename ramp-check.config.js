// ramp-check configuration. Docs: https://github.com/Mayor-s-Office-of-Innovation/ramp-check#readme
//
// Accessibility checks for the built site: everything axe checks, plus
// motion, keyboard, reflow, text spacing, reading level and cross-page
// consistency.
//
// Run it against the sample build only, never a full build (tens of
// thousands of pages): `npm run build:counties`, then `npm run serve` in one
// shell and `npm run a11y` in another. Every page below is in the sample.
export default {
  baseURL: "http://127.0.0.1:8080",

  // A page per template: home, scores, an indicator and its group page,
  // rankings, issues, a site profile, county rankings, the quarterly report,
  // the dashboard, sites, status, search and 404.
  pages: [
    "/",
    "/scores/",
    "/scores/counties/",
    "/accessibility/",
    "/accessibility/cities/",
    "/rankings/",
    "/rankings/accessibility/",
    "/issues/",
    "/issues/reading-level/all/",
    "/org/county-of-san-diego-ca/",
    "/rankings/counties/",
    "/reports/2026-q4/",
    "/dashboards/",
    "/sites/",
    "/status/",
    "/search/",
    "/404.html",
  ],

  // The site has a light and a dark theme, so both are checked. The
  // "reduce" cell runs the motion audit. Mobile catches reflow.
  matrix: {
    colorScheme: ["light", "dark"],
    reducedMotion: ["reduce"],
    viewport: ["mobile", "desktop"],
  },

  // WCAG 2.2 A and AA block; AAA findings warn. Switch to "wcag-aaa" once the
  // AAA findings are fixed (components docs/plans/wcag-aaa.md).
  policy: "wcag22-aa",

  // Primary navigation, for the cross-page consistency check.
  consistency: { nav: "nav.navbar" },

  // Exceptions: every entry has a rule, target, reason, and expiry date.
  allowlist: "./a11y-allowlist.json",

  // Analytics would count every test visit as a real page view, so block it.
  //
  // Long pages set content-visibility: auto on their sections, which skips
  // drawing them until they scroll into view and gives them a placeholder
  // height meanwhile. Readers never see the placeholder, but axe measures it
  // and reports links in one section as covered by the next. The test turns
  // it off so the checks see the layout readers get.
  setup: async (page) => {
    await page.route(/google-analytics\.com|googletagmanager\.com/, (route) => route.abort());
    await page.addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        const style = document.createElement("style");
        style.textContent = "* { content-visibility: visible !important; }";
        document.head.append(style);
      });
    });
  },

  out: "ramp-check-report",
};
