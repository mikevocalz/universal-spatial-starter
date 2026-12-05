'use client';
import { useState } from 'react';
import { Section, Header, View, Text, Paragraph, List, ListItem, Label, Input } from '../html/elements.web';
import { Heading, Button, Select } from '../html/host.web';
import {
  LANES,
  MODE_LABEL,
  actionLabel,
  isDestructive,
  lanes,
  minutesLate,
  ticketName,
  type KitchenAction,
  type KitchenTicket,
} from './kitchen-model';
import './kitchen-display.css';
export * from './kitchen-model';

export interface KitchenDisplayProps {
  title: string;
  locations: readonly { id: string; name: string }[];
  locationId: string;
  onLocationChange: (id: string) => void;
  /** False while the kitchen is paused: shown so staff know new orders are stopped. */
  accepting?: boolean;
  tickets: readonly KitchenTicket[];
  now: Date;
  loading?: boolean;
  error?: string;
  /** A one-off message, e.g. that another screen changed a ticket. */
  notice?: string;
  /** Taps saved while the server could not be reached; they are sent again automatically. */
  queued: number;
  /** Tickets with a tap on its way: their buttons are disabled. */
  busy: ReadonlySet<string>;
  onAction: (ticket: KitchenTicket, action: KitchenAction, reason?: string) => void;
  onRejectItem: (ticket: KitchenTicket, itemId: string, reason?: string) => void;
  onRefresh: () => void;
}

type Confirming = { ticketId: string; action: KitchenAction } | { ticketId: string; itemId: string };

/**
 * The staff kitchen display for one location: New, Cooking and Ready lanes,
 * oldest order first, one large button per next step. Rejecting or
 * cancelling an order, and rejecting one item, ask for confirmation with an
 * optional reason first. Browser-only, shared by the admin hosts.
 */
export function KitchenDisplay(props: KitchenDisplayProps) {
  const { title, locations, locationId, onLocationChange, accepting = true, tickets, now, loading, error, notice, queued, busy, onAction, onRejectItem, onRefresh } = props;
  const [confirming, setConfirming] = useState<Confirming | null>(null);
  const [reason, setReason] = useState('');
  const byLane = lanes(tickets, now);
  const lateCount = tickets.filter((t) => minutesLate(t, now) > 0).length;
  const ask = (next: Confirming | null) => {
    const closing = !next && confirming;
    setConfirming(next);
    setReason('');
    // The confirm panel held focus; hand it back to its ticket so keyboard users don't land at the top of the page.
    if (closing) requestAnimationFrame(() => globalThis.document?.getElementById(`kds-ticket-${closing.ticketId}`)?.focus());
  };

  return (
    <Section aria-label={title} aria-busy={loading} className="acme-admin acme-kds">
      <Header className="acme-kds-header">
        <View className="acme-stack">
          <Heading>{title}</Heading>
          <Paragraph role="status" className="acme-muted">
            {byLane.new.length === 1 ? '1 new order' : `${byLane.new.length} new orders`}, {byLane.cooking.length} cooking, {byLane.ready.length} ready
            {lateCount ? `. ${lateCount} running late` : ''}
          </Paragraph>
        </View>
        <View className="acme-row">
          <Label className="acme-stack">
            <Text className="acme-muted">Location</Text>
            <Select className="acme-control" value={locationId} onValueChange={onLocationChange} options={locations.map((l) => ({ value: l.id, label: l.name }))} />
          </Label>
          <Button type="button" className="acme-action" onPress={onRefresh} disabled={loading}>Refresh</Button>
        </View>
      </Header>
      {!accepting ? <Paragraph role="alert" className="acme-warning">This location is paused. New orders can’t be placed until it reopens.</Paragraph> : null}
      {queued ? (
        <Paragraph role="alert" className="acme-warning">
          {queued === 1 ? '1 change hasn’t' : `${queued} changes haven’t`} been sent yet. They’ll send automatically when the connection is back, so there’s no need to tap again.
        </Paragraph>
      ) : null}
      {notice ? <Paragraph role="alert" className="acme-warning">{notice}</Paragraph> : null}
      {error ? <Paragraph role="alert" className="acme-warning">{error}</Paragraph> : null}
      <View className="acme-kds-lanes">
        {LANES.filter((lane) => lane.id !== 'scheduled' || byLane.scheduled.length > 0).map((lane) => (
          <Section key={lane.id} aria-labelledby={`kds-lane-${lane.id}`} className="acme-kds-lane">
            <Heading level={3} id={`kds-lane-${lane.id}`}>{lane.label} ({byLane[lane.id].length})</Heading>
            {!byLane[lane.id].length ? <Paragraph className="acme-muted">No orders here.</Paragraph> : null}
            <List className="acme-kds-tickets">
              {byLane[lane.id].map((ticket) => {
                const lateBy = minutesLate(ticket, now);
                const pending = busy.has(ticket.id);
                const open = confirming?.ticketId === ticket.id ? confirming : null;
                return (
                  <ListItem key={ticket.id} className={`acme-panel acme-kds-ticket${lateBy ? ' acme-kds-late' : ''}`}>
                    <View className="acme-key-value">
                      <Text id={`kds-ticket-${ticket.id}`} tabIndex={-1} className="acme-title acme-kds-ticket-name">{ticketName(ticket)}, {MODE_LABEL[ticket.fulfillment_mode]}</Text>
                      <Text className={lateBy ? 'acme-warning' : 'acme-muted'}>{lateBy ? `${lateBy} min late` : ticket.status === 'preparing' ? 'Cooking' : ticket.status === 'accepted' ? 'Accepted' : ''}</Text>
                    </View>
                    {ticket.timestamps.prep_not_before && ticket.timestamps.promised_at ? (
                      <Paragraph className="acme-muted">
                        Prep from {new Date(ticket.timestamps.prep_not_before).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.
                        Pickup at {new Date(ticket.timestamps.promised_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.
                      </Paragraph>
                    ) : null}
                    {ticket.handoff_detail ? (
                      <Paragraph>{ticket.fulfillment_mode === 'dine_in' ? `Table ${ticket.handoff_detail}` : ticket.handoff_detail}</Paragraph>
                    ) : null}
                    <List className="acme-kds-items">
                      {ticket.items.map((item) => (
                        <ListItem key={item.id} className={item.status === 'rejected' ? 'acme-kds-item acme-kds-rejected' : 'acme-kds-item'}>
                          <Text className="acme-title">{item.quantity} × {item.title}</Text>
                          {item.status === 'rejected' ? <Text className="acme-warning"> (not made{item.rejected_reason ? `: ${item.rejected_reason}` : ''})</Text> : null}
                          {item.modifiers.length ? <Paragraph className="acme-muted">{item.modifiers.map((m) => m.name).join(', ')}</Paragraph> : null}
                          {item.note ? <Paragraph>Note: {item.note}</Paragraph> : null}
                          {ticket.can_reject_items && item.status === 'active' && !open ? (
                            <Button type="button" className="acme-action" disabled={pending} onPress={() => ask({ ticketId: ticket.id, itemId: item.id })} accessibilityLabel={`Can’t make this: ${item.title}`}>
                              Can’t make this
                            </Button>
                          ) : null}
                        </ListItem>
                      ))}
                    </List>
                    {open ? (
                      <View className="acme-fieldset" role="group" aria-label={`Confirm for order ${ticketName(ticket)}`} onKeyDown={(e) => e.key === 'Escape' && ask(null)}>
                        <Paragraph className="acme-title">
                          {'itemId' in open
                            ? `Remove ${ticket.items.find((i) => i.id === open.itemId)?.title ?? 'this item'} from ${ticketName(ticket)}? Any payment for it is refunded.`
                            : open.action === 'reject'
                              ? `Reject ${ticketName(ticket)}? This cancels the order and refunds any payment.`
                              : `Cancel ${ticketName(ticket)}? This cancels the order and refunds any payment.`}
                        </Paragraph>
                        <Label className="acme-stack">
                          <Text>Reason for staff (optional)</Text>
                          <Input className="acme-control" value={reason} maxLength={140} autoFocus onChange={(e) => setReason(e.currentTarget.value)} />
                        </Label>
                        <View className="acme-row">
                          <Button
                            type="button"
                            className="acme-form-button acme-kds-danger"
                            disabled={pending}
                            onPress={() => {
                              if ('itemId' in open) onRejectItem(ticket, open.itemId, reason.trim() || undefined);
                              else onAction(ticket, open.action, reason.trim() || undefined);
                              ask(null);
                            }}
                          >
                            {'itemId' in open ? 'Remove item' : actionLabel(open.action, ticket.fulfillment_mode)}
                          </Button>
                          <Button type="button" className="acme-action" onPress={() => ask(null)}>{'itemId' in open ? 'Keep item' : 'Keep order'}</Button>
                        </View>
                      </View>
                    ) : (
                      <View className="acme-row">
                        {ticket.allowed_actions.map((action) => (
                          <Button
                            key={action}
                            type="button"
                            className={isDestructive(action) ? 'acme-action' : 'acme-form-button acme-kds-primary'}
                            disabled={pending}
                            aria-busy={pending || undefined}
                            accessibilityLabel={`${actionLabel(action, ticket.fulfillment_mode)}, order ${ticketName(ticket)}`}
                            onPress={() => (isDestructive(action) ? ask({ ticketId: ticket.id, action }) : onAction(ticket, action))}
                          >
                            {actionLabel(action, ticket.fulfillment_mode)}
                          </Button>
                        ))}
                      </View>
                    )}
                  </ListItem>
                );
              })}
            </List>
          </Section>
        ))}
      </View>
    </Section>
  );
}
