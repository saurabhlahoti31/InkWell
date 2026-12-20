import { demo, env } from "../lib";
export function Captcha() {
  return demo ? null : !env.TURNSTILE_SITE_KEY ? (
    <p>Security check unavailable. Configure Turnstile to enable this form.</p>
  ) : (
    <>
      <script
        async
        defer
        src="https://challenges.cloudflare.com/turnstile/v0/api.js"
      />
      <div className="cf-turnstile" data-sitekey={env.TURNSTILE_SITE_KEY} />
    </>
  );
}
export function form(op: string, key = "") {
  const labels: any = {
    contact: "Send message",
    login: "Login",
    signup: "Become a writer",
    forgot: "Email reset link",

    reset: "Set password",

    subscribe: "Subscribe",
  };
  return (
    <form
      className="box"
      method="post"
      action="/api/action"
      id={op === "signup" ? "join" : undefined}
    >
      <h3>{labels[op]}</h3>
      <input type="hidden" name="key" value={key} />
      {["signup", "contact"].includes(op) && (
        <label>
          Full name
          <input required name="name" />
        </label>
      )}
      {op !== "reset" && (
        <label>
          Email
          <input type="email" required name="email" />
        </label>
      )}
      {["login", "signup", "reset"].includes(op) && (
        <label>
          Password
          <input
            required
            type="password"
            name="password"
            minLength={op === "login" ? 1 : 10}
          />
        </label>
      )}
      {op === "contact" && (
        <>
          <label>
            Subject
            <input name="subject" />
          </label>
          <label>
            Message
            <textarea required name="message" />
          </label>
        </>
      )}
      <Captcha />
      <button className="primary" name="op" value={op}>
        {labels[op]}
      </button>
      {op === "login" && (
        <a className="forgot-link" href="/forgot">
          Forgot password?
        </a>
      )}
      {op === "signup" && (
        <small className="block mt-3">
          Start writing immediately. An editor reviews submissions before
          publication.
        </small>
      )}
    </form>
  );
}
