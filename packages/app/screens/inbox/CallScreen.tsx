'use client';
import { Link } from 'solito/link';
import { ErrorMessage, useInstanceStore, useStore } from '@acme/ui';
import { LINK_TEXT } from '@acme/ui/control-look';
import { P, Text, View } from '@acme/ui/tw';
import { callCopy, consultationsCopy } from '../../copy/consultations';
import { InboxError, joinCall } from '../../inbox/api';
import { entryPath } from '../../navigation/registry';
import { ActionButton, LiveStatus, SessionSkeleton } from '../account/parts';
import { CallRoom } from './CallRoom';
import { InboxPage, SignedOutNotice, useInboxSession } from './parts';

type CallState = { kind: 'ready' } | { kind: 'joining' } | { kind: 'in-call'; fishjamId: string; peerToken: string } | { kind: 'left' } | { kind: 'error'; message: string };

/**
 * The video call for one booked consultation. Nothing connects until the
 * person presses Join: that is when the server mints their peer token and
 * when the browser or phone asks for the camera and microphone.
 */
export function CallScreen({ id }: { id: string }) {
  const { signedIn, pending } = useInboxSession();
  const store = useInstanceStore<{ state: CallState }>(() => ({ state: { kind: 'ready' } }));
  const state = useStore(store, (s) => s.state);
  const setState = (value: CallState) => store.setState({ state: value });

  const join = async () => {
    setState({ kind: 'joining' });
    try {
      const { fishjamId, peerToken } = await joinCall(id);
      setState({ kind: 'in-call', fishjamId, peerToken });
    } catch (error) {
      setState({ kind: 'error', message: error instanceof InboxError ? error.message : String(error) });
    }
  };

  if (pending) {
    return (
      <InboxPage title={callCopy.title}>
        <SessionSkeleton label={callCopy.connecting} />
      </InboxPage>
    );
  }
  if (!signedIn) {
    return (
      <InboxPage title={callCopy.title}>
        <SignedOutNotice id="call-signed-out" href={'/account/sign-in?from=' + (/^\d+$/.test(id) ? 'call-' + id : 'consultations')} heading={consultationsCopy.signedOutHeading} action={consultationsCopy.signIn} />
      </InboxPage>
    );
  }

  return (
    <InboxPage title={callCopy.title} wide>
      {state.kind === 'in-call' ? (
        <CallRoom fishjamId={state.fishjamId} peerToken={state.peerToken} onLeave={() => setState({ kind: 'left' })} />
      ) : (
        <View className="gap-4">
          <LiveStatus>
            {state.kind === 'error' ? <ErrorMessage message={state.message} /> : null}
            {state.kind === 'left' ? <P className="my-0 font-sans text-base text-text">{callCopy.left}</P> : null}
          </LiveStatus>
          {state.kind === 'error' && <Link href="/inbox"><Text className={`min-h-11 font-sans text-base font-semibold ${LINK_TEXT}`}>Open Inbox</Text></Link>}
          <View className="flex-row flex-wrap items-center gap-4">
            <ActionButton
              title={state.kind === 'joining' ? callCopy.connecting : state.kind === 'left' ? callCopy.rejoin : consultationsCopy.join}
              loading={state.kind === 'joining'}
              onPress={() => void join()}
            />
            <Link href={entryPath('consultations')}>
              <View className="min-h-11 justify-center rounded-xs in-focus-visible:outline-2 in-focus-visible:outline-offset-2 in-focus-visible:outline-focus">
                <Text className={`font-sans text-base font-semibold ${LINK_TEXT}`}>{callCopy.back}</Text>
              </View>
            </Link>
          </View>
        </View>
      )}
    </InboxPage>
  );
}
