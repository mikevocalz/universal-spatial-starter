import type { StoreAddress } from '@acme/commerce/storefront/types';
import { checkoutCopy } from '../../storefront/copy/checkout.ts';

export interface AddressForm {
  email: string;
  firstName: string;
  lastName: string;
  address1: string;
  address2: string;
  city: string;
  state: string;
  postcode: string;
  phone: string;
}

const REQUIRED: readonly (keyof AddressForm)[] = ['email', 'firstName', 'lastName', 'address1', 'city', 'state', 'postcode'];
const LABELS: Record<keyof AddressForm, string> = {
  email: checkoutCopy.email,
  firstName: checkoutCopy.firstName,
  lastName: checkoutCopy.lastName,
  address1: checkoutCopy.address1,
  address2: checkoutCopy.address2,
  city: checkoutCopy.city,
  state: checkoutCopy.state,
  postcode: checkoutCopy.postcode,
  phone: checkoutCopy.phone,
};

/** Checks run on submit. Medusa decides whether the address can be served; this only catches typos early. */
export function addressProblems(form: AddressForm): Partial<Record<keyof AddressForm, string>> {
  const problems: Partial<Record<keyof AddressForm, string>> = {};
  for (const key of REQUIRED) if (form[key].trim() === '') problems[key] = checkoutCopy.required(LABELS[key]);
  if (!problems.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) problems.email = checkoutCopy.emailInvalid;
  if (!problems.postcode && !/^\d{5}$/.test(form.postcode.trim())) problems.postcode = checkoutCopy.postcodeInvalid;
  if (!problems.state && !/^[A-Za-z]{2}$/.test(form.state.trim())) problems.state = checkoutCopy.stateInvalid;
  return problems;
}

/** Medusa's address shape. Provinces are ISO 3166-2 codes in lower case, `us-ny` (apps/medusa/integration-tests/helpers.ts). */
export function toStoreAddress(form: AddressForm): StoreAddress {
  const optional = (value: string) => (value.trim() === '' ? undefined : value.trim());
  return {
    first_name: form.firstName.trim(),
    last_name: form.lastName.trim(),
    address_1: form.address1.trim(),
    address_2: optional(form.address2),
    city: form.city.trim(),
    province: `us-${form.state.trim().toLowerCase()}`,
    postal_code: form.postcode.trim(),
    country_code: 'us',
    phone: optional(form.phone),
  };
}
