import { activityBadges, activityPhrase, formatActivityWhen } from "@/lib/activity";
import type { ClipActivityDTO } from "@/lib/types";

export function ActivityBadges({ events }: { events: ClipActivityDTO[] }) {
  const badges = activityBadges(events);
  if (!badges.length) return null;
  return (
    <p className="activity-badges">
      {badges.map((badge) => (
        <span className="activity-badge" key={badge}>{badge}</span>
      ))}
    </p>
  );
}

export function ActivityTimeline({ events }: { events: ClipActivityDTO[] }) {
  return (
    <section className="activity-timeline">
      <p className="activity-title">Activity</p>
      {events.length === 0 ? <p className="note">Nothing saved, posted, or shared yet.</p> : (
        <ul className="activity-list">
          {events.map((event) => (
            <li key={event.id}>
              {event.actorName} · {activityPhrase(event)} · <time dateTime={event.createdAt} suppressHydrationWarning>{formatActivityWhen(event.createdAt)}</time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
