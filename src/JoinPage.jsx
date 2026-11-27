import { useEffect, useRef, useState } from 'react'
import Bi from './Bi.jsx'
import { api } from './api.js'
import { Link, navigate } from './navigation.jsx'

function JoinPage() {
  const [error, setError] = useState('')
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    const params = new URLSearchParams(window.location.search)
    api('/invites/accept', {
      method: 'POST',
      body: { groupId: params.get('g') || '', token: params.get('t') || '' },
    })
      .then(({ groupId }) => navigate(`/groups/${groupId}`))
      .catch((e) => setError(e.message))
  }, [])

  return (
    <>
      <h1><Bi ja="グループに参加" en="Join a group" /></h1>
      {error ? (
        <>
          <p className="error">{error}</p>
          <Link to="/"><Bi ja="トップに戻る" en="Back to home" /></Link>
        </>
      ) : (
        <p className="muted"><Bi ja="参加の手続きをしています…" en="Joining the group…" /></p>
      )}
    </>
  )
}

export default JoinPage
