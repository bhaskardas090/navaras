/** Shown for a moment while a screen is fetched. */
export default function Loading() {
  return (
    <div className="ap-page" aria-busy="true" aria-label="Loading">
      <span className="ap-skel" style={{ height: 40, width: "60%" }} />
      <span className="ap-skel" style={{ height: 220 }} />
      <span className="ap-skel" style={{ height: 90 }} />
      <span className="ap-skel" style={{ height: 90 }} />
    </div>
  );
}
