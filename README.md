# small-biz

**Work in progress, not ready for production.**

A point-of-sale for a small kava shop, starting with recording orders. It's a
touch-screen app drawn on one canvas, in plain JavaScript with no build step,
served by a small Go server that embeds `web/`.

The code here was written by AI coding agents (Claude), with human supervision.

- `web/kava-shop.menu`: the menu, in the language described in [docs/MENU.md](docs/MENU.md).
- `web/menu.js`: that language's parser. `web/order.js`: an order's lines and prices.
  `web/specials.js`: when a special is on, and which special covers a drink.
- `web/app.js`: the canvas UI, with `canvas.js` (drawing and touch), `state.js` (the
  session and its actions), `popups.js`, `admin.js`, `people.js` (sorting and matching
  names), and `keypads.js` (the on-canvas number pad and keyboard, whose typing rules
  are `entry.js`). A staff member clocks in with the PIN the menu gives them; CLOCK OUT
  hands the till to the next. Each order is one customer's, picked from the menu's
  regulars and staff or typed in; CUSTOMERS lists the open orders and starts a new one. Categories and items are on the left. The running order
  is always on the right, so a cashier sees every line before recording the order. Popups
  about the order sit over the menu side, so the order stays in view; choosing a customer,
  OWED and clocking in take the whole screen. Adding an item with add-ons, or
  tapping a line in the order, opens its add-on popup, so a forgotten add-on goes onto
  any earlier line. CLEAR and REMOVE ask in a popup too; dangerous buttons are pink.
  MISC, always visible, rings up an item that isn't on the menu: a price on the number pad,
  and optionally a name on the keyboard. A press
  darkens its button at once and acts on release over it. ADMIN opens the specials
  screen, where any cashier can turn a special on outside its window. Each line has a
  served icon, a check for DONE or a clock for LATER (a BOGO's free drink starts LATER;
  ringing up a BOGO drink adds its free partner to the order, and the first drink's
  popup reminds the cashier; the free drink's popup opens when tapped later),
  tapped to switch; OWED lists the LATER drinks of recorded orders, each with SERVE IT.
- `main.go`: the server.

Orders, open and recorded, live in memory only until persistence is added.

The scripts are [Shale](https://github.com/showell/shale), run from the repo root:

- `shale scripts/check.shale` after every edit: the menu and order tests under node,
  a syntax check of the page script, and gofmt and vet.
- `shale scripts/deploy.shale` runs the checks, builds the server into `live/` (not in
  git), and swaps it in on port 9302 (`port=` for another).
- `shale scripts/screenshot.shale` shows the live page in headless Chromium, after
  optional clicks, as a PNG under `live/shots/`, at the size of the screen that last
  loaded the page (the page reports it; the server keeps it in `live/viewport`).
