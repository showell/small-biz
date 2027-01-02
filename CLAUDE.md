# small-biz

A point-of-sale for a small kava shop, a work in progress. README.md has the layout and the scripts; docs/MENU.md is the menu language, the one spec, since the owner writes the menu file.

Let the code speak for itself and keep docs light (Steve, 12-26).

## Working here

- After every edit: `shale scripts/check.shale`.
- Deploying needs no ask: `shale scripts/deploy.shale`.
- See a change before reporting it: `shale scripts/screenshot.shale name=X clicks=x,y/x,y` drives headless Chrome at 1280x800 (`x,y,hold` presses without letting go). Read the PNG under `live/shots/`, then delete the shots.
- Plain JavaScript, no build step, one canvas. Prices are pennies, printed as the menu writes them.
- The staff and customer names and PINs in the menu are public, which is fine (Steve, 01-02); salaries, if they come, will be fake.

## UI rules Steve set

- The running order is always in view, so popups sit over the menu side.
- A press shows on its button at once; the action fires on release.
- Dangerous buttons are pink and confirm in a popup with well-spaced buttons (CLEAR, REMOVE).
- Tapping an order line selects it; tapping the selected line opens its popup.
- A popup is about one drink. NO OPTIONS is its first choice, and a pick list always offers Other.
- A BOGO drink rings up with its free partner, served LATER; the partner's choices wait until the customer comes back for it.
- Only the current customer's order shows, since customers are handled pretty serially; CUSTOMERS, one tap away, lists the open orders and starts a new one (Steve, 01-02).
- Names are alphabetized wherever they're listed (Steve, 01-02: "Always alphabetize names when in doubt").
- The clocked-in staff member shows clearly, in a small font.
