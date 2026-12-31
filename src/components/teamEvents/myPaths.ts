/** Addresses of the player screens, and of the same screens opened by a parent for one child. */
export function myTeamEventPaths(parentView: boolean, childId?: string | null) {
  const base = parentView ? "/parent-dashboard" : "";
  const query = parentView && childId ? `?child=${encodeURIComponent(childId)}` : "";
  return {
    home: parentView ? "/parent-dashboard" : "/dashboard",
    list: `${base}/team-events${query}`,
    event: (eventId: string) => `${base}/team-events/${eventId}${query}`,
    load: `${base}/team-load${query}`,
  };
}
