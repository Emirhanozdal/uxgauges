# Interaction probes: what they do and what they never do

The probes (src/probes.ts) press keys, click controls and submit forms on the page being measured. They run only from
the CLI and the MCP server, in a throwaway browser context, never in a person's own browser session.

## What they do

| Probe | Actions | Rules |
|---|---|---|
| Keyboard | Presses Tab up to 40 times from the top of the page | `h7.tab-order`, `h1.focus-visible` |
| Response | Clicks up to 5 toggles, tabs or menu buttons (one fresh page each) and times the first change to the page | `h1.response-time` |
| Escape | Clicks up to 4 controls that open menus, dialogs or popups, then presses Escape | `h3.escape`, `h3.focus-return` |
| Forms | In up to 3 forms, leaves required text fields empty, types an invalid email, phone or web address, and submits | `h9.error-shown`, `h9.error-placed`, `h9.error-kept` |

## Guarantees, enforced in code

1. **Nothing is sent.** Once the page has loaded, every request whose method is not GET, HEAD or OPTIONS is aborted
   before it leaves the browser. The report says how many were blocked.
2. **The page is not left.** Navigation of the main frame to another address is aborted.
3. **No destructive or paying controls.** Controls and forms whose name matches deleting, removing, paying, buying,
   ordering, checking out, transferring, donating, unsubscribing, signing out, closing an account, resetting or
   publishing (in English and Turkish) are never clicked or submitted.
4. **No real data.** Fields get only fixed test strings (`not-an-email`, `abc`, `Test`). Passwords and file inputs
   are never filled.
5. **No leftovers.** Each probe runs in its own browser context, closed afterwards with its cookies and storage.
   Alerts and prompts are dismissed.

## Limits

- A GET form (a search box, a filter) could still reach the server if it were submitted; search-only forms are skipped
  and other GET submissions are caught by the navigation guard, but a script can still fire a GET request in the page.
- Forms that validate only on the server cannot be judged: the request is blocked, so the reply never comes. They are
  reported as not assessable rather than as failing.
- Forms built without a form element are not probed in this version.
