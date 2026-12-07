import assert from 'node:assert/strict';
import test from 'node:test';
import { orderReport, reportWindow } from './commerce-analytics-report.ts';
import { isReportView, maxSavedReports, readSavedReports, reportCsv, reportStorageKey, reportViews } from './commerce-analytics-views.ts';

test('keys are per staff identity and admin scope, including without a stored ID', () => {
  assert.notEqual(reportStorageKey(1, '/admin'), reportStorageKey(2, '/admin'));
  assert.notEqual(reportStorageKey(1, '/admin'), reportStorageKey(1, '/other'));
  assert.equal(reportStorageKey('person@example.test', '/admin'), undefined);
  assert.equal(reportStorageKey(undefined, '/admin'), undefined);
  assert.equal(isReportView('__proto__'), false);
});

test('loads only bounded, deduplicated periods and views; no IDs or report rows persist', () => {
  const entries = Object.keys(reportViews).flatMap(view => ['today', '7d', '30d'].map(period => ({ period, view })));
  const result = readSavedReports(JSON.stringify([
    { period: 'today', view: 'recent', data: 'private', owner: 23 },
    { period: 'today', view: 'recent' }, { period: 'now', view: 'recent' }, { period: 'today', view: 'sql' }, ...entries,
  ]));
  assert.equal(result.length, maxSavedReports);
  assert.deepEqual(result[0], { period: 'today', view: 'recent' });
  assert.equal(result.filter(x => x.period === 'today' && x.view === 'recent').length, 1);
  assert.deepEqual(readSavedReports('not json'), []);
  assert.deepEqual(readSavedReports('x'.repeat(4097)), []);
});

test('exports only the selected report data, drops malformed string values, and records UTC dates', () => {
  const result = orderReport(reportWindow('today', Date.parse('2026-12-07T11:00:00.000Z')), [{
    id: 'order_12', display_id: 12, status: 'completed', payment_status: 'captured',
    created_at: '2026-12-07T01:00:00.000Z', currency_code: 'usd', total: 18.5,
    email: '=SECRET', shipping_address: 'EXCLUDED',
  }]);
  assert.equal(result.state, 'ready');
  if (result.state !== 'ready') return;
  const daily = reportCsv(result, 'overview');
  assert.match(daily, /^period,from_utc,before_utc,date_utc,orders_placed,fully_captured_orders\r\n/);
  assert.match(daily, /2026-12-07,1,1\r\n$/);
  assert.doesNotMatch(daily, /order_reference|EXCLUDED|SECRET/);
  assert.match(reportCsv(result, 'captured'), /,USD,1,18.5,\r\n$/);
  assert.match(reportCsv(result, 'recent'), /,#12,2026-12-07T01:00:00.000Z,captured\r\n$/);
  const hostile = { ...result, recent: [{ reference: '=SUM(1,2)', date: '2026-12-07\r\n', payment: '+unsafe' }] };
  assert.doesNotMatch(reportCsv(hostile, 'recent'), /SUM|unsafe|\r\n,/);
});
