/// <reference types="jest" />

/** Native haptic effects have no host in Jest. Keep the real kit press path. */
export const Presets = {
  System: {
    impactLight: jest.fn(),
    notificationSuccess: jest.fn(),
    notificationWarning: jest.fn(),
    selection: jest.fn(),
  },
};
