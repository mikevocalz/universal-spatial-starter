/** A calendar-day value (YYYY-MM-DD), not an appointment instant.
 * Callers resolve business time zones and availability before persisting appointments.
 */
export interface CalendarDatePickerProps {
  value: string;
  onChange: (date: string) => void;
  label?: string;
  minimumDate?: string;
  maximumDate?: string;
  today?: string;
  className?: string;
  /** Native picker tint; defaults to the operating system if omitted. */
  accentColor?: string;
}
