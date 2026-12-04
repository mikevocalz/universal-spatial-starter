'use client';
import type { ReactNode } from 'react';
import type { StoreApi } from 'zustand/vanilla';
import type { RegisterState } from '@acme/commerce/square-pos/register-store';
import { EmptyState, SegmentedControl, useStore } from '@acme/ui';
import { Main, ScrollView, View } from '@acme/ui/tw';
import { CartPanel } from './CartPanel';
import { posCopy as copy } from './copy';
import { LocationBar, LocationForm, LocationLoading, LocationProblem, NoRole } from './LocationPanel';
import { useWide } from './parts';
import { posBackend } from './pos-env';
import { RegisterPanel } from './RegisterPanel';
import { SalePanel } from './SalePanel';
import { SalesPanel } from './SalesPanel';
import { SellPanel } from './SellPanel';
import { usePosSession } from './session-store';
import { SignInPanel } from './SignInPanel';
import { TenderSheet } from './TenderSheet';
import { usePosUi, type PosView } from './ui-store';

type Register = StoreApi<RegisterState>;

function Page({ children }: { children: ReactNode }) {
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" className="flex-1 bg-bg">
      <Main className="w-full gap-6 px-4 pb-12 pt-4 md:px-6">{children}</Main>
    </ScrollView>
  );
}

function SectionSwitch({ register, wide }: { register: Register; wide: boolean }) {
  const view = usePosUi((state) => state.view);
  const lines = useStore(register, (state) => state.cart?.lines.length ?? 0);
  const options: { value: PosView; label: string }[] = [
    { value: 'sell', label: copy.views.sell },
    ...(wide ? [] : [{ value: 'cart' as const, label: copy.views.cart(lines) }]),
    { value: 'register', label: copy.views.register },
    { value: 'sales', label: copy.views.sales },
  ];
  return (
    <View aria-label={copy.views.label}>
      <SegmentedControl options={options} value={wide && view === 'cart' ? 'sell' : view} onChange={(value) => usePosUi.getState().set('view', value)} />
    </View>
  );
}

function Selling({ register, wide }: { register: Register; wide: boolean }) {
  const view = usePosUi((state) => state.view);
  const sale = useStore(register, (state) => state.sale);
  const shown = wide && view === 'cart' ? 'sell' : view;

  if (shown === 'register') return <RegisterPanel register={register} />;
  if (shown === 'sales') return <SalesPanel register={register} />;
  // A sale in progress replaces the cart, so a cart being paid cannot change.
  if (sale !== 'idle') return <SalePanel register={register} />;
  if (shown === 'cart') return <CartPanel register={register} />;
  if (!wide) return <SellPanel register={register} />;
  return (
    <View className="flex-row items-start gap-6">
      <View className="min-w-0 flex-[3]">
        <SellPanel register={register} />
      </View>
      <View className="min-w-0 flex-[2] rounded-lg border border-border bg-surface-raised p-4">
        <CartPanel register={register} />
      </View>
    </View>
  );
}

function SignedIn({ register }: { register: Register }) {
  const wide = useWide();
  const locationId = useStore(register, (state) => state.locationId);
  const status = useStore(register, (state) => state.status);
  const role = useStore(register, (state) => state.me?.role ?? null);

  if (!locationId) return <LocationForm register={register} />;
  return (
    <>
      <LocationBar register={register} />
      {status === 'idle' || status === 'loading' ? <LocationLoading /> : null}
      {status === 'error' ? <LocationProblem register={register} /> : null}
      {status === 'ready' && !role ? <NoRole /> : null}
      {status === 'ready' && role ? (
        <>
          <SectionSwitch register={register} wide={wide} />
          <Selling register={register} wide={wide} />
          <TenderSheet register={register} />
        </>
      ) : null}
    </>
  );
}

/**
 * The staff register on a phone or tablet: sign in with a Medusa staff
 * account, pick the Square location, sell from Medusa's catalog and take cash
 * or Square Terminal payments through the /admin/square-pos routes. The
 * stack header carries the title ("Register", from the navigation registry).
 */
export function RegisterScreen() {
  const backend = posBackend();
  const register = usePosSession((state) => state.register);

  if (backend.kind !== 'medusa') {
    return (
      <Page>
        <EmptyState
          title={backend.kind === 'unconfigured' ? copy.config.unconfiguredTitle : copy.config.invalidTitle}
          description={backend.kind === 'unconfigured' ? copy.config.unconfiguredDescription : backend.reason}
        />
      </Page>
    );
  }
  return <Page>{register ? <SignedIn register={register} /> : <SignInPanel baseUrl={backend.backendUrl} />}</Page>;
}
