// Native fork: the kit panels render on native too (the labs night panels
// with `variant="neon"`). The @expo/ui platform FieldGroup could only hold
// @expo/ui rows (a native list cannot lay out a React Native subtree), and
// the kit's Switch, Checkbox and fields are kit components now, so the
// platform list had nothing to group.
export { FieldGroup } from './FieldGroup.web';
