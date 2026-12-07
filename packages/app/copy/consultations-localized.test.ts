import assert from 'node:assert/strict';
import test from 'node:test';
import { bookingCopyFor, formatSpanishBookingTime, spanishBookingError } from './consultations-localized.ts';
import { consultationsCopy } from './consultations.ts';

test('the complete booking dictionary keeps the existing English defaults', () => {
  const spanish = bookingCopyFor('es');
  assert.equal(bookingCopyFor('en'), consultationsCopy);
  assert.deepEqual(Object.keys(spanish).sort(), Object.keys(consultationsCopy).sort());
  assert.deepEqual(spanish.durations, [30, 45, 60]);
  assert.equal(consultationsCopy.bookHeading, 'Choose a time');
  assert.equal(spanish.bookHeading, 'Elige un horario');
  assert.equal(spanish.book, 'Reservar');
  assert.equal(spanish.withPerson('Ana'), 'Con Ana');
  assert.match(spanish.booked, /reservada/);
  assert.match(spanishBookingError(409), /Elige otro/);
});

test('appointment time uses the Spanish locale and handles bad data', () => {
  const date = new Date(2026, 11, 7, 14, 30);
  assert.match(formatSpanishBookingTime(date.toISOString(), date), /^hoy a las /);
  assert.match(formatSpanishBookingTime(date.toISOString(), new Date(2026, 11, 6)), /7.*dic/);
  assert.equal(formatSpanishBookingTime('bad'), '');
});
