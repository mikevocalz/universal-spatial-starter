// The single-address transactional subset accepted by both mail entry points.
const mailbox = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,63}$/i;

export function singleMailbox(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 254 && !/[\r\n]/.test(value) && mailbox.test(value);
}

export function senderParts(value: string | undefined) {
  if (value === undefined || /[\r\n]/.test(value)) return undefined;
  const formatted = /^(?:"([^"<>]+)"|([^"<>]+)) *<([^<>]+)>$/.exec(value.trim());
  const name = formatted?.[1]?.trim() ?? formatted?.[2]?.trim();
  const address = formatted?.[3]?.trim() ?? value.trim();
  return singleMailbox(address) ? { address, name: name || 'ATELIER' } : undefined;
}
