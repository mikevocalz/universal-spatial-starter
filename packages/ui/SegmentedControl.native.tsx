// Native fork for targets without their own (iOS and Android render the
// platform control): the kit segmented control. A segmented picker is a row
// of plain pressables (radiogroup / radio roles, checked state, haptic tick)
// with nothing platform-specific to lose. The web-only keyboard model
// (roving tabindex, arrow keys) is gated inside the shared file; native
// screen readers get the RN radiogroup and radio roles.
export { SegmentedControl } from './SegmentedControl.web';
