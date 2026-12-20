import { Link } from "react-router-dom";
function Logo() {
  return (
    <Link className="logo" to="/">
      <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden>
        <rect width="32" height="32" rx="9" fill="#2563EB" />
        <path
          d="M7 25l3-13 10-6 6 6-6 10-13 3 8-8"
          stroke="white"
          strokeWidth="2"
          strokeLinejoin="round"
          fill="none"
        />
        <circle cx="16" cy="16" r="2.5" fill="white" />
      </svg>
      Inkwell
    </Link>
  );
}
export type ChromeData = {
  cats: { id: string; name: string; slug: string }[];
  pages: { id: string; title: string; slug: string }[];
  role: string | null;
  date: string;
};
export function Shell({
  data,
  children,
}: {
  data: ChromeData;
  children: React.ReactNode;
}) {
  const { cats, pages, role, date } = data;
  const u = role ? { role } : null;
  const nav = (
    <>
      <details>
        <summary>Categories ⌄</summary>
        <div className="drop">
          {cats.map((c) => (
            <Link key={c.id} to={"/category/" + c.slug}>
              {c.name}
            </Link>
          ))}
        </div>
      </details>
      {cats.map((c) => (
        <Link className="frontLink" key={c.id} to={"/category/" + c.slug}>
          {c.name}
        </Link>
      ))}
      <Link to="/trending">Trending</Link>
      <Link to="/category/opinion">Opinions</Link>
      <form action="/search">
        <input
          type="search"
          name="q"
          aria-label="Search articles"
          placeholder="Search articles…"
        />
      </form>
    </>
  );
  const login = (
    <Link className="btn" to={u ? "/" + u.role : "/login"}>
      {u ? "Dashboard" : "Login"}
    </Link>
  );
  return (
    <>
      <header className="top">
        <div className="wrap">
          <div className="edition">
            <b>India edition</b>
            <small>{date}</small>
          </div>
          <Logo />
          <nav>
            <Link className="frontLink" to="/">
              Home
            </Link>
            {nav}
          </nav>
          <Link
            to={u ? "/" + u.role + "/editor" : "/login#join"}
            className="btn primary"
          >
            Write with Us
          </Link>
          <div className="desktop">{login}</div>
          <details className="mobile">
            <summary>Menu</summary>
            <div className="drop">
              {nav}
              {login}
            </div>
          </details>
        </div>
      </header>
      {children}
      <footer>
        <div className="wrap footer-content">
          <Logo />
          <nav aria-label="Publication links">
            {pages.map((p) => (
              <Link key={p.id} to={"/" + p.slug}>
                {p.title}
              </Link>
            ))}
          </nav>
          <small>© 2026 Inkwell Media</small>
        </div>
      </footer>
    </>
  );
}
