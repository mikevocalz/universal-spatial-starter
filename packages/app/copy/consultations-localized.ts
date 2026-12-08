import { consultationsCopy } from './consultations.ts';
import type { CalendarMonthLocalization } from '../../ui/CalendarMonthGrid';
import type { WebLanguage } from './web-language.ts';

type Localized<T> = T extends (...args: infer A) => string
  ? (...args: A) => string
  : T extends string ? string
  : T extends readonly number[] ? T
  : { readonly [K in keyof T]: Localized<T[K]> };

export type BookingCopy = Omit<Localized<typeof consultationsCopy>, 'calendar'> & { calendar?: CalendarMonthLocalization };

const spanish = {
  title: 'Consultas',
  sectionLabel: 'SERVICIOS DE ATELIER',
  loadingTimes: 'Cargando horarios disponibles',
  intro: 'Encuentra el mueble ideal, planifica un espacio o pregunta por la entrega en una videollamada individual.',
  loading: 'Cargando consultas',
  signedOutHeading: 'Inicia sesión para reservar una consulta',
  signIn: 'Iniciar sesión',
  mineHeading: 'Tus consultas',
  calendarHeading: 'Tu calendario de citas',
  calendar: {
    month: new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric' }).format,
    day: new Intl.DateTimeFormat('es', { dateStyle: 'full' }).format,
    previousMonth: 'Mes anterior',
    nextMonth: 'Mes siguiente',
    weekdays: ['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá'],
    appointments: (count) => count === 1 ? '1 cita' : `${count} citas`,
  },
  allUpcoming: 'Ver todas las próximas consultas',
  noAppointmentsOnDay: 'No tienes consultas reservadas para este día.',
  mineEmpty: 'Todavía no tienes reservas.',
  mineEmptyBody: 'Aquí verás tus reservas, la hora y con quién te reunirás. Podrás unirte diez minutos antes.',
  withPerson: (name: string) => `Con ${name}`,
  openSlotStaff: 'Disponible, sin reserva',
  join: 'Unirse a la videollamada',
  joinOpensAt: (time: string) => `Podrás unirte ${time}.`,
  cancel: 'Cancelar',
  confirmCancel: '¿Quieres cancelar esta consulta? Se avisará a la otra persona en la conversación.',
  keep: 'Mantener la reserva',
  cancelling: 'Cancelando…',
  openThread: 'Abrir la conversación',
  changeTime: 'Cambiar horario',
  changeTimeHint: 'Elige otro horario con la misma persona. Tu reserva actual se mantiene hasta que se guarde el cambio.',
  noMoveTimes: 'No hay otros horarios disponibles con esta persona por ahora.',
  confirmMove: 'Confirmar nuevo horario',
  moved: (time: string) => `La consulta se cambió a ${time}.`,
  moveConflict: 'El horario o tu consulta cambiaron. Revisa los horarios actualizados y vuelve a intentarlo.',
  bookHeading: 'Elige un horario',
  bookIntro: 'Elige con quién quieres hablar y luego selecciona un horario.',
  timesHeading: 'Horarios disponibles',
  localTimes: 'Los horarios se muestran en tu zona horaria.',
  retryTimes: 'Volver a cargar los horarios',
  retryMine: 'Volver a cargar tus consultas',
  messageAtelier: 'Enviar un mensaje a Atelier',
  designHint: 'Distribución, escala y materiales',
  salesHint: 'Productos, pedidos y entregas',
  topicLabel: 'Hablar con',
  topics: { design: 'Un especialista en diseño', sales: 'El equipo de ventas' },
  noSlots: 'No hay horarios disponibles para este tema. Elige otro tema o envía un mensaje a Atelier.',
  book: 'Reservar',
  booking: 'Reservando…',
  booked: 'Tu consulta está reservada.',
  moreTimes: 'Ver más horarios',
  bookedNext: 'Puedes unirte desde Tus consultas. El enlace se activa diez minutos antes de la cita.',
  offerHeading: 'Proponer un horario',
  dateLabel: 'Fecha (AAAA-MM-DD)',
  timeLabel: 'Hora de inicio (HH:MM, en tu zona horaria)',
  durationLabel: 'Duración',
  durations: consultationsCopy.durations,
  minutes: (n: number) => `${n} min`,
  noteLabel: 'Nota (opcional)',
  offer: 'Publicar este horario',
  offering: 'Guardando…',
  invalidTime: 'Ingresa una fecha y hora futuras con el formato 2026-12-04 y 14:30.',
  offered: 'Horario publicado. Los clientes ya pueden reservarlo.',
} satisfies BookingCopy;

export function bookingCopyFor(language: WebLanguage): BookingCopy {
  return language === 'es' ? spanish : consultationsCopy;
}

export function formatSpanishBookingTime(iso: string, now = new Date()): string {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return '';
  const time = new Intl.DateTimeFormat('es', { hour: 'numeric', minute: '2-digit' }).format(date);
  if (date.toDateString() === now.toDateString()) return `hoy a las ${time}`;
  const day = new Intl.DateTimeFormat('es', { weekday: 'short', day: 'numeric', month: 'short' }).format(date);
  return `${day}, a las ${time}`;
}

export function spanishBookingError(status?: number): string {
  if (status === 409) return 'Ese horario ya no está disponible. Elige otro.';
  if (status === 401 || status === 403) return 'No se pudo completar la acción. Comprueba que tu sesión siga activa.';
  return 'No se pudo completar la acción. Vuelve a intentarlo.';
}

export function bookingFailureMessage(error: { message: string; status?: number } | undefined, language: WebLanguage) {
  if (!error) return undefined;
  return language === 'es' ? spanishBookingError(error.status) : error.message;
}

export function bookingDisplayTime(iso: string, language: WebLanguage, formatEnglish: (iso: string) => string) {
  return language === 'es' ? formatSpanishBookingTime(iso) : formatEnglish(iso);
}
