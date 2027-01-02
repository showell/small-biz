# The menu language

The shop's menu is a text file, parsed every time the page loads. Here is one category:

```
CATEGORY HOUSE KRATOM TEA
  ADD Creamer COSTS .50
  ADD Flavor Shot COSTS .50 EACH
  ITEM House Tea
    SIZE 12oz COSTS 6.00
    SIZE 20oz COSTS 8.00
```

## Lines

- Every line starts with a keyword: `CATEGORY`, `ITEM`, `SIZE`, `ADD`, `CHOOSE`; for a special, `SPECIAL`, `BOGO` or `WHEN`; for people, `OWNER`, `STAFF` or `REGULAR`. `FAKE` may come before `CATEGORY` or `ITEM`, and a line holding only `/` breaks a list into rows.
- Blank lines are allowed anywhere. There is no other punctuation.
- Keywords are all caps, and only the leading word of a line is read as one, so `ITEM Large Latte` and `CATEGORY COFFEE TO GO` are fine.
- `COSTS`, `EACH` and `PIN`, which come mid-line, can't be part of a name.

## Structure

- A `CATEGORY` holds items.
- An `ADD` placed before a category's first `ITEM` belongs to every item in that category.
- An `ADD` indented under an `ITEM` belongs to that item only.
- The keywords alone decide the structure. The parser still refuses a line indented wrong for its place, so the menu always looks the way it is read:
  - `CATEGORY` takes 0 spaces;
  - `ITEM` and a category's `ADD` take 2;
  - `SIZE` and an item's `ADD` take 4.
- Names are unique within their place:
  - categories within the menu;
  - items within their category;
  - sizes within their item;
  - add-ons within an item, counting the category's.

## Rows: `/`

A line holding only `/` breaks a list wherever the owner wants (Steve, 12-26: "a \"/\" should be used whenever the owner wants to break apart lists"):

- at 0 spaces, between two categories, it starts a new row of category tabs;
- between two `CHOOSE` lines, it starts a new row of option buttons.

A `/` inside a name, as in `1/2 Gallon`, is just part of the name.

## Items, sizes and add-ons

- An item has either its own `COSTS`, or at least two `SIZE` lines.
- A size's name (`12oz`) is what the cashier taps and the receipt prints, as in "12oz House Tea".
- A note in parentheses at the end of a size, as in `SIZE Gallon (128 oz) COSTS 35.00`, shows on the size's button but not in the line's name.
- `ADD Creamer COSTS .50` is taken once or not at all.
- `EACH` makes an add-on counted: an order records how many flavor shots, not which flavors.

## Prices

- A price is digits, then optionally a dot and exactly two digits:
  - `6`, `6.00`, `.50` and `0.50` are prices;
  - `6.5`, `6.` and `6.500` are refused.
- A price has at most three digits before the dot, so nothing tops 999.99.
- Inside the program a price is a whole number of pennies. It also keeps the text it was written with, because that text is what the receipt prints: `.50` prints as `.50`.
- Totals are computed in pennies and printed with two decimals.

## Choices: `CHOOSE`

```
  ITEM House Tea
    SIZE 12oz COSTS 6.00
    SIZE 20oz COSTS 8.00
    CHOOSE Red OR Green OR White
```

- A `CHOOSE` is a free pick-one list. Options are separated by `OR`, so an option can be several words.
- More `CHOOSE` lines under the same item add options to the same list.
- At 4 spaces it belongs to one `ITEM`; at 2, before the category's first `ITEM`, to every item in the category. An item can't have both.
- The popup always adds an **Other** option (Steve, 12-26: for a drink "served but forgot to record" or "Red/Green mixes that don't matter for charging"), so the menu never lists it.
- The cashier must pick one before closing the popup. The pick goes in the line's name: "12oz House Tea, Green".

## Training items: `FAKE`

`FAKE CATEGORY` or `FAKE ITEM` marks items that aren't really sold, so the owner can punch in a menu before its prices are real. A fake item carries a FAKE badge on its tile and its order lines; otherwise it works like any other.

## Specials

```
SPECIAL Tuesday Morning Tea
  BOGO 12oz House Tea
  BOGO 20oz House Tea
  WHEN TUESDAY 7am TO 10am
```

- A `SPECIAL` takes 0 spaces, and its lines take 2. It needs at least one `BOGO` and one `WHEN`.
- `BOGO` names a drink as the order prints it: the size, then the item (`12oz House Tea`), or the item alone when it has no sizes (`Kava Shell`). The name must match exactly one item on the menu.
- While a special is on, ringing up a drink it names adds two lines: the paid drink, served now, and the same drink free, served LATER. The free drink's add-ons are still charged. Each `BOGO` line is a deal of its own, so a 12oz brings a free 12oz.
- The popup at ringing up is only about the paid drink, with a reminder to tell the customer. The free drink is chosen for later, when the customer asks for it: tapping its line opens its own popup, with its add-ons and NOW or LATER.
- Removing the paid drink removes its free one too. A free drink stays free if the special ends before it is served.
- `WHEN` takes one or more days (`MONDAY` to `SUNDAY`), then a time `TO` a time. Times are like `7am`, `12pm` or `5:30pm`. The start is included and the end isn't, so `7am TO 10am` ends at 9:59. A special can have several `WHEN` lines.
- The device's clock decides whether a special is on. On the admin screen any cashier can turn a special on by hand, outside its window, until they put it back to its schedule.

## Staff and customers: `OWNER`, `STAFF` and `REGULAR`

```
OWNER Amber PIN 1234
STAFF Maddy PIN 1234
REGULAR Jackson
```

- These lines take 0 spaces. They may go between categories and specials; the shop's file keeps them at the end.
- `OWNER` and `STAFF` name someone who clocks in at the till, with a PIN of exactly four digits. Owners clock in like staff; nothing is owner-only yet.
- `REGULAR` names a regular customer. Staff and owners are customers too, so they're never listed as `REGULAR`.
- A name appears once among all three, whatever its capitals.
- Staff come only from this file: the till can't add one. A customer can be typed in at the till.
- Every list of names on screen is alphabetized (Steve, 01-02: "Always alphabetize names when in doubt"), so the file's order doesn't matter; the shop's file is alphabetized anyway.

## Refusals

The parser stops at the first problem and names its line:

```
line 7: price 6.5 needs zero or two decimal places
line 12: ITEM Latte needs a COSTS or at least two SIZE lines
line 15: ITEM is indented 4 spaces, but under CATEGORY it takes 2
```
