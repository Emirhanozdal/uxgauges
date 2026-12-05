// The rule catalogue: what each check measures, which threshold it is held to, and where that threshold comes from.
// A rule turns one measured value into a score between 0 and 1 by straight-line interpolation between `bad` and `good`.

export type HeuristicId = 'H1' | 'H2' | 'H3' | 'H4' | 'H5' | 'H6' | 'H7' | 'H8' | 'H9' | 'H10' | 'L';

/**
 * How firm the threshold is.
 * - standard: taken from a published standard (WCAG 2.2, HTML).
 * - research: taken from published usability research.
 * - guideline: a widely used design guideline; the number is a convention, not a finding.
 * - reference: the 25th and 90th percentile of the reference set of pages (see reference.ts), where the literature gives a
 *   direction (less is better) but no number.
 * - provisional: our own starting value, to be replaced by calibration against expert ratings.
 */
export type Basis = 'standard' | 'research' | 'guideline' | 'reference' | 'provisional';

/**
 * - scored: the value is held to the threshold and counts towards the heuristic's score.
 * - descriptive: the value is reported, with no score, because the literature gives no direction or threshold for it.
 * - judged: a yes/no question a language model answers from the page's evidence, several times; reported with its
 *   agreement across runs, apart from the measured score.
 */
export type Kind = 'scored' | 'descriptive' | 'judged';
/** Where the value comes from: the DOM and computed styles, axe-core, pixels of a screenshot, or an interaction probe (CLI and MCP only). */
export type Method = 'dom' | 'axe' | 'pixels' | 'probe' | 'pages' | 'judged';

export interface Rule {
  id: string;
  heuristic: HeuristicId;
  title: string;
  /** What is measured, in one sentence a reader can check by hand. */
  measures: string;
  unit: string;
  good: number;
  bad: number;
  basis: Basis;
  source: string;
  /** Which viewport the value is taken from. */
  at: 'desktop' | 'mobile';
  kind?: Kind;
  method?: Method;
  /** For judged rules: the yes/no question, where yes means the page does well. */
  question?: string;
  /** For judged rules: two rewordings of the question with the same meaning, asked in the robustness audit. */
  paraphrases?: [string, string];
}

/**
 * A signal the catalogue defines for a heuristic but this version does not assess. Listed so the coverage of each
 * heuristic is reported honestly rather than implied.
 */
export interface Planned { id: string; heuristic: HeuristicId; title: string; via: 'probe' | 'judged' | 'dom' | 'pixels' | 'pages' }

export const HEURISTICS: Record<HeuristicId, string> = {
  H1: 'Visibility of system status',
  H2: 'Match between the system and the real world',
  H3: 'User control and freedom',
  H4: 'Consistency and standards',
  H5: 'Error prevention',
  H6: 'Recognition rather than recall',
  H7: 'Flexibility and efficiency of use',
  H8: 'Aesthetic and minimalist design',
  H9: 'Help users recognise, diagnose and recover from errors',
  H10: 'Help and documentation',
  L: 'Legibility',
};

const r = (rule: Rule) => rule;

export const RULES: Rule[] = [
  // H1
  r({ id: 'h1.page-title', heuristic: 'H1', title: 'Page title says where the visitor is', measures: 'The document title exists and is not a placeholder or only the host name (1 = yes, 0.5 = generic, 0 = missing).', unit: 'score', good: 1, bad: 0, basis: 'standard', source: 'WCAG 2.2 SC 2.4.2 Page Titled', at: 'desktop' }),
  r({ id: 'h1.current-location', heuristic: 'H1', title: 'Navigation marks the current page', measures: 'Of the navigation links that point at this page, whether one is marked with aria-current or a style its siblings lack (1 = marked).', unit: 'score', good: 1, bad: 0, basis: 'guideline', source: 'WAI-ARIA 1.2 aria-current; Nielsen Norman Group, navigation "you are here" indicators', at: 'desktop' }),
  r({ id: 'h1.focus-visible', heuristic: 'H1', title: 'Keyboard focus is visible', measures: 'Share of focusable controls whose outline, shadow, border, background or text changes when they receive focus: reached with the Tab key in the CLI and MCP server, focused by script in the panel.', unit: 'share', good: 0.95, bad: 0.5, basis: 'standard', source: 'WCAG 2.2 SC 2.4.7 Focus Visible', at: 'desktop' }),

  r({ id: 'h1.response-time', heuristic: 'H1', title: 'Controls react at once', measures: 'Share of clicked controls (toggles, tabs, menus; never links, submit buttons or anything that deletes, pays or signs out) after which the page changes within 0.1 s.', unit: 'share', good: 0.9, bad: 0.5, basis: 'research', source: 'Nielsen (1993), Usability Engineering, response time limits: 0.1 s feels instantaneous (after Miller 1968)', at: 'desktop', method: 'probe' }),
  r({ id: 'h1.busy-state', heuristic: 'H1', title: 'Slow actions show progress', measures: 'Share of clicked controls that start a request after which a sign of progress appears within 1 s while the request waits unanswered (it is held, never sent): a spinner, progress bar, skeleton, aria-busy, a disabled or relabelled control, a live region announcing loading, or a busy cursor.', unit: 'share', good: 0.9, bad: 0.5, basis: 'research', source: 'Nielsen (1993), Usability Engineering, response time limits: past 1 s the visitor needs to see that the system is working; Myers (1985), "The importance of percent-done progress indicators for computer-human interfaces", CHI \'85', at: 'desktop', method: 'probe' }),

  // H2
  r({ id: 'h2.raw-values', heuristic: 'H2', title: 'No raw program values in the interface', measures: 'Visible text that is "undefined", "NaN", "[object Object]", an unfilled {{template}} or lorem ipsum.', unit: 'count', good: 0, bad: 1, basis: 'guideline', source: 'Nielsen (1994), heuristic 2: speak the users\' language', at: 'desktop' }),
  r({ id: 'h2.lang', heuristic: 'H2', title: 'Page language is declared', measures: 'The html element carries a valid lang attribute (axe-core rules html-has-lang and html-lang-valid; 1 = yes).', unit: 'score', good: 1, bad: 0, basis: 'standard', source: 'WCAG 2.2 SC 3.1.1 Language of Page', at: 'desktop', method: 'axe' }),
  r({ id: 'h2.sentence-length', heuristic: 'H2', title: 'Sentences are short', measures: 'Mean words per sentence in paragraphs and list items.', unit: 'words', good: 20, bad: 30, basis: 'guideline', source: 'Plain language guidance: GOV.UK content design (25 words at most), US Federal Plain Language Guidelines (15 to 20 on average)', at: 'desktop' }),

  r({ id: 'h2.readability', heuristic: 'H2', title: 'Readability of running text', measures: 'Ateşman readability (Turkish) or Flesch reading ease (English) of paragraph text, from words per sentence and syllables per word, on pages with at least 100 words of it; higher is easier.', unit: 'index', good: 0, bad: 0, basis: 'research', source: 'Ateşman (1997), Türkçede okunabilirliğin ölçülmesi, Dil Dergisi 58; Bezirci and Yılmaz (2010), DEÜ Mühendislik Fakültesi Fen Bilimleri Dergisi 12(3); Flesch (1948); Kincaid et al. (1975). Built on prose, not interface text, so reported without a score', at: 'desktop', kind: 'descriptive' }),
  r({ id: 'h2.formats', heuristic: 'H2', title: 'Dates and numbers follow the page language', measures: 'Share of unambiguous numbers, money amounts, percentages and numeric dates in the text whose decimal mark or day-month order differs from the convention of the page language (at least 3 such values; passages marked with another language are left out).', unit: 'share', good: 0, bad: 0.3, basis: 'guideline', source: 'Unicode CLDR locale data (decimal symbol, short date pattern); W3C Internationalization, "Date formats"; Nielsen (1994), heuristic 2: follow real-world conventions', at: 'desktop' }),

  // H3
  r({ id: 'h3.dialog-close', heuristic: 'H3', title: 'Open dialogs can be closed', measures: 'Share of dialogs and large overlays open on load that contain a close or decline control.', unit: 'share', good: 1, bad: 0, basis: 'guideline', source: 'WAI-ARIA Authoring Practices, dialog pattern; Nielsen (1994), heuristic 3: clearly marked emergency exit', at: 'desktop' }),
  r({ id: 'h3.new-window', heuristic: 'H3', title: 'Own pages open in the same tab', measures: 'Share of links to the same site that open a new tab or window without saying so.', unit: 'share', good: 0.02, bad: 0.2, basis: 'standard', source: 'WCAG 2.2 technique G201 (advisory); SC 3.2.5 Change on Request', at: 'desktop' }),
  r({ id: 'h3.autoplay-sound', heuristic: 'H3', title: 'No sound plays by itself', measures: 'Audio or video elements playing with sound on load.', unit: 'count', good: 0, bad: 1, basis: 'standard', source: 'WCAG 2.2 SC 1.4.2 Audio Control', at: 'desktop' }),

  r({ id: 'h3.escape', heuristic: 'H3', title: 'Escape closes what opened', measures: 'Share of menus, dialogs and popups opened by a click that close when Escape is pressed.', unit: 'share', good: 0.9, bad: 0.5, basis: 'guideline', source: 'WAI-ARIA Authoring Practices: dialog, menu button and listbox patterns (Escape closes)', at: 'desktop', method: 'probe' }),
  r({ id: 'h3.focus-return', heuristic: 'H3', title: 'Focus returns after closing', measures: 'Share of those closed with Escape after which keyboard focus is back on the control that opened them.', unit: 'share', good: 0.9, bad: 0.5, basis: 'guideline', source: 'WAI-ARIA Authoring Practices, dialog pattern; WCAG 2.2 SC 2.4.3 Focus Order', at: 'desktop', method: 'probe' }),

  // H4
  r({ id: 'h4.font-families', heuristic: 'H4', title: 'Few typefaces', measures: 'Typefaces that set at least 2% of the visible text, icon fonts excluded.', unit: 'count', good: 2, bad: 5, basis: 'guideline', source: 'Typographic practice: one or two families per interface (Material Design 3 type scale; Apple Human Interface Guidelines)', at: 'desktop' }),
  r({ id: 'h4.font-sizes', heuristic: 'H4', title: 'A small type scale', measures: 'Distinct font sizes that set at least 1% of the visible text.', unit: 'count', good: 6, bad: 12, basis: 'guideline', source: 'Type scale practice: Material Design 3 defines 15 roles over 10 sizes; product scales commonly use 5 to 8', at: 'desktop' }),
  r({ id: 'h4.text-colors', heuristic: 'H4', title: 'Few text colours', measures: 'Distinct text colours that set at least 1% of the visible text, near-identical colours merged.', unit: 'count', good: 3, bad: 7, basis: 'reference', source: 'Direction: design-token dispersion against a reference set (fewer is more consistent). Thresholds: Reference set of 81 pages, December 2026 (reference/): pass at the 25th percentile, fail at the 90th', at: 'desktop' }),
  r({ id: 'h4.button-styles', heuristic: 'H4', title: 'Buttons share a few styles', measures: 'Distinct button looks (fill, radius, type size, weight, height) among the visible buttons.', unit: 'count', good: 4, bad: 10, basis: 'guideline', source: 'Design system practice: primary, secondary, tertiary and destructive variants (Material Design 3 common buttons)', at: 'desktop' }),
  r({ id: 'h4.spacing-grid', heuristic: 'H4', title: 'Spacing follows a grid', measures: 'Share of non-zero padding, gap and vertical margin values that are multiples of 4 px.', unit: 'share', good: 0.9, bad: 0.6, basis: 'guideline', source: 'Material Design 8 dp grid with 4 dp increments; Apple Human Interface Guidelines layout', at: 'desktop' }),
  r({ id: 'h4.radii', heuristic: 'H4', title: 'Few corner radii', measures: 'Distinct non-zero corner radii in use, fully rounded counted once.', unit: 'count', good: 1, bad: 7, basis: 'reference', source: 'Direction: design-token dispersion against a reference set (fewer is more consistent). Thresholds: Reference set of 81 pages, December 2026 (reference/): pass at the 25th percentile, fail at the 90th', at: 'desktop' }),
  r({ id: 'h4.link-distinct', heuristic: 'H4', title: 'Links in text look like links', measures: 'Share of links inside running text that are underlined or differ from the text around them by a contrast of 3:1.', unit: 'share', good: 0.95, bad: 0.5, basis: 'standard', source: 'WCAG 2.2 SC 1.4.1 Use of Color, technique G183 and failure F73', at: 'desktop' }),
  r({ id: 'h4.logo-home', heuristic: 'H4', title: 'The logo leads home', measures: 'The logo link at the top of the page points at the home page (1 = yes).', unit: 'score', good: 1, bad: 0, basis: 'research', source: 'Nielsen Norman Group, homepage usability guidelines (logo links to the homepage)', at: 'desktop' }),
  r({ id: 'h4.same-name', heuristic: 'H4', title: 'One name, one destination', measures: 'Share of link names used more than once that lead to different places.', unit: 'share', good: 0, bad: 0.3, basis: 'standard', source: 'WCAG 2.2 SC 2.4.4 Link Purpose and SC 3.2.4 Consistent Identification', at: 'desktop' }),
  r({ id: 'h4.across-pages', heuristic: 'H4', title: 'Navigation stays the same across pages', measures: 'Of up to three pages linked from the main navigation, the share where at least 60% of the navigation links are still there, in the same relative order, and the logo stays within 40 px of its place.', unit: 'share', good: 1, bad: 0.5, basis: 'standard', source: 'WCAG 2.2 SC 3.2.3 Consistent Navigation and SC 3.2.4 Consistent Identification', at: 'desktop', method: 'pages' }),
  r({ id: 'h4.headings', heuristic: 'H4', title: 'Headings form an outline', measures: 'Outline problems: no h1, more than one h1, skipped levels (each counts once).', unit: 'count', good: 0, bad: 3, basis: 'guideline', source: 'WCAG 2.2 SC 1.3.1 and 2.4.6, technique G141', at: 'desktop' }),

  // H5
  r({ id: 'h5.input-types', heuristic: 'H5', title: 'Fields ask for the right keyboard', measures: 'Share of email, phone and web address fields declared as plain text.', unit: 'share', good: 0, bad: 0.5, basis: 'standard', source: 'HTML Living Standard, input types email, tel and url', at: 'mobile' }),
  r({ id: 'h5.autocomplete', heuristic: 'H5', title: 'Personal fields can be filled automatically', measures: 'Share of name, contact, address and sign-in fields without a valid autocomplete value.', unit: 'share', good: 0, bad: 0.5, basis: 'standard', source: 'WCAG 2.2 SC 1.3.5 Identify Input Purpose', at: 'desktop' }),
  r({ id: 'h5.required-marked', heuristic: 'H5', title: 'Required fields are marked', measures: 'Share of required fields whose label or nearby text says so.', unit: 'share', good: 0.9, bad: 0.3, basis: 'standard', source: 'WCAG 2.2 SC 3.3.2 Labels or Instructions', at: 'desktop' }),
  r({ id: 'h5.constraints', heuristic: 'H5', title: 'Fields limit input to what is valid', measures: 'Share of fields labelled as a quantity, amount, age or date that accept any text: no number or date type, inputmode, pattern or date picker.', unit: 'share', good: 0, bad: 0.5, basis: 'standard', source: 'HTML Living Standard: input types number and date, the inputmode and pattern attributes; Nielsen (1994), heuristic 5: constraints prevent errors', at: 'desktop' }),
  r({ id: 'h5.target-size', heuristic: 'H5', title: 'Touch targets are large enough', measures: 'Share of controls on a phone screen that fail axe-core target-size: smaller than 24 by 24 px without the spacing exception.', unit: 'share', good: 0.02, bad: 0.2, basis: 'standard', source: 'WCAG 2.2 SC 2.5.8 Target Size (Minimum)', at: 'mobile', method: 'axe' }),

  // H6
  r({ id: 'h6.unlabelled-fields', heuristic: 'H6', title: 'Fields keep a visible label', measures: 'Share of form fields named only by a placeholder, or not at all.', unit: 'share', good: 0, bad: 0.3, basis: 'research', source: 'Nielsen Norman Group, "Placeholders in form fields are harmful"; WCAG 2.2 SC 3.3.2', at: 'desktop' }),
  r({ id: 'h6.label-proximity', heuristic: 'H6', title: 'Labels sit by their own field', measures: 'Share of visible field labels that are closer to another field than to the field they belong to (edge-to-edge distance), on forms with more than one field.', unit: 'share', good: 0, bad: 0.2, basis: 'guideline', source: 'Gestalt law of proximity (Wertheimer 1923); Nielsen Norman Group, "Website forms usability: top 10 recommendations" (keep labels close to their fields)', at: 'desktop' }),
  r({ id: 'h6.icon-only', heuristic: 'H6', title: 'Icons come with words', measures: 'Share of controls that show only an icon, leaving out widely known ones (close, search, menu, cart, social networks).', unit: 'share', good: 0.05, bad: 0.25, basis: 'research', source: 'Nielsen Norman Group, "Icon usability" (labels next to icons)', at: 'desktop' }),
  r({ id: 'h6.nav-visible', heuristic: 'H6', title: 'Main navigation is visible on a wide screen', measures: 'At desktop width the main navigation shows its links rather than a menu button (1 = visible).', unit: 'score', good: 1, bad: 0, basis: 'research', source: 'Nielsen Norman Group (2016), "Hamburger menus and hidden navigation hurt UX metrics"', at: 'desktop' }),
  r({ id: 'h6.link-purpose', heuristic: 'H6', title: 'Link text says where it goes', measures: 'Share of links named only "click here", "read more" or similar.', unit: 'share', good: 0.02, bad: 0.15, basis: 'standard', source: 'WCAG 2.2 SC 2.4.4 and 2.4.9 Link Purpose', at: 'desktop' }),
  r({ id: 'h6.breadcrumbs', heuristic: 'H6', title: 'Deep pages show the path', measures: 'Pages two or more levels deep have breadcrumbs (1 = yes).', unit: 'score', good: 1, bad: 0, basis: 'guideline', source: 'Nielsen Norman Group, breadcrumbs guidelines; WAI-ARIA Authoring Practices breadcrumb pattern', at: 'desktop' }),

  // H7
  r({ id: 'h7.search', heuristic: 'H7', title: 'A content-rich site offers search', measures: 'A search field or search control exists on pages that link to 30 or more pages of the same site (1 = yes).', unit: 'score', good: 1, bad: 0, basis: 'research', source: 'Nielsen Norman Group, search usability guidelines', at: 'desktop' }),
  r({ id: 'h7.bypass', heuristic: 'H7', title: 'Repeated blocks can be skipped', measures: 'A skip link, landmarks or headings let keyboard users pass repeated blocks (axe-core bypass; 1 = yes).', unit: 'score', good: 1, bad: 0, basis: 'standard', source: 'WCAG 2.2 SC 2.4.1 Bypass Blocks', at: 'desktop', method: 'axe' }),
  r({ id: 'h7.pointer-only', heuristic: 'H7', title: 'Clickable things work with a keyboard', measures: 'Share of clickable-looking elements (pointer cursor) that cannot receive keyboard focus.', unit: 'share', good: 0, bad: 0.1, basis: 'standard', source: 'WCAG 2.2 SC 2.1.1 Keyboard', at: 'desktop' }),
  r({ id: 'h7.zoom', heuristic: 'H7', title: 'Zoom is allowed', measures: 'The viewport meta tag allows pinch zoom to at least 200% (axe-core meta-viewport; 1 = yes).', unit: 'score', good: 1, bad: 0, basis: 'standard', source: 'WCAG 2.2 SC 1.4.4 Resize Text', at: 'mobile', method: 'axe' }),

  r({ id: 'h7.tab-order', heuristic: 'H7', title: 'Keyboard order follows the page', measures: 'Share of Tab presses (up to 40) that jump back up the page; a keyboard trap counts as a full failure.', unit: 'share', good: 0.05, bad: 0.25, basis: 'standard', source: 'WCAG 2.2 SC 2.4.3 Focus Order and SC 2.1.2 No Keyboard Trap', at: 'desktop', method: 'probe' }),

  // H8
  r({ id: 'h8.fold-elements', heuristic: 'H8', title: 'First screen is not crowded', measures: 'Visible text blocks, images and controls on the first desktop screen.', unit: 'count', good: 26, bad: 112, basis: 'reference', source: 'Direction: visual complexity slows visual search (Baughan et al., CHI 2020) and lowers first-impression appeal (Reinecke et al., CHI 2013). Thresholds: Reference set of 81 pages, December 2026 (reference/): pass at the 25th percentile, fail at the 90th', at: 'desktop' }),
  r({ id: 'h8.contour-density', heuristic: 'H8', title: 'Low visual clutter', measures: 'Share of first-screen pixels on a Canny contour, as Aalto Interface Metrics m4 computes it (OpenCV Gaussian blur sigma 2, Canny 28.05/68.85).', unit: 'share', good: 0.018, bad: 0.0464, basis: 'reference', source: 'Miniukovich and De Angeli (CHI 2015, AVI 2014); Rosenholtz et al. (2007); Aalto Interface Metrics m4 (MIT). Thresholds: Reference set of 81 pages, December 2026 (reference/): pass at the 25th percentile, fail at the 90th', at: 'desktop', method: 'pixels' }),
  r({ id: 'h8.feature-congestion', heuristic: 'H8', title: 'Feature congestion', measures: 'Rosenholtz feature congestion of the first screen (colour, contrast and orientation clutter over three scales), as Aalto Interface Metrics m8 computes it.', unit: 'index', good: 3.062, bad: 5.347, basis: 'reference', source: 'Direction: clutter slows visual search (Rosenholtz, Li and Nakano 2007, Measuring visual clutter, Journal of Vision 7(2); Aalto Interface Metrics m8 (MIT). Thresholds: Reference set of 81 pages, December 2026 (reference/): pass at the 25th percentile, fail at the 90th', at: 'desktop', method: 'pixels' }),
  r({ id: 'h8.subband-entropy', heuristic: 'H8', title: 'Subband entropy', measures: 'Mean Shannon entropy of the bands of a steerable pyramid over L, a and b, as Aalto Interface Metrics m7 computes it.', unit: 'index', good: 2.158, bad: 3.322, basis: 'reference', source: 'Direction: clutter slows visual search (Rosenholtz, Li and Nakano 2007); Aalto Interface Metrics m7 (MIT). Thresholds: Reference set of 81 pages, December 2026 (reference/): pass at the 25th percentile, fail at the 90th', at: 'desktop', method: 'pixels' }),
  r({ id: 'h8.colourfulness', heuristic: 'H8', title: 'Colourfulness', measures: 'Hasler and Süsstrunk colourfulness of the first screen, as in Aalto Interface Metrics.', unit: 'index', good: 0, bad: 0, basis: 'research', source: 'Hasler and Süsstrunk (2003); Reinecke et al. (CHI 2013) on colourfulness and appeal; Aalto Interface Metrics (MIT)', at: 'desktop', kind: 'descriptive', method: 'pixels' }),
  r({ id: 'h8.whitespace', heuristic: 'H8', title: 'White space', measures: 'Share of the first screen not covered by text, images or controls (Aalto Interface Metrics white space, computed from element boxes instead of image segmentation, overlaps counted once).', unit: 'share', good: 0, bad: 0, basis: 'research', source: 'Ngo, Teo and Byrne (2003); Miniukovich and De Angeli (CHI 2015); Aalto Interface Metrics (MIT)', at: 'desktop', kind: 'descriptive' }),
  r({ id: 'h8.grid-quality', heuristic: 'H8', title: 'Alignment lines', measures: 'Distinct horizontal plus vertical alignment lines (left, right, top and bottom edges) of first-screen elements, as Aalto Interface Metrics grid quality counts them.', unit: 'count', good: 0, bad: 0, basis: 'research', source: 'Miniukovich and De Angeli (CHI 2015) grid quality; Aalto Interface Metrics (MIT)', at: 'desktop', kind: 'descriptive' }),
  r({ id: 'h8.text-density', heuristic: 'H8', title: 'Words on the first screen', measures: 'Words visible on the first desktop screen.', unit: 'words', good: 0, bad: 0, basis: 'research', source: 'Descriptive; the literature gives no direction for a whole page', at: 'desktop', kind: 'descriptive' }),
  r({ id: 'h8.cta-competition', heuristic: 'H8', title: 'One clear main action', measures: 'Filled, high-contrast buttons on the first screen.', unit: 'count', good: 2, bad: 6, basis: 'guideline', source: 'Visual hierarchy practice: one primary action per view (Material Design 3, filled button guidance)', at: 'desktop' }),
  r({ id: 'h8.motion', heuristic: 'H8', title: 'Nothing moves endlessly', measures: 'Visible animations and muted autoplaying videos that run longer than five seconds.', unit: 'count', good: 0, bad: 3, basis: 'standard', source: 'WCAG 2.2 SC 2.2.2 Pause, Stop, Hide', at: 'desktop' }),
  r({ id: 'h8.overlays', heuristic: 'H8', title: 'Content is not covered on arrival', measures: 'Share of the first screen covered by fixed layers other than a slim header or footer bar.', unit: 'share', good: 0.15, bad: 0.4, basis: 'research', source: 'Nielsen Norman Group, "Popups: 10 problematic trends and alternatives"', at: 'mobile' }),

  // H9
  r({ id: 'h9.error-shown', heuristic: 'H9', title: 'Invalid input gets an error', measures: 'Share of forms that, submitted with a required field empty or an email, phone or address field filled wrongly, show an error (the browser\'s own message counts). Nothing is sent: every non-GET request is blocked.', unit: 'share', good: 1, bad: 0.5, basis: 'standard', source: 'WCAG 2.2 SC 3.3.1 Error Identification', at: 'desktop', method: 'probe' }),
  r({ id: 'h9.error-placed', heuristic: 'H9', title: 'The error sits by its field', measures: 'Share of shown errors that sit next to their field or are linked to it with aria-describedby or aria-errormessage.', unit: 'share', good: 0.9, bad: 0.5, basis: 'research', source: 'Nielsen Norman Group, "Error-message guidelines" (place the message near the error); WCAG 2.2 SC 3.3.1', at: 'desktop', method: 'probe' }),
  r({ id: 'h9.error-kept', heuristic: 'H9', title: 'Input survives an error', measures: 'Share of those forms where what was typed is still in the fields after the failed submission.', unit: 'share', good: 1, bad: 0.5, basis: 'research', source: 'Nielsen Norman Group, "Error-message guidelines" (preserve the user\'s input)', at: 'desktop', method: 'probe' }),

  // H10
  r({ id: 'h10.help', heuristic: 'H10', title: 'Help can be found', measures: 'A help, documentation, FAQ, support or contact link, an email or phone link, or a chat widget (1 = yes).', unit: 'score', good: 1, bad: 0, basis: 'standard', source: 'WCAG 2.2 SC 3.2.6 Consistent Help; Nielsen (1994), heuristic 10', at: 'desktop' }),

  // Legibility
  r({ id: 'l.contrast', heuristic: 'L', title: 'Text has enough contrast', measures: 'Share of text elements axe-core color-contrast fails (below 4.5:1, or 3:1 for large text); elements over images, which axe cannot decide, are left out.', unit: 'share', good: 0.02, bad: 0.2, basis: 'standard', source: 'WCAG 2.2 SC 1.4.3 Contrast (Minimum)', at: 'desktop', method: 'axe' }),
  r({ id: 'l.body-size', heuristic: 'L', title: 'Body text is large enough on a phone', measures: 'Share of paragraph text set below 14 px on a phone screen.', unit: 'share', good: 0.1, bad: 0.5, basis: 'guideline', source: 'Apple Human Interface Guidelines (17 pt body); Material Design 3 (14 to 16 sp body)', at: 'mobile' }),
  r({ id: 'l.line-height', heuristic: 'L', title: 'Lines have room', measures: 'Share of paragraph text with line height below 1.3 times its size.', unit: 'share', good: 0.1, bad: 0.5, basis: 'standard', source: 'WCAG 2.2 SC 1.4.8 Visual Presentation (1.5 recommended) and SC 1.4.12', at: 'desktop' }),
  r({ id: 'l.line-length', heuristic: 'L', title: 'Lines are not too long', measures: 'Share of paragraph text set in lines longer than 90 characters.', unit: 'share', good: 0.1, bad: 0.5, basis: 'standard', source: 'WCAG 2.2 SC 1.4.8 Visual Presentation (80 characters); Dyson (2004) on line length', at: 'desktop' }),

  r({ id: 'l.justified', heuristic: 'L', title: 'Text is not justified', measures: 'Share of paragraph text set with text-align: justify (left-to-right scripts).', unit: 'share', good: 0.1, bad: 0.5, basis: 'standard', source: 'WCAG 2.2 SC 1.4.8 Visual Presentation (text is not justified); British Dyslexia Association Style Guide', at: 'desktop' }),
  r({ id: 'l.all-caps', heuristic: 'L', title: 'Running text is not in capitals', measures: 'Share of paragraph text set in capital letters, by text-transform or as typed.', unit: 'share', good: 0.05, bad: 0.3, basis: 'research', source: 'Tinker (1963), Legibility of Print: all-capital text is read more slowly; Arditi and Cho (2007), Vision Research 47(19)', at: 'desktop' }),
  r({ id: 'l.text-clipped', heuristic: 'L', title: 'Text is not cut off', measures: 'Share of text elements on a phone screen cut off by a box that hides its overflow, without an ellipsis or line clamp that marks the cut as intended.', unit: 'share', good: 0.01, bad: 0.1, basis: 'standard', source: 'WCAG 2.2 SC 1.4.10 Reflow and SC 1.4.4 Resize Text (no loss of content)', at: 'mobile' }),

  // Judged: answered by a language model from the page's evidence, five times, with agreement reported (src/judge.ts).
  r({ id: 'h2.wording', heuristic: 'H2', title: "Wording is the visitor's, not the system's", measures: 'Yes/no judgement by a language model from a screenshot and the text of the page, run five times; the value is the share of runs that answered yes.', unit: 'share', good: 1, bad: 0, basis: 'guideline', source: "Nielsen (1994), heuristic 2", at: 'desktop', kind: 'judged', method: 'judged', question: "Is the interface text (headings, buttons, labels, messages) written in words the intended visitor would use, without internal jargon, codes or system terms?", paraphrases: ["Would the intended visitor understand the headings, buttons, labels and messages without knowing the organisation's internal terms, codes or technical vocabulary?", 'Is the interface free of jargon, internal codes and system terms that the intended visitor would not use themselves?'] }),
  r({ id: 'h4.conventions', heuristic: 'H4', title: "Common elements sit where visitors expect them", measures: 'Yes/no judgement by a language model from a screenshot and the text of the page, run five times; the value is the share of runs that answered yes.', unit: 'share', good: 1, bad: 0, basis: 'guideline', source: "Nielsen (1994), heuristic 4; Tuch et al. (2012) on prototypicality", at: 'desktop', kind: 'judged', method: 'judged', question: "Do common elements (logo, main navigation, search, account, cart, footer links) appear where visitors to this kind of site usually look for them?", paraphrases: ['Are the logo, main navigation, search, account, cart and footer links placed where people visiting this type of site would normally expect to find them?', 'Would a visitor used to similar sites find the usual elements (logo, navigation, search, account, cart, footer) in their customary places on this page?'] }),
  r({ id: 'h5.destructive', heuristic: 'H5', title: "Destructive controls stand apart", measures: 'Yes/no judgement by a language model from a screenshot and the text of the page, run five times; the value is the share of runs that answered yes.', unit: 'share', good: 1, bad: 0, basis: 'guideline', source: "Nielsen (1994), heuristic 5", at: 'desktop', kind: 'judged', method: 'judged', question: "Are controls that delete, cancel, pay or cannot be undone visually distinct from and placed apart from the ordinary actions next to them? Answer yes if there are none on the page.", paraphrases: ['Are actions that delete, cancel, pay or cannot be reversed clearly set apart, in look and position, from the ordinary actions around them? Answer yes if the page has none.', 'Would a visitor be unlikely to trigger a deleting, cancelling, paying or irreversible action by mistake, because it looks different from and sits away from the everyday actions? Answer yes if there are none.'] }),
  r({ id: 'h6.options-visible', heuristic: 'H6', title: "Choices are shown, not remembered", measures: 'Yes/no judgement by a language model from a screenshot and the text of the page, run five times; the value is the share of runs that answered yes.', unit: 'share', good: 1, bad: 0, basis: 'guideline', source: "Nielsen (1994), heuristic 6", at: 'desktop', kind: 'judged', method: 'judged', question: "Can a visitor see the options and information they need for the main task on this screen, without having to remember them from elsewhere?", paraphrases: ["Are the options and information needed for the page's main task visible on this screen, so the visitor does not have to recall them from another page?", 'Can the main task on this screen be done by recognising what is shown, without remembering options or details from elsewhere?'] }),
  r({ id: 'h7.accelerators', heuristic: 'H7', title: "Frequent tasks have shortcuts", measures: 'Yes/no judgement by a language model from a screenshot and the text of the page, run five times; the value is the share of runs that answered yes.', unit: 'share', good: 1, bad: 0, basis: 'guideline', source: "Nielsen (1994), heuristic 7", at: 'desktop', kind: 'judged', method: 'judged', question: "Does the page offer shortcuts for frequent tasks (search, quick links, filters, saved items, keyboard shortcuts) suited to its purpose? Answer yes if the page is too simple to need any.", paraphrases: ['Does the page provide quick routes for frequent tasks (search, quick links, filters, saved items or keyboard shortcuts) that fit what it is for? Answer yes if it is too simple to need them.', "Would a frequent visitor find shortcuts here (search, quick links, filters, saved items, keyboard shortcuts) suited to the page's purpose? Answer yes if the page is simple enough not to need any."] }),
  r({ id: 'h8.relevance', heuristic: 'H8', title: "Only content the task needs", measures: 'Yes/no judgement by a language model from a screenshot and the text of the page, run five times; the value is the share of runs that answered yes.', unit: 'share', good: 1, bad: 0, basis: 'guideline', source: "Nielsen (1994), heuristic 8", at: 'desktop', kind: 'judged', method: 'judged', question: "Is everything on the first screen relevant to what a visitor comes to this page for, with no decoration, promotion or text that competes with the main content?", paraphrases: ['Does everything on the first screen serve what a visitor comes to this page for, without decoration, promotion or text competing with the main content?', 'Is the first screen free of elements (decoration, promotions, extra text) that draw attention away from the content the visitor came for?'] }),
  r({ id: 'h9.error-fix', heuristic: 'H9', title: "The message says how to fix it", measures: 'Yes/no judgement by a language model from a screenshot and the text of the page, run five times; the value is the share of runs that answered yes.', unit: 'share', good: 1, bad: 0, basis: 'guideline', source: "Nielsen (1994), heuristic 9; Nielsen Norman Group, error-message guidelines", at: 'desktop', kind: 'judged', method: 'judged', question: "Do the error messages observed (listed in the evidence) say in plain words what went wrong and how to fix it? Answer cannot tell if no error message was observed.", paraphrases: ['Do the observed error messages (in the evidence) explain plainly what went wrong and what to do to fix it? Answer cannot tell if no error message was observed.', 'Would a visitor reading the observed error messages (listed in the evidence) know both what the problem is and how to correct it? Answer cannot tell if none was observed.'] }),
  r({ id: 'h10.contextual', heuristic: 'H10', title: "Help next to complex fields", measures: 'Yes/no judgement by a language model from a screenshot and the text of the page, run five times; the value is the share of runs that answered yes.', unit: 'share', good: 1, bad: 0, basis: 'guideline', source: "Nielsen (1994), heuristic 10", at: 'desktop', kind: 'judged', method: 'judged', question: "Where the page asks for anything non-obvious (formats, codes, choices with consequences), is help or an example given right there? Answer yes if nothing on the page needs it.", paraphrases: ['Where the page asks for something non-obvious (a format, a code, a choice with consequences), is help or an example given right next to it? Answer yes if nothing on the page needs it.', 'Is guidance or an example offered at the point where the page asks for anything that is not self-explanatory (formats, codes, consequential choices)? Answer yes if nothing needs it.'] }),
];

/** Defined but not assessed by this version; each counts against coverage until it is. */
export const PLANNED: Planned[] = [
  { id: 'h3.back', heuristic: 'H3', title: 'Back keeps the visitor\'s state', via: 'probe' },
  { id: 'h3.undo', heuristic: 'H3', title: 'Destructive actions ask first or can be undone', via: 'probe' },
];

/** No rule has yet been compared with expert evaluators; reports say so until a validation study sets this. */
export const VALIDATED = false;
export const CATALOG_VERSION = '0.1.0';
