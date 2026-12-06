'use client';
import { useEffect } from 'react';
import { Link } from 'solito/link';
import { Banner, Select, Switch } from '@acme/ui';
import { SearchBar } from '@acme/ui/SearchBar';
import { H2, Section, Text, View } from '@acme/ui/tw';
import { crmCopy, SEGMENT_LABELS } from '../../copy/crm';
import { listCustomers } from '../../crm/api';
import { NO_FILTERS, type CustomerFilters } from '../../crm/model';
import { CUSTOMER_SEGMENTS, type CustomerList, type CustomerRow, type CustomerSegment } from '../../crm/types';
import { InboxError } from '../../inbox/api';
import { ActionButton, LiveStatus, SessionSkeleton } from '../account/parts';
import { useFields } from '../inbox/local-state';
import { CrmGate } from './CrmGate';
import { Muted } from './parts';

/** One customer in the list: name, email, advisor and segments. Opens the record. */
function CustomerListRow({ customer }: { customer: CustomerRow }) {
  const segments = customer.segments.map((segment) => SEGMENT_LABELS[segment]).join(', ');
  return (
    <Link href={`/customers/${customer.id}`}>
      <View role="listitem" className="min-h-16 gap-1 rounded-control border-b border-border px-2 py-4 hover:bg-surface-sunken in-focus-visible:outline-2 in-focus-visible:outline-offset-2 in-focus-visible:outline-focus">
        <View className="flex-row items-baseline justify-between gap-4">
          <Text numberOfLines={1} className="min-w-0 flex-1 font-display text-lg font-semibold text-text">
            {customer.name || customer.email}
          </Text>
          <Text className="shrink-0 font-sans text-sm text-text-muted">{customer.advisor?.name ?? crmCopy.unassigned}</Text>
        </View>
        <Text numberOfLines={1} className="font-sans text-sm text-text-muted">
          {customer.email}
        </Text>
        <Text className="font-sans text-sm text-text-muted">
          {segments || crmCopy.noSegments} · {customer.commerceLinked ? crmCopy.linked : crmCopy.notLinked}
        </Text>
      </View>
    </Link>
  );
}

type Fields = { filters: CustomerFilters; search: string; list: CustomerList | undefined; error: string | undefined; attempt: number };

function CustomerDirectory() {
  const [{ filters, search, list, error, attempt }, set] = useFields<Fields>(() => ({ filters: NO_FILTERS, search: '', list: undefined, error: undefined, attempt: 0 }));

  useEffect(() => {
    let live = true;
    set('error', undefined);
    listCustomers(filters)
      .then((found) => live && set('list', found))
      .catch((caught: unknown) => live && set('error', caught instanceof InboxError ? caught.message : crmCopy.loadFailed));
    return () => {
      live = false;
    };
  }, [filters, attempt, set]);

  const apply = (next: Partial<CustomerFilters>) => set('filters', (current) => ({ ...current, page: 1, ...next }));

  return (
    <>
      <Section aria-label={crmCopy.listHeading} className="gap-4">
        <Text className="font-sans text-sm font-semibold text-text">{crmCopy.searchLabel}</Text>
        <SearchBar
          aria-label={crmCopy.searchLabel}
          placeholder={crmCopy.searchLabel}
          value={search}
          onChangeText={(value) => {
            set('search', value.slice(0, 120));
            if (!value.trim() && filters.q) apply({ q: '' });
          }}
          onSubmit={() => apply({ q: search.trim() })}
          onBlur={() => search.trim() !== filters.q && apply({ q: search.trim() })}
          maxLength={120}
        />
        <Select
          label={crmCopy.segmentLabel}
          value={filters.segment ?? ''}
          onValueChange={(value: string) => apply({ segment: value === '' ? null : (CUSTOMER_SEGMENTS.find((s) => s === value) ?? null) })}
          options={[{ value: '', label: crmCopy.anySegment }, ...CUSTOMER_SEGMENTS.map((value: CustomerSegment) => ({ value, label: SEGMENT_LABELS[value] }))]}
        />
        <Switch label={crmCopy.mineOnly} value={filters.mine} onChange={(mine) => apply({ mine })} />
      </Section>
      <LiveStatus>{error ? <Banner tone="danger" title={error} action={<ActionButton title={crmCopy.retry} onPress={() => set('attempt', (n) => n + 1)} />} /> : null}</LiveStatus>
      {list === undefined ? (
        error ? null : <SessionSkeleton label={crmCopy.loading} />
      ) : list.customers.length === 0 ? (
        <Section aria-labelledby="crm-empty-heading" className="gap-2">
          <H2 id="crm-empty-heading" className="my-0 font-display text-2xl font-semibold text-text">
            {crmCopy.emptyHeading}
          </H2>
          <Muted>{crmCopy.emptyBody}</Muted>
        </Section>
      ) : (
        <Section aria-labelledby="crm-list-heading" className="gap-3">
          <H2 id="crm-list-heading" className="my-0 font-display text-2xl font-semibold text-text">
            {crmCopy.listHeading}
          </H2>
          <Text className="font-sans text-sm text-text-muted">{crmCopy.count(list.customers.length, list.totalDocs)}</Text>
          <View role="list">
            {list.customers.map((customer) => (
              <CustomerListRow key={customer.id} customer={customer} />
            ))}
          </View>
          {list.totalPages > 1 ? (
            <View className="flex-row flex-wrap gap-3">
              {list.page > 1 ? <ActionButton look="secondary" title={crmCopy.previousPage} onPress={() => set('filters', (f) => ({ ...f, page: f.page - 1 }))} /> : null}
              {list.page < list.totalPages ? <ActionButton look="secondary" title={crmCopy.nextPage} onPress={() => set('filters', (f) => ({ ...f, page: f.page + 1 }))} /> : null}
            </View>
          ) : null}
        </Section>
      )}
    </>
  );
}

/**
 * Staff: the customers in their CRM scope (admins and ops see everyone, an
 * advisor their own), searchable by name or email and filtered by segment.
 * Reads `GET /payload-api/users/crm`.
 */
export function CustomersScreen() {
  return (
    <CrmGate title={crmCopy.listTitle} loading={crmCopy.loading}>
      <CustomerDirectory />
    </CrmGate>
  );
}
