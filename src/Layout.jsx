import Bi from './Bi.jsx'
import { Link } from './navigation.jsx'

function Layout({ user, children }) {
  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand">
          Knowledge Circle
        </Link>
        <span className="account">
          <span className="user-name">{user.name}</span>
          <a href="/.auth/logout?post_logout_redirect_uri=/"><Bi ja="サインアウト" en="Sign out" /></a>
        </span>
      </header>
      <main className="page wide">{children}</main>
    </>
  )
}

export default Layout
