const icons = {
  all: "M5 3h14v18H5z M9 8h6M9 12h6M9 16h4",
  draft: "M14 5l5 5M4 20l5-1L21 7l-5-5L4 14z",
  pending: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 7v5l3 2",
  published: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M8 12l3 3 5-6",
  rejected: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 8v5M12 16h.01",
  dashboard: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  profile: "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21v-2a8 6 0 0 1 16 0v2",
  plus: "M12 5v14M5 12h14",
};
export function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[name]} />
    </svg>
  );
}
export function WriterStats({ posts }: { posts: { status: string }[] }) {
  const labels = {
    all: "Total posts",
    draft: "Drafts",
    pending: "Pending review",
    published: "Published",
    rejected: "Rejected",
  };
  return (
    <div className="writer-stats">
      {(Object.keys(labels) as (keyof typeof labels)[]).map((key) => (
        <a
          href={key === "all" ? "/writer/posts" : "/writer/posts?status=" + key}
          key={key}
        >
          <span className={"stat-icon " + key}>
            <Icon name={key} />
          </span>
          <strong>
            {key === "all"
              ? posts.length
              : posts.filter((p) => p.status === key).length}
          </strong>
          <span>{labels[key]}</span>
        </a>
      ))}
    </div>
  );
}
export function NoPosts({ filtered }: { filtered: boolean }) {
  return (
    <section className="empty-posts">
      <div className="empty-icon">
        <Icon name="draft" />
      </div>
      <h3>
        {filtered ? "No posts with this status" : "Write your first post"}
      </h3>
      <p>
        {filtered
          ? "Choose another status to see your other posts."
          : "Save a draft whenever you like. When you’re ready, submit it for review."}
      </p>
      <a
        className="btn primary"
        href={filtered ? "/writer/posts" : "/writer/editor"}
      >
        {filtered ? "See all posts" : "Start writing"}
      </a>
    </section>
  );
}
