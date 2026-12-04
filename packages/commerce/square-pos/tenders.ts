// Which ways to pay the register offers, and why the others are off. The
// server's capability answer decides; this only adds what the device knows
// (Web Payments SDK on the web, the native Mobile Payments SDK on a phone)
// and what the staff member's register and role allow.
import type {
  SquareCapability,
  SquareCapabilityName,
  SquarePosCapabilitiesResponse,
  SquarePosDeviceListResponse,
  SquarePosPermission,
  SquarePosRegisterSession,
  SquarePosTenderType,
} from './contract.ts';

export type TenderPlatform = 'web' | 'native';

/** Why a tender is off, as a key the screens turn into words (copy.ts `tenderReason`). */
export type TenderBlock =
  | 'no_permission'
  | 'capability_off'
  | 'missing_scopes'
  | 'not_connected'
  | 'no_device'
  | 'register_closed'
  | 'web_payments_unconfigured'
  | 'not_on_this_device';

export interface TenderOption {
  readonly type: SquarePosTenderType;
  readonly enabled: boolean;
  readonly block: TenderBlock | null;
  /** Square permissions the merchant still has to grant, when `block` is `missing_scopes`. */
  readonly missingScopes: readonly string[];
}

const CAPABILITY: Readonly<Record<SquarePosTenderType, SquareCapabilityName>> = {
  card: 'payments_card',
  gift_card: 'payments_gift_card',
  cash: 'payments_cash',
  terminal: 'payments_terminal',
  mobile_payments_sdk: 'payments_mobile_sdk',
};

/** Order the register lists them in. */
export const TENDER_ORDER: readonly SquarePosTenderType[] = ['card', 'cash', 'terminal', 'mobile_payments_sdk', 'gift_card'];

export function capability(response: SquarePosCapabilitiesResponse | null, name: SquareCapabilityName): SquareCapability | null {
  return response?.capabilities.find((item) => item.name === name) ?? null;
}

function serverBlock(item: SquareCapability | null): TenderBlock | null {
  if (!item) return 'capability_off';
  if (item.enabled) return null;
  if (item.reason === 'not_connected') return 'not_connected';
  if (item.reason === 'no_device') return 'no_device';
  if (item.missing_scopes.length > 0 || item.reason === 'missing_scopes') return 'missing_scopes';
  return 'capability_off';
}

export interface TenderContext {
  readonly capabilities: SquarePosCapabilitiesResponse | null;
  readonly devices: SquarePosDeviceListResponse['devices'];
  readonly session: SquarePosRegisterSession | null;
  readonly permissions: readonly SquarePosPermission[];
  readonly platform: TenderPlatform;
  /** True when this device has the native Mobile Payments SDK adapter. */
  readonly mobileSdk: boolean;
}

export function tenderOptions(context: TenderContext): TenderOption[] {
  return TENDER_ORDER.map((type) => {
    const item = capability(context.capabilities, CAPABILITY[type]);
    let block: TenderBlock | null = context.permissions.includes('sell') ? serverBlock(item) : 'no_permission';
    if (!block && (type === 'card' || type === 'gift_card')) {
      if (context.platform !== 'web') block = 'not_on_this_device';
      else if (!context.capabilities?.web_payments) block = 'web_payments_unconfigured';
    }
    if (!block && type === 'mobile_payments_sdk' && (context.platform !== 'native' || !context.mobileSdk)) block = 'not_on_this_device';
    if (!block && type === 'terminal' && context.devices.length === 0) block = 'no_device';
    if (!block && type === 'cash' && context.session?.status !== 'open') block = 'register_closed';
    return { type, enabled: block === null, block, missingScopes: block === 'missing_scopes' ? (item?.missing_scopes ?? []) : [] };
  });
}

/** Split tender is offered only when the server enables it and at least two splittable tenders are on. */
export function canSplit(context: TenderContext): boolean {
  if (!capability(context.capabilities, 'split_tender')?.enabled) return false;
  const on = tenderOptions(context).filter((o) => o.enabled && (o.type === 'card' || o.type === 'cash' || o.type === 'gift_card'));
  return on.length >= 2;
}
