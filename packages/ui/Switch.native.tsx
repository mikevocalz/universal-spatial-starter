// Native fork for targets without their own (iOS and Android render the
// platform switch). The kit switch is a plain pressable (role switch, checked
// state, haptic tick) with no platform behaviour to lose, and its thumb
// slide is a Kinetrell transition, instant under reduced motion.
export { Switch } from './Switch.web';
