import { useEffect, useState } from 'react'
import Bi from './Bi.jsx'
import { api } from './api.js'
import { Link, navigate } from './navigation.jsx'

function HomePage() {
  const [groups, setGroups] = useState(null)
  const [error, setError] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    api('/groups')
      .then((d) => setGroups(d.groups))
      .catch((e) => setError(e.message))
  }, [])

  async function createGroup(e) {
    e.preventDefault()
    setCreating(true)
    setError('')
    try {
      const { group } = await api('/groups', { method: 'POST', body: { name, description } })
      navigate(`/groups/${group.id}`)
    } catch (err) {
      setError(err.message)
      setCreating(false)
    }
  }

  return (
    <>
      <h1><Bi ja="あなたのグループ" en="Your groups" /></h1>
      {error && <p className="error">{error}</p>}
      {groups === null && !error && <p className="muted"><Bi ja="読み込み中…" en="Loading…" /></p>}
      {groups && groups.length === 0 && (
        <p className="muted">
          <Bi
            ja="まだどのグループにも参加していません。グループを作るか、招待リンクから参加してください。"
            en="You have not joined any groups yet. Create a group, or join one from an invitation link."
          />
        </p>
      )}
      {groups && groups.length > 0 && (
        <ul className="group-list">
          {groups.map((g) => (
            <li key={g.id}>
              <Link to={`/groups/${g.id}`} className="group-card">
                <span className="group-name">{g.name}</span>
                {g.role === 'owner' && <span className="badge">管理者 / Owner</span>}
                {g.description && <span className="group-desc">{g.description}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}

      <section className="panel">
        <h2><Bi ja="グループを作る" en="Create a group" /></h2>
        <form onSubmit={createGroup} className="form">
          <label>
            <Bi ja="グループ名" en="Group name" />
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required />
          </label>
          <label>
            <Bi ja="説明（任意）" en="Description (optional)" />
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={300}
              placeholder="例：2020年ごろ一緒に働いた PMO チームの元メンバー / e.g. Former members of our PMO team (around 2020)"
            />
          </label>
          <button type="submit" className="primary" disabled={creating}>
            {creating ? <Bi ja="作成中…" en="Creating…" /> : <Bi ja="作成する" en="Create" />}
          </button>
        </form>
      </section>
    </>
  )
}

export default HomePage
