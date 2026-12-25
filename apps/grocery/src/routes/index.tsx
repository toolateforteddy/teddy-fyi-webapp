import { Routes, Route } from 'react-router-dom'
import { LoginPage } from './LoginPage'
import { DeviceLinkPage } from './DeviceLinkPage'
import { JoinPage } from './JoinPage'
import { InvitePage } from './InvitePage'
import { HelpPage } from './HelpPage'
import { NotFoundPage } from './NotFoundPage'
import { SharedListPage } from './SharedListPage'
import { ShareTargetPage } from './ShareTargetPage'
import { AuthenticatedRoute } from './AuthenticatedRoute'
import { DashboardLayout } from '@/features/dashboard/components/DashboardLayout'
import { NeedPhase } from '@/features/grocery/components/NeedPhase'
import { PlanningPhase } from '@/features/grocery/components/PlanningPhase'
import { ShoppingPhase } from '@/features/grocery/components/ShoppingPhase'
import { SettingsPhase } from '@/features/grocery/components/SettingsPhase'

export function AppRoutes() {
  return (
    <Routes>
      {/* Public Login Page */}
      <Route path="/login" element={<LoginPage />} />

      {/* Tablet pairing. Public on purpose: the page signs itself in with
          Google, and the parent reaching it is not signed in on this browser. */}
      <Route path="/link" element={<DeviceLinkPage />} />

      {/* How to use the app. Public like /link, and for the same sort of reason: it is
          about the app rather than about anybody's list, and it is the page you send to
          somebody who cannot find the thing you are describing. */}
      <Route path="/help" element={<HelpPage />} />

      {/* Redeeming a shared list invite. Public because the whole point is that the
          recipient is somebody who has never opened this app: the page signs them in
          with Google itself, then joins, rather than bouncing to /login and losing the
          code out of the URL on the way. */}
      <Route path="/join/:code" element={<JoinPage />} />

      {/* A link whose code got cut off still lands somewhere that explains itself,
          rather than on the generic 404. */}
      <Route path="/join" element={<JoinPage />} />

      {/* Redeeming an account invite. Public for a stronger version of the reason /join is:
          the recipient has no account at all, so there is nothing for AuthenticatedRoute to
          bounce them to that would not be a dead end. The page signs them in with the code
          on the same request, which is what creates the account. */}
      <Route path="/invite/:code" element={<InvitePage />} />

      {/* Same fallback as /join, and likelier to be hit: the code on the end of an account
          invite is a JWT, so there is far more of it for a link rewriter to truncate. */}
      <Route path="/invite" element={<InvitePage />} />

      {/* A list handed over for checking off. Public because its whole point is that the
          person holding the link needs no account; the token is in the fragment. */}
      <Route path="/shop" element={<SharedListPage />} />

      {/* Web Share Target. Public for the same reason /link is: the share can
          arrive before the browser has a session, and bouncing it to /login
          must not lose what was shared. */}
      <Route path="/share" element={<ShareTargetPage />} />

      {/* The grocery shell is the root of this origin. It used to hang off
          /grocery on teddy.fyi, where "/" was the personal landing page; here
          there is nothing else to be, so the manifest's start_url is "/" and an
          installed app opens straight into the list.

          Note this makes "/" authenticated, where it used to be public --
          AuthenticatedRoute bounces an unauthenticated visitor to /login. */}
      <Route
        path="/"
        element={
          <AuthenticatedRoute>
            <DashboardLayout />
          </AuthenticatedRoute>
        }
      >
        {/* Needle List (Default) */}
        <Route index element={<NeedPhase />} />

        {/* Planning Phase list */}
        <Route path="planning" element={<PlanningPhase />} />

        {/* Shopping Phase list */}
        <Route path="shopping" element={<ShoppingPhase />} />

        {/* Sync Settings */}
        <Route path="settings" element={<SettingsPhase />} />
      </Route>

      {/* Anything unmatched says so and stays put. Redirecting here to "/"
          instead made a stale bundle -- one that predates a route -- look
          exactly like a broken server rule. */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

export default AppRoutes
