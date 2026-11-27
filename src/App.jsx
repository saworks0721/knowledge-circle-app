import './App.css'
import Bi from './Bi.jsx'
import GroupPage from './GroupPage.jsx'
import HomePage from './HomePage.jsx'
import JoinPage from './JoinPage.jsx'
import Layout from './Layout.jsx'
import LoginPage from './LoginPage.jsx'
import { useLocation } from './navigation.jsx'
import { useAuth } from './useAuth.js'

function App() {
  const { loading, user } = useAuth()
  const { pathname } = useLocation()

  if (loading) return <p className="loading"><Bi ja="読み込み中…" en="Loading…" /></p>
  if (!user) return <LoginPage />

  const groupMatch = pathname.match(/^\/groups\/([0-9a-f-]{36})$/i)
  let page = <HomePage />
  if (pathname === '/join') page = <JoinPage />
  else if (groupMatch) page = <GroupPage key={groupMatch[1]} groupId={groupMatch[1]} />

  return <Layout user={user}>{page}</Layout>
}

export default App
