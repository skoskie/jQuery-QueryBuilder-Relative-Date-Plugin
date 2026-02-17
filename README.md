# jQuery QueryBuilder Relative Dates Plugin

A plugin for [jQuery QueryBuilder 3.x](https://querybuilder.js.org/) that adds relative date operators to date-type filters.

Instead of picking a static date like "2026-03-15", users can build queries like **"release date within next 30 days"** that evaluate relative to the current date every time they run. This is essential for saved/reusable filter sets that should not become stale over time.

## Operators

| Operator | Label | Meaning |
|---|---|---|
| `within_next` | within next | Date is between today and today + N units |
| `within_last` | within last | Date is between today - N units and today |
| `more_than_ago` | more than ... ago | Date is before today - N units |
| `more_than_from_now` | more than ... from now | Date is after today + N units |

Available units: **days**, **weeks**, **months**, **years** (configurable).

## Installation

### npm

```bash
npm install jquery-querybuilder-relative-dates
```

### Manual

Download `dist/query-builder-relative-dates.js` and include it after jQuery QueryBuilder:

```html
<script src="path/to/query-builder.standalone.min.js"></script>
<script src="path/to/query-builder-relative-dates.js"></script>
```

## Usage

Add `'relative-dates'` to the `plugins` array when initializing QueryBuilder:

```js
$('#builder').queryBuilder({
    plugins: ['relative-dates'],
    filters: [
        {
            id: 'release_date',
            label: 'Release Date',
            type: 'date'
        },
        // ... other filters
    ]
});
```

The relative operators automatically appear in the operator dropdown for any `date`, `time`, or `datetime` type filter.

### ES Module Import

If using a bundler (Webpack, Vite, Rollup), import the plugin after jQuery QueryBuilder:

```js
import 'jQuery-QueryBuilder';
import 'jquery-querybuilder-relative-dates';
```

## Value Format

Rules using relative operators store values as objects:

```json
{
    "id": "release_date",
    "field": "release_date",
    "type": "date",
    "operator": "within_next",
    "value": {
        "amount": 30,
        "unit": "days"
    }
}
```

This format serializes cleanly to JSON for saving and loading rule sets.

## Plugin Options

Pass options as the plugin configuration value:

```js
$('#builder').queryBuilder({
    plugins: {
        'relative-dates': {
            units: ['days', 'weeks', 'months'],   // Available unit choices
            default_unit: 'days',                   // Pre-selected unit
            default_amount: 30                      // Pre-filled amount
        }
    }
});
```

| Option | Type | Default | Description |
|---|---|---|---|
| `units` | `string[]` | `['days', 'weeks', 'months', 'years']` | Available time units in the dropdown |
| `default_unit` | `string` | `'days'` | Unit selected by default for new rules |
| `default_amount` | `number` | `30` | Amount pre-filled for new rules |

## Server-Side Interpretation

The plugin only handles the UI. Your server-side code must interpret the relative operators and convert them to actual date ranges at query time. Here are examples for common backends:

### PHP / Laravel (MySQL)

```php
$operator = $rule['operator'];
$amount   = (int) $rule['value']['amount'];
$unit     = strtoupper(rtrim($rule['value']['unit'], 's')); // 'days' -> 'DAY'

// Whitelist the unit to prevent SQL injection
$allowed = ['DAY', 'WEEK', 'MONTH', 'YEAR'];
if (!in_array($unit, $allowed)) {
    throw new \InvalidArgumentException("Invalid interval unit: {$unit}");
}

switch ($operator) {
    case 'within_next':
        $query->whereRaw(
            "{$column} BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL ? {$unit})",
            [$amount]
        );
        break;

    case 'within_last':
        $query->whereRaw(
            "{$column} BETWEEN DATE_SUB(CURDATE(), INTERVAL ? {$unit}) AND CURDATE()",
            [$amount]
        );
        break;

    case 'more_than_ago':
        $query->whereRaw(
            "{$column} < DATE_SUB(CURDATE(), INTERVAL ? {$unit})",
            [$amount]
        );
        break;

    case 'more_than_from_now':
        $query->whereRaw(
            "{$column} > DATE_ADD(CURDATE(), INTERVAL ? {$unit})",
            [$amount]
        );
        break;
}
```

### JavaScript / Node.js (PostgreSQL)

```js
const unitMap = { days: 'day', weeks: 'week', months: 'month', years: 'year' };
const pgUnit  = unitMap[rule.value.unit];
const amount  = parseInt(rule.value.amount, 10);

switch (rule.operator) {
    case 'within_next':
        query.whereRaw(`${column} BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '${amount} ${pgUnit}'`);
        break;
    case 'within_last':
        query.whereRaw(`${column} BETWEEN CURRENT_DATE - INTERVAL '${amount} ${pgUnit}' AND CURRENT_DATE`);
        break;
    // ... etc.
}
```

## Demo

Open `demo/index.html` in a browser to see the plugin in action. The demo includes:

- Date filters with both standard and relative operators
- A "Set Sample Rules" button that loads a saved ruleset with relative dates
- JSON output to inspect the serialized rule format

## Compatibility

- jQuery QueryBuilder **3.x** (tested with 3.0.0)
- jQuery **3.5+**
- All modern browsers (Chrome, Firefox, Safari, Edge)

## License

MIT
