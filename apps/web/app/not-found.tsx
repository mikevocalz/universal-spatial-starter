import { redirect } from 'next/navigation';

// Unknown paths redirect to the root route.
export default function NotFound() {
  redirect('/');
}
