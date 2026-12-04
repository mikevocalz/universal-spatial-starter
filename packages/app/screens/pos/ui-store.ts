import { create } from 'zustand';
import type { SquarePosTenderType } from '@acme/commerce/square-pos';

export type PosView = 'sell' | 'cart' | 'register' | 'sales';

/** Fields with a validation message of their own. */
export type PosField = 'location' | 'tendered' | 'tender' | 'float' | 'counted' | 'refundAmount' | 'refundReason';

export interface PosUiFields {
  readonly view: PosView;
  readonly locationDraft: string;
  readonly registerDraft: string;
  /** The scanner and manual code field. */
  readonly code: string;
  readonly query: string;
  readonly promo: string;
  readonly email: string;
  readonly sheetOpen: boolean;
  readonly tender: SquarePosTenderType | null;
  /** Cash handed over, as typed. */
  readonly tendered: string;
  readonly deviceId: string | null;
  readonly floatDraft: string;
  readonly countedDraft: string;
  readonly closeNote: string;
  /** The checkout whose refund form is open. */
  readonly refundFor: string | null;
  readonly refundAmount: string;
  readonly refundReason: string;
  readonly errors: Readonly<Partial<Record<PosField, string>>>;
}

interface PosUiState extends PosUiFields {
  set<K extends keyof PosUiFields>(key: K, value: PosUiFields[K]): void;
  setError(field: PosField, message: string | undefined): void;
  /** Clears the tender sheet's drafts after a payment attempt or a new sale. */
  resetTender(): void;
  /** Back to a fresh register, for sign-out. */
  reset(): void;
}

const initial: PosUiFields = {
  view: 'sell',
  locationDraft: '',
  registerDraft: 'register-1',
  code: '',
  query: '',
  promo: '',
  email: '',
  sheetOpen: false,
  tender: null,
  tendered: '',
  deviceId: null,
  floatDraft: '',
  countedDraft: '',
  closeNote: '',
  refundFor: null,
  refundAmount: '',
  refundReason: '',
  errors: {},
};

/**
 * What the staff member is typing or has open on the register screen. One
 * register per device, so one module store; the sale itself lives in the
 * core register store, never here.
 */
export const usePosUi = create<PosUiState>()((set) => ({
  ...initial,
  set(key, value) {
    const patch: Partial<PosUiFields> = {};
    patch[key] = value;
    set(patch);
  },
  setError(field, message) {
    set((state) => {
      const errors: Partial<Record<PosField, string>> = { ...state.errors };
      if (message) errors[field] = message;
      else delete errors[field];
      return { errors };
    });
  },
  resetTender() {
    set((state) => ({ sheetOpen: false, tender: null, tendered: '', errors: { ...state.errors, tendered: undefined, tender: undefined } }));
  },
  reset() {
    set(initial);
  },
}));
