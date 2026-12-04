// The script injected into a page: exposes measure() for the CLI, the Layerbench extension and any other host.
import { measure } from './measure';

(window as unknown as { __layerbenchUx: { measure: typeof measure } }).__layerbenchUx = { measure };
