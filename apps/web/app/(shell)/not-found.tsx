import dynamic from 'next/dynamic';
import { notFoundCopy } from '@acme/app/copy/not-found';

export const metadata = { title: notFoundCopy.title, robots: { index: false } };

// The parent layout already provides the masthead, main landmark and footer.
export default dynamic(() => import('@acme/app/screens/NotFoundScreen').then(module => module.NotFoundScreen));
