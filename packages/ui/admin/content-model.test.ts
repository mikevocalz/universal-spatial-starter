import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diffLines, jsonError, validDateRange, validTimezone } from './content-model.ts';
import { reorderEmailItems } from './reorder-model.ts';
import { applyTransfer } from './transfer-model.ts';

test('civil dates, order and bounds', () => {
  assert.equal(validDateRange({start:'2026-02-29',end:'2026-03-01'}), false);
  assert.equal(validDateRange({start:'2028-02-29',end:'2028-03-01'}), true);
  assert.equal(validDateRange({start:'2028-03-02',end:'2028-03-01'}), false);
  assert.equal(validDateRange({start:'2028-02-29',end:'2028-03-01'}, '2028-03-01'), false);
});
test('time zone and JSON validation', () => {
  assert.equal(validTimezone('America/New_York'), true);
  assert.equal(validTimezone('No/Such_Zone'), false);
  assert.equal(validTimezone(''), false);
  assert.equal(jsonError('{"hello":1}'), null);
  assert.notEqual(jsonError('{'), null);
});
test('line diff preserves order and bounds work', () => {
  assert.deepEqual(diffLines('a\nb','a\nc'), [{kind:'same',text:'a'},{kind:'remove',text:'b'},{kind:'add',text:'c'}]);
  assert.throws(() => diffLines('a\n'.repeat(600),'b\n'.repeat(600)), RangeError);
});
test('stable reorder does not mutate source or accept unknown IDs', () => {
  const original = [{id:'a'},{id:'b'},{id:'c'}];
  assert.deepEqual(reorderEmailItems(original,'a',2).map(x=>x.id),['b','c','a']);
  assert.deepEqual(original.map(x=>x.id),['a','b','c']);
  assert.equal(reorderEmailItems(original,'missing',0),original);
});
test('transfer requires completion event, ignores late progress and removed IDs', () => {
  let rows = applyTransfer([], {type:'queued',id:'1',name:'file',mimeType:'text/plain',bytesTotal:5});
  rows = applyTransfer(rows,{type:'progress',id:'1',bytesSent:5,bytesTotal:5});
  assert.equal(rows[0]?.status,'uploading');
  rows = applyTransfer(rows,{type:'done',id:'1'});
  rows = applyTransfer(rows,{type:'progress',id:'1',bytesSent:1,bytesTotal:5});
  assert.equal(rows[0]?.status,'done');
  rows = applyTransfer(rows,{type:'removed',id:'1'});
  assert.deepEqual(applyTransfer(rows,{type:'done',id:'1'}),[]);
});
