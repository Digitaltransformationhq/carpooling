import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Car } from "lucide-react";
import { fetchEvents, type EventItem } from "../data/events";
import { EmptyState, EventPreview } from "../components/EmptyState";
import { btn } from "../lib/ui";
import { PageHead } from "../components/Road";
import { EventTile } from "../components/EventTile";
import { PageLoader } from "../components/LogoLoader";

export function ForthcomingEvents() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchEvents()
      .then(setEvents)
      .catch(() => setEvents([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-4xl px-4 pt-10 pb-20 sm:px-6 lg:px-8">
      <PageHead
        title="Events"
        sub="Seminars and meetups for members. Driving there? Offer the empty seats."
      />

      {loading ? (
        <PageLoader />
      ) : events.length === 0 ? (
        <EmptyState
          title="Nothing scheduled yet"
          body="Upcoming CA meetups and seminars appear here — and get a dot on the date picker when you search or offer a ride."
          preview={<EventPreview />}
          actions={
            <Link to="/search" className={btn("secondary")}>
              Find a ride meanwhile
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {events.map((e) => (
            <EventTile key={e.id} e={e} />
          ))}
        </div>
      )}
    </div>
  );
}
