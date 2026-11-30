'use client';
import { Switch } from '@acme/ui';
import { privacyCopy } from '../../copy/privacy';

/**
 * The design system's Switch, split out so the privacy screen's first-load
 * JS does not carry it (it brings the kit's Kinetrell motion runtime). It
 * loads alongside the analytics runtime, which the switch needs anyway.
 */
export default function ConsentSwitch({ on, disabled, onChange }: { on: boolean; disabled: boolean; onChange: (next: boolean) => void }) {
  return <Switch tone="leaf" label={privacyCopy.toggle} value={on} disabled={disabled} onChange={onChange} />;
}
