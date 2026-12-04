import type { SquareCapabilityName, SquarePosCapabilitiesResponse } from '@acme/commerce/square-pos';

import { reasonMessage } from './reasons.ts';
import type { Capability, CapabilityReport, DeviceCapabilities, PaymentMethod } from './types.ts';

export const unsupported = (reason: string): Capability => ({ status: 'unsupported', reason, message: reasonMessage(reason) });

/** One server capability as available or unsupported with the server's reason. */
export function serverCapability(response: SquarePosCapabilitiesResponse, name: SquareCapabilityName): Capability {
  const found = response.capabilities.find((c) => c.name === name);
  if (!found) return unsupported('not_configured');
  return found.enabled ? { status: 'available' } : unsupported(found.reason ?? 'not_configured');
}

/** The first blocker of the two, server first; available only when both are. */
function both(server: Capability, device: Capability): Capability {
  return server.status === 'unsupported' ? server : device;
}

/**
 * Combines what the server allows at a location with what this device can do.
 * A method is available only when every requirement on both sides is met;
 * otherwise it carries the first missing requirement.
 */
export function combineCapabilities(response: SquarePosCapabilitiesResponse, device: DeviceCapabilities): CapabilityReport {
  const card = serverCapability(response, 'payments_card');
  const methods: Record<PaymentMethod, Capability> = {
    // Terminal checkouts run on the server and the Terminal; the register's platform does not matter.
    terminal: serverCapability(response, 'payments_terminal'),
    reader: both(serverCapability(response, 'payments_mobile_sdk'), device.reader),
    tap_to_pay: both(serverCapability(response, 'payments_mobile_sdk'), device.tap_to_pay),
    web_card: both(card.status === 'available' && !response.web_payments ? unsupported('not_configured') : card, device.web_card),
  };
  return { squareLocationId: response.square_location_id, webPayments: response.web_payments, methods };
}
