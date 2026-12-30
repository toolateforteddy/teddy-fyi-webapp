import { Link, useLocation } from 'react-router-dom'

/**
 * What an unmatched path lands on.
 *
 * This used to be `<Navigate to="/" replace />`, which made two very different
 * situations look identical: a genuinely wrong URL, and a *correct* URL that
 * the running bundle was simply too old to know about. The second is what a
 * stale cached index.html produces, and it cost an afternoon of reshipping a
 * `/link` route that was live the whole time — the browser was running the
 * previous app, where `/link` matched nothing.
 *
 * So say which path missed, and stay on it. A URL that survives the failure is
 * one you can hard-reload, and a page that names the path is one you can tell
 * apart from the landing page at a glance.
 */
export function NotFoundPage() {
  const { pathname } = useLocation()

  return (
    <main className="page">
      <header>
        <Link className="home-link" to="/">
          Teddy Martin
        </Link>
        <h1>There&rsquo;s nothing here</h1>
        <p className="address">
          I don&rsquo;t have a page at <strong>{pathname}</strong>. If you&rsquo;re sure the address
          is right, your browser may be holding an old copy of the site. Reload with Cmd+Shift+R on a
          Mac, or Ctrl+Shift+R anywhere else.
        </p>
      </header>
    </main>
  )
}

export default NotFoundPage
