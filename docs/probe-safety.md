# Interaction probes: what they do and what they never do

The probes (src/probes.ts) press keys, click controls and submit forms on the page being measured. They run only from
the CLI and the MCP server, in throwaway browser contexts, never in a person's own browser session.

## What they do

| Probe | Actions | Rules |
|---|---|---|
| Keyboard | Presses Tab up to 40 times from the top of the page | `h7.tab-order`, `h1.focus-visible` |
| Response | Clicks up to 5 toggles, tabs, disclosure buttons or menu buttons (one fresh copy of the page each) and times the first change around the control | `h1.response-time` |
| Busy | Clicks up to 6 "load more" buttons, tabs and toggles (one fresh copy each); a request the click starts is held unanswered for 4 s, never sent, then fails; looks for a sign of progress in the first second | `h1.busy-state` |
| Escape | Clicks up to 4 controls that open menus, dialogs or popups, moves focus inside what opened, then presses Escape | `h3.escape`, `h3.focus-return` |
| Forms | In up to 3 forms, leaves required text fields empty, types `not-an-email`, `abc` or `not a url` into email, phone and web address fields and `Test` into other optional text fields, and submits | `h9.error-shown`, `h9.error-placed`, `h9.error-kept` |

## The guarantee: a probed page cannot reach the network

The safety does not depend on recognising dangerous buttons. Each probe opens its own copy of the page, and:

1. **While that copy loads, only GET, HEAD and OPTIONS requests go through.** A page that posts analytics or creates a
   session on load has those requests blocked.
2. **Once it has loaded, every request is aborted, whatever its method, and the page is put offline.** (The busy probe holds a request for up to 4 s before aborting it; held requests are stopped inside the browser and never leave it.) Whatever a probe
   then clicks, types or submits can change only the page inside this throwaway browser.
3. **The ways around a request guard are closed before the page's own scripts run:** service workers cannot register
   (and are bypassed), `window.open` does nothing, forms, buttons and links cannot target a new tab, WebSockets never
   connect and their sends are dropped, data-channel sends are dropped, `sendBeacon` sends nothing. A new tab that
   appears anyway is closed at once.
4. **The site is asked once.** The first copy's responses are kept in memory for the run, and later copies are served
   from them; nothing is written to disk.
5. **Nothing is left behind.** Each copy lives in its own browser context, closed with its cookies and storage, also
   when loading fails. Alerts and prompts are dismissed.

`scripts/test.mjs` checks this against a page built to get out every way it can: a POST on load, a service worker that
posts on its own, `fetch` with POST and with `keepalive`, a GET with side effects, `sendBeacon`, a popup, a WebSocket,
a form that posts into a new tab, an ordinary posting form and a navigation. Run without the guard, 13 of those reach
the test server; run through the probes, none does.

## A second layer: controls that are not touched

The response and Escape probes do not click controls whose name, address, form action, id or class suggests deleting,
paying, ordering, subscribing, signing up, sending, confirming, booking, signing out and similar (English and Turkish,
Turkish casing folded so that "SİL" is recognised). The form probe skips forms whose submit control deletes, pays,
orders, transfers, donates, resets, publishes or closes an account; contact and sign-up forms are probed, because the
network is already cut off. Before each click the probe checks that the control is what a click at its centre lands
on, so a covering layer is not clicked instead.

## Not probed: Back

Whether Back restores the page as the visitor left it was tried through the back/forward cache: leave the probed copy for
about:blank, go back, and check that the same document returns with what was typed. In headless Chrome nearly every page
came back intact (local pages with unload handlers, `Cache-Control: no-store` and held locks, and five of six public
sites; the sixth failed only because the guard had cut a request short). A check that passes almost everything does not
tell pages apart, so `h3.back` stays not assessed.

## Limits

- The measurement itself (as opposed to the probes) loads the page twice, at desktop and phone width, as an ordinary
  visit: the page's own load-time requests, analytics included, go out as they would for any visitor.
- Pages that need POST requests to render (some GraphQL apps) may render incompletely in the probe copies, because
  writes are blocked from the first request. Their probe results then describe that incomplete page.
- A form that relies on the server to validate cannot be judged: its request is blocked, so no reply comes. It is
  reported as not assessable rather than as failing.
- A click that would open another page is reported as such and not timed.
- Forms built without a form element are not probed in this version.
