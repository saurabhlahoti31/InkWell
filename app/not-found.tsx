export default function Missing() {
  return (
    <section className="missing">
      <strong>404</strong>
      <h1>This page wandered off</h1>
      <p>Search our archive or explore a topic below.</p>
      <form action="/search">
        <input aria-label="Search" name="q" placeholder="Search articles…" />
      </form>
      <a className="btn primary" href="/">
        Back to Home
      </a>
      <div className="row justify-center">
        {["Technology", "Finance", "Lifestyle", "Travel"].map((t) => (
          <a key={t} className="pill" href={"/category/" + t.toLowerCase()}>
            {t}
          </a>
        ))}
      </div>
    </section>
  );
}
