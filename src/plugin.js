/**
 * jQuery QueryBuilder Relative Dates Plugin
 *
 * Adds relative date operators to jQuery QueryBuilder 3.x:
 *   - within_next:         date is between today and today + N units
 *   - within_last:         date is between today - N units and today
 *   - more_than_ago:       date < today - N units
 *   - more_than_from_now:  date > today + N units
 *
 * Values are serialized as { amount: <number>, unit: <string> } so that
 * saved rules remain meaningful over time (no hardcoded dates).
 *
 * @module jquery-querybuilder-relative-dates
 * @requires jQuery-QueryBuilder >= 3.0.0
 * @license MIT
 */
(function (root, factory) {
	// UMD pattern: support CommonJS, AMD, and browser globals
	if (typeof define === 'function' && define.amd) {
		define(['jquery', 'jQuery-QueryBuilder'], factory);
	} else if (typeof module === 'object' && module.exports) {
		module.exports = factory(require('jquery'), require('jQuery-QueryBuilder'));
	} else {
		factory(root.jQuery, root.QueryBuilder);
	}
}(typeof self !== 'undefined' ? self : this, function ($, QueryBuilder) {
	'use strict';

	/**
	 * List of relative date operator type names used by this plugin.
	 * @type {string[]}
	 */
	var RELATIVE_OPERATORS = [
		'within_next',
		'within_last',
		'more_than_ago',
		'more_than_from_now'
	];

	// -------------------------------------------------------------------------
	// 1. Register custom operators
	// -------------------------------------------------------------------------

	/**
	 * Each operator uses nb_inputs: 1 (a single compound input rendered by the
	 * plugin), applies only to datetime-type filters, and belongs to the
	 * 'relative' optgroup. The optgroup difference from standard operators
	 * (which have optgroup: null) causes jQuery QueryBuilder to automatically
	 * re-create the rule input when switching between standard and relative
	 * operators — no manual event handling needed.
	 */
	$.each(RELATIVE_OPERATORS, function (i, type) {
		QueryBuilder.OPERATORS[type] = {
			type: type,
			nb_inputs: 1,
			multiple: false,
			apply_to: ['datetime'],
			optgroup: 'relative'
		};
	});

	// -------------------------------------------------------------------------
	// 2. Add English labels for the operators
	// -------------------------------------------------------------------------

	$.extend(QueryBuilder.regional['en'].operators, {
		'within_next':         'within next',
		'within_last':         'within last',
		'more_than_ago':       'more than ... ago',
		'more_than_from_now':  'more than ... from now'
	});

	// -------------------------------------------------------------------------
	// 3. Register the 'relative' optgroup label so the operator dropdown
	//    renders a group header
	// -------------------------------------------------------------------------

	var defaults = QueryBuilder.defaults();
	defaults.optgroups = defaults.optgroups || {};
	defaults.optgroups['relative'] = 'Relative';
	QueryBuilder.defaults({ optgroups: defaults.optgroups });

	// -------------------------------------------------------------------------
	// 4. Append the new operators to the global defaults so they are available
	//    to every filter whose apply_to includes 'datetime'
	// -------------------------------------------------------------------------

	var currentDefaults = QueryBuilder.defaults();
	if (currentDefaults.operators && Array.isArray(currentDefaults.operators)) {
		$.each(RELATIVE_OPERATORS, function (i, type) {
			currentDefaults.operators.push(type);
		});
		QueryBuilder.defaults({ operators: currentDefaults.operators });
	}

	// -------------------------------------------------------------------------
	// 5. Helper: determine if an operator type is a relative date operator
	// -------------------------------------------------------------------------

	/**
	 * Check if the given operator type string belongs to this plugin.
	 *
	 * @param {string} operatorType - The operator type to check.
	 * @returns {boolean} True if it is one of the relative date operators.
	 */
	function isRelativeOperator(operatorType) {
		return RELATIVE_OPERATORS.indexOf(operatorType) !== -1;
	}

	// -------------------------------------------------------------------------
	// 6. Plugin definition
	// -------------------------------------------------------------------------

	/**
	 * Relative Dates plugin for jQuery QueryBuilder.
	 *
	 * When a rule uses one of the relative date operators, the plugin replaces
	 * the standard input with a number field + unit dropdown. Values are
	 * serialized as { amount, unit } for clean JSON persistence.
	 *
	 * @param {Object} options - Plugin options (merged with defaults).
	 * @param {string[]} options.units - Available time units.
	 * @param {string} options.default_unit - Unit selected by default.
	 * @param {number} options.default_amount - Amount pre-filled by default.
	 */
	QueryBuilder.define('relative-dates', function (options) {
		var self = this;

		// -----------------------------------------------------------------
		// Hook: getRuleInput.filter
		// Intercept input HTML generation. For relative operators, replace
		// the default input with a number + unit selector.
		// -----------------------------------------------------------------
		this.on('getRuleInput.filter', function (e, rule, name) {
			if (!rule.operator || !isRelativeOperator(rule.operator.type)) {
				return; // Let the default input render unchanged
			}

			var unitOptions = '';
			$.each(options.units, function (i, unit) {
				var selected = (unit === options.default_unit) ? ' selected' : '';
				unitOptions += '<option value="' + unit + '"' + selected + '>' + unit + '</option>';
			});

			e.value =
				'<div class="relative-date-input" style="display:inline-flex;align-items:center;gap:6px">' +
					'<input type="number" min="1" ' +
						'name="' + name + '" ' +
						'value="' + options.default_amount + '" ' +
						'class="form-control" ' +
						'style="width:90px">' +
					'<select ' +
						'name="' + name + '_unit" ' +
						'class="form-select" ' +
						'style="width:auto">' +
						unitOptions +
					'</select>' +
				'</div>';
		});

		// -----------------------------------------------------------------
		// Hook: getRuleValue.filter
		// For relative operators, read the compound value from the number
		// input and unit select instead of the default single-input logic.
		// -----------------------------------------------------------------
		this.on('getRuleValue.filter', function (e, rule) {
			if (!rule.operator || !isRelativeOperator(rule.operator.type)) {
				return; // Use default value extraction
			}

			var $container = rule.$el.find('.relative-date-input');
			if ($container.length === 0) {
				return;
			}

			var amount = parseInt($container.find('input[type="number"]').val(), 10);
			var unit = $container.find('select').val();

			e.value = {
				amount: isNaN(amount) ? options.default_amount : amount,
				unit: unit || options.default_unit
			};
		});

		// -----------------------------------------------------------------
		// Hook: afterCreateRuleInput
		// After the input DOM is created, wire up change events on the
		// number input and unit select so that rulesChanged fires when
		// either is modified.
		// -----------------------------------------------------------------
		this.on('afterCreateRuleInput', function (e, rule) {
			if (!rule.operator || !isRelativeOperator(rule.operator.type)) {
				return;
			}

			var $container = rule.$el.find('.relative-date-input');
			if ($container.length === 0) {
				return;
			}

			// Wire up change events so QueryBuilder detects value changes
			$container.find('input, select').on('change', function () {
				rule._updating_value = true;
				rule.value = self.getRuleInputValue(rule);
				rule._updating_value = false;
			});
		});

		// -----------------------------------------------------------------
		// Hook: afterUpdateRuleValue
		// When the rule's value is set programmatically (e.g. via setRules
		// to restore a saved ruleset), update the DOM inputs to reflect
		// the value. The default valueSetter on date filters will fail to
		// find our inputs — this hook provides the correct mapping.
		// -----------------------------------------------------------------
		this.on('afterUpdateRuleValue', function (e, rule) {
			if (!rule.operator || !isRelativeOperator(rule.operator.type)) {
				return;
			}

			var $container = rule.$el.find('.relative-date-input');
			if ($container.length === 0) {
				return;
			}

			var value = rule.value;
			if (value && typeof value === 'object' && value.amount !== undefined) {
				$container.find('input[type="number"]').val(value.amount);
				$container.find('select').val(value.unit);
			}
		});

		// -----------------------------------------------------------------
		// Hook: validateValue.filter
		// Provide basic validation for relative date values — amount must
		// be a positive integer and unit must be in the allowed list.
		// -----------------------------------------------------------------
		this.on('validateValue.filter', function (e, value, rule) {
			if (!rule.operator || !isRelativeOperator(rule.operator.type)) {
				return;
			}

			// For relative operators, the default validation (which expects
			// a string/number) will produce false positives. Override it
			// entirely with our own validation logic.
			var errors = [];

			if (!value || typeof value !== 'object') {
				errors.push('Relative date value is required');
			} else {
				if (!value.amount || isNaN(value.amount) || parseInt(value.amount, 10) < 1) {
					errors.push('Amount must be a positive number');
				}

				if (!value.unit || options.units.indexOf(value.unit) === -1) {
					errors.push('Unit must be one of: ' + options.units.join(', '));
				}
			}

			// Replace the default validation result
			e.value = errors.length > 0 ? errors : true;
		});

	}, {
		// Default plugin options
		units: ['days', 'weeks', 'months', 'years'],
		default_unit: 'days',
		default_amount: 30
	});

	/**
	 * Expose the list of relative operator types for external use.
	 * Consumers can check: QueryBuilder.RelativeDateOperators.indexOf(op) !== -1
	 *
	 * @type {string[]}
	 */
	QueryBuilder.RelativeDateOperators = RELATIVE_OPERATORS;

}));
