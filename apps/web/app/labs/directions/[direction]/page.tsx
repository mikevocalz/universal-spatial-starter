import { notFound } from 'next/navigation';
import { SCREENS, basePath, isDirection } from './directions';

export default async function Page({ params }: { params: Promise<{ direction: string }> }) {
  const { direction } = await params;
  if (!isDirection(direction)) notFound();
  const { Home } = SCREENS[direction];
  return <Home base={basePath(direction)} />;
}
