export type FixedSemanticSelectProps = {
  label: string;
  compact?: boolean;
  value: string;
  options: readonly { value: string; label: string }[];
  onValueChange(value: string): void;
};
