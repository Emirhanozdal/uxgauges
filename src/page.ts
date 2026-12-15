// The script injected into a page: exposes measure() for the CLI, the Layerbench extension and any other host, and
// highlight() to show the elements behind a rule's evidence on the page.
import { boxes, highlight, measure } from './measure';

(window as unknown as { __uxgauges: { measure: typeof measure; highlight: typeof highlight; boxes: typeof boxes } }).__uxgauges = { measure, highlight, boxes };
