// ---- kit motion (W1d: the @acme/ui kit on Kinetrell) ------------------------
// Beside kineticMotion (tokens.ts) and in the same units: durations in ms,
// distances in pt on native and CSS px on web. A module of its own so a page
// that renders no kit motion (the home hero) does not ship these numbers.
// motion-recipes/kit-grammar.ts turns them into motions; docs/motion/GRAMMAR.md
// lists which component uses which.

/**
 * The @acme/ui kit's own motion (entrances, press feedback, panes, loaders,
 * text effects), carried over from its Legend Motion presets and Reanimated
 * CSS animations with their timing unchanged. Curves are cubic-bezier
 * control points; springs are mass, stiffness and damping.
 */
export const kitMotion = {
  duration: {
    /** FadeIn: a content block rising into place */
    rise: 280,
    /** chevron and pane-toggle rotation, switch thumb, pane header settle */
    toggle: 180,
    /** collapsible pane width */
    paneWidth: 220,
    /** blur text focusing in */
    focus: 600,
    /** a timeline stop entering, and the gap before the next one starts */
    stopEnter: 360,
    stopStagger: 90,
    /** progress fills following their value: arrows, city skyline, rain towers, water tank */
    arrowFill: 200,
    cityFill: 360,
    rainFill: 280,
    tankFill: 420,
    /** status light breath (badge, timeline beacon) and flicker (badge) */
    dotPulse: 1100,
    dotFlicker: 2200,
    /** timeline beacon ping */
    ping: 1400,
    /** circular progress arc lap */
    arcLap: 1400,
    /** progress-bar building pulse, and one lot's construction cycle while indeterminate */
    blockPulse: 900,
    cityBuild: 1800,
    /** rooftop tank slosh */
    slosh: 2400,
    /** skeleton window breath, headlight sweep, and the gap between two rows sweeping */
    windowPulse: 2400,
    sweep: 1600,
    sweepStagger: 120,
    /** accent frame hover pulse and flicker */
    framePulse: 1200,
    frameFlicker: 1800,
    /** neon text glow, one way (it alternates) */
    glow: 1600,
    /** glitch text cycle by speed */
    glitchSlow: 2000,
    glitchNormal: 1000,
    glitchFast: 450,
    glitchFrenzy: 200,
    /** chart intros: bars, donut, line */
    barIntro: 700,
    donutIntro: 800,
    lineIntro: 900,
  },
  curve: {
    /** CSS `ease-out`; equal to React Native's Easing.out(Easing.ease) (Legend Motion's 'easeOut') */
    easeOut: [0, 0, 0.58, 1],
    /** CSS `ease-in-out` */
    easeInOut: [0.42, 0, 0.58, 1],
    /** React Native's Easing.ease; Legend Motion's 'easeInOut' runs it through Easing.inOut */
    inertial: [0.42, 0, 1, 1],
  },
  spring: {
    /** ScaleIn: dialog cards, badges, confirmation moments */
    pop: { mass: 1, stiffness: 260, damping: 18 },
    /** SlideUp: toasts, tab-bar accessories, docks */
    dock: { mass: 1, stiffness: 300, damping: 20 },
    /** press feedback on native buttons */
    press: { mass: 1, stiffness: 500, damping: 22 },
    /** the inspector drawer sliding over the detail pane */
    inspector: { mass: 1.1, stiffness: 140, damping: 32 },
    /** the custom cursor growing over a control and dipping on press */
    cursor: { mass: 1, stiffness: 420, damping: 18 },
    /** a chart's selection dot appearing under the finger */
    selectionDot: { mass: 1, stiffness: 900, damping: 50 },
  },
  distance: {
    /** FadeIn rise */
    rise: 12,
    /** SlideUp travel */
    dock: 24,
    /** timeline stop rise */
    stop: 8,
  },
  scale: {
    /** ScaleIn start */
    pop: 0.94,
    /** a pressed button */
    press: 0.96,
    /** blur text settling from slightly large */
    focus: 1.04,
    /** the cursor over a control, and pressed */
    cursorHot: 1.15,
    cursorPressed: 0.85,
    /** the timeline beacon ring at the end of a ping */
    ping: 2.2,
  },
  opacity: {
    /** a pressed button */
    press: 0.9,
  },
} as const;
