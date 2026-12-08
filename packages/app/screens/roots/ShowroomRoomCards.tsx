import { Platform } from 'react-native';
import { Link } from 'solito/link';
import { Card } from '@acme/ui/Card';
import { Photo } from '@acme/ui/Photo';
import { H2, P, Section, Text, View } from '@acme/ui/tw';
import { LINK_TEXT } from '@acme/ui/control-look';
import { StorefrontMediaMotion } from '../StorefrontMediaMotion';
import { photoSource } from '../../content/photo-source';
import { showroomCopy } from '../../copy/showroom';
import type { ShowroomInterface } from '../../copy/storefront-interface';
import type { ShowroomRoom } from '../../showroom/model';

export function ShowroomRoomCards({ rooms, copy = showroomCopy }: { rooms: readonly ShowroomRoom[]; copy?: ShowroomInterface }) {
  return (
    <View role="list" className="gap-10 md:flex-row md:flex-wrap">
      {rooms.map((room) => <RoomCard copy={copy} key={room.slug} room={room} featured={Platform.OS === 'web' && rooms.length === 1} />)}
    </View>
  );
}

function RoomCard({ room, featured, copy }: { room: ShowroomRoom; featured: boolean; copy: ShowroomInterface }) {
  const headingId = `showroom-${room.slug}`;
  return (
    <View role="listitem" className={featured ? "w-full" : "w-full md:min-w-0 md:max-w-xl md:flex-1 md:basis-[40%]"}>
      <Link href={`/showroom/${encodeURIComponent(room.slug)}`} aria-label={copy.roomLink(room.title)}>
        <Section aria-labelledby={headingId} className={`gap-3 in-focus-visible:outline-2 in-focus-visible:outline-offset-4 in-focus-visible:outline-focus ${featured ? "md:flex-row md:items-center md:gap-8" : ""}`}>
          <StorefrontMediaMotion mode={featured ? "editorial" : "card"} className={featured ? "w-full md:w-[62%]" : "w-full"}>
            {room.hero ? (
              <Photo
                image={photoSource(room.hero)}
                alt={room.hero.alt}
                className="aspect-[3/2] w-full bg-surface-sunken"
                sizes={featured ? "(min-width: 48rem) 58vw, 100vw" : "(min-width: 48rem) 45vw, 100vw"}
              />
            ) : <Card padded={false} className="aspect-[3/2] w-full" />}
          </StorefrontMediaMotion>
          <View className={featured ? "min-w-0 flex-1 gap-3" : "gap-3"}>
            <H2 id={headingId} className="my-0 font-display text-2xl font-semibold text-text">{room.title}</H2>
            <P className="my-0 font-sans text-base text-text-muted">{room.summary}</P>
            <View className="flex-row items-center justify-between gap-4">
              <Text className="font-sans text-sm text-text-muted">{copy.pieceCount(room.pieces.length)}</Text>
              <Text className={`font-sans text-sm font-semibold ${LINK_TEXT}`}>{copy.openTour}</Text>
            </View>
          </View>
        </Section>
      </Link>
    </View>
  );
}
