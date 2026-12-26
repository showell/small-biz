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

- Every line starts with a keyword: `CATEGORY`, `ITEM`, `SIZE` or `ADD`.
- Blank lines are allowed anywhere. There is no other punctuation.
- Keywords are all caps. `LARGE` would be a keyword, but "Large" can still be part of a name, so `ITEM Large Latte` is fine.
- A word that is a keyword can't be part of a name.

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

## Items, sizes and add-ons

- An item has either its own `COSTS`, or at least two `SIZE` lines.
- A size's name (`12oz`) is what the cashier taps and the receipt prints, as in "12oz House Tea".
- `ADD Creamer COSTS .50` is taken once or not at all.
- `EACH` makes an add-on counted: an order records how many flavor shots, not which flavors.

## Prices

- A price is digits, then optionally a dot and exactly two digits:
  - `6`, `6.00`, `.50` and `0.50` are prices;
  - `6.5`, `6.` and `6.500` are refused.
- A price has at most three digits before the dot, so nothing tops 999.99.
- Inside the program a price is a whole number of pennies. It also keeps the text it was written with, because that text is what the receipt prints: `.50` prints as `.50`.
- Totals are computed in pennies and printed with two decimals.

## Refusals

The parser stops at the first problem and names its line:

```
line 7: price 6.5 needs zero or two decimal places
line 12: ITEM Latte needs a COSTS or at least two SIZE lines
line 15: ITEM is indented 4 spaces, but under CATEGORY it takes 2
```
