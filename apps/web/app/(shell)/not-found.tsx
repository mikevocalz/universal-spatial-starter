import NotFoundView from '../not-found-view';
import { notFoundCopy } from '@acme/app/copy/not-found';

export const metadata = { title: notFoundCopy.title, robots: { index: false } };

// The parent layout already provides the masthead, main landmark and footer.
export default function NotFound() {
  return <NotFoundView inShell />;
}
