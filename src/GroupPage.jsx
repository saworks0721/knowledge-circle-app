import { useCallback, useEffect, useState } from 'react'
import Bi from './Bi.jsx'
import { api } from './api.js'
import { Link } from './navigation.jsx'

const formatDate = (s) =>
  new Date(s).toLocaleString('ja-JP', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })

function GroupPage({ groupId }) {
  const [group, setGroup] = useState(null)
  const [members, setMembers] = useState([])
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    api(`/groups/${groupId}`)
      .then((d) => {
        setGroup(d.group)
        setMembers(d.members)
      })
      .catch((e) => setLoadError(e.message))
  }, [groupId])

  if (loadError)
    return (
      <>
        <p className="error">{loadError}</p>
        <Link to="/"><Bi ja="あなたのグループに戻る" en="Back to your groups" /></Link>
      </>
    )
  if (!group) return <p className="muted"><Bi ja="読み込み中…" en="Loading…" /></p>

  return (
    <>
      <p className="breadcrumb">
        <Link to="/">あなたのグループ / Your groups</Link> ／ {group.name}
      </p>
      <h1>{group.name}</h1>
      {group.description && <p className="lead-small">{group.description}</p>}
      <p className="muted small">
        <Bi
          ja={`メンバー ${members.length}人：${members.map((m) => m.name).join('、')}`}
          en={`${members.length} ${members.length === 1 ? 'member' : 'members'}: ${members.map((m) => m.name).join(', ')}`}
        />
      </p>

      {group.role === 'owner' && <InviteBox groupId={groupId} />}
      <AdviceBox groupId={groupId} />
      <Posts groupId={groupId} />
    </>
  )
}

function InviteBox({ groupId }) {
  const [link, setLink] = useState('')
  const [expiresAt, setExpiresAt] = useState('')
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  async function createInvite() {
    setError('')
    setCopied(false)
    try {
      const { invite } = await api(`/groups/${groupId}/invites`, { method: 'POST' })
      setLink(`${window.location.origin}/join?g=${invite.groupId}&t=${invite.token}`)
      setExpiresAt(invite.expiresAt)
    } catch (e) {
      setError(e.message)
    }
  }

  return (
    <section className="panel">
      <h2><Bi ja="メンバーを招待する" en="Invite members" /></h2>
      <p className="muted small">
        <Bi
          ja="招待リンクは1人につき1回だけ使えます。有効期限は7日間です。個人のメールアドレス宛てに送ってください。"
          en="Each invitation link can be used once, by one person, and expires in 7 days. Please send it to a personal email address."
        />
      </p>
      <button type="button" onClick={createInvite}>
        <Bi ja="招待リンクを発行する" en="Create an invitation link" />
      </button>
      {error && <p className="error">{error}</p>}
      {link && (
        <div className="invite-link">
          <input readOnly value={link} onFocus={(e) => e.target.select()} aria-label="招待リンク / Invitation link" />
          <button
            type="button"
            onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true))}
          >
            {copied ? <Bi ja="コピーしました" en="Copied" /> : <Bi ja="コピー" en="Copy" />}
          </button>
          <p className="muted small"><Bi ja={`有効期限：${formatDate(expiresAt)}`} en={`Expires: ${formatDate(expiresAt)}`} /></p>
        </div>
      )}
    </section>
  )
}

function AdviceBox({ groupId }) {
  const [situation, setSituation] = useState('')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function ask(e) {
    e.preventDefault()
    setLoading(true)
    setError('')
    setResult(null)
    try {
      setResult(await api(`/groups/${groupId}/advice`, { method: 'POST', body: { situation } }))
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="panel advice">
      <h2><Bi ja="AI に「自分の場合」を相談する" en="Ask AI about your own situation" /></h2>
      <p className="muted small">
        <Bi
          ja="このグループで共有された経験だけをもとに、AI があなたの状況に合わせて助言します。"
          en="AI gives advice for your situation, based only on the experiences shared in this group."
        />
      </p>
      <form onSubmit={ask} className="form">
        <label>
          <Bi ja="あなたの状況" en="Your situation" />
          <textarea
            value={situation}
            onChange={(e) => setSituation(e.target.value)}
            rows={4}
            maxLength={2000}
            required
            placeholder="例：来月から初めてプロジェクトマネージャーを任されます。最初の1か月で何をすべきか迷っています。&#10;e.g. I will be a project manager for the first time next month. I am not sure what to do in the first month."
          />
        </label>
        <button type="submit" className="primary" disabled={loading}>
          {loading ? <Bi ja="AI が考えています…" en="AI is thinking…" /> : <Bi ja="相談する" en="Ask" />}
        </button>
      </form>
      {error && <p className="error">{error}</p>}
      {result && (
        <div className="advice-result">
          <div className="advice-text">{result.advice}</div>
          {result.sources.length > 0 && (
            <div className="sources">
              <p className="small"><Bi ja="参考にした投稿" en="Posts used as sources" /></p>
              <ul>
                {result.sources.map((s) => (
                  <li key={s.id} className="small">
                    [{s.ref}] {s.title}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="muted small">
            <Bi
              ja="AI の回答は誤りを含むことがあります。最終的な判断はご自身で行ってください。"
              en="AI answers may contain mistakes. Please make the final decision yourself."
            />
          </p>
        </div>
      )}
    </section>
  )
}

function Posts({ groupId }) {
  const [posts, setPosts] = useState(null)
  const [query, setQuery] = useState('')
  const [activeQuery, setActiveQuery] = useState('')
  const [error, setError] = useState('')

  const load = useCallback(
    (q) => {
      setError('')
      api(`/groups/${groupId}/posts${q ? `?q=${encodeURIComponent(q)}` : ''}`)
        .then((d) => {
          setPosts(d.posts)
          setActiveQuery(q)
        })
        .catch((e) => setError(e.message))
    },
    [groupId],
  )

  useEffect(() => load(''), [load])

  return (
    <>
      <NewPost groupId={groupId} onPosted={() => { setQuery(''); load('') }} />

      <section className="posts">
        <div className="posts-header">
          <h2><Bi ja="共有された経験" en="Shared experiences" /></h2>
          <form
            className="search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault()
              load(query.trim())
            }}
          >
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="キーワードで検索 / Search by keyword"
              maxLength={100}
              aria-label="投稿を検索 / Search posts"
            />
            <button type="submit"><Bi ja="検索" en="Search" /></button>
            {activeQuery && (
              <button type="button" onClick={() => { setQuery(''); load('') }}>
                <Bi ja="クリア" en="Clear" />
              </button>
            )}
          </form>
        </div>
        {error && <p className="error">{error}</p>}
        {posts === null && !error && <p className="muted"><Bi ja="読み込み中…" en="Loading…" /></p>}
        {posts && activeQuery && (
          <p className="muted small">
            <Bi
              ja={`「${activeQuery}」の検索結果：${posts.length}件`}
              en={`${posts.length} ${posts.length === 1 ? 'result' : 'results'} for "${activeQuery}"`}
            />
          </p>
        )}
        {posts && posts.length === 0 && !activeQuery && (
          <p className="muted">
            <Bi ja="まだ投稿がありません。最初の経験を共有してみましょう。" en="No posts yet. Share the first experience." />
          </p>
        )}
        {posts &&
          posts.map((p) => (
            <article key={p.id} className="post">
              <h3>{p.title}</h3>
              <p className="muted small">
                {p.authorName}・{formatDate(p.createdAt)}
              </p>
              <div className="post-body">{p.body}</div>
            </article>
          ))}
      </section>
    </>
  )
}

function NewPost({ groupId, onPosted }) {
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function submit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      await api(`/groups/${groupId}/posts`, { method: 'POST', body: { title, body } })
      setTitle('')
      setBody('')
      onPosted()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="panel">
      <h2><Bi ja="経験を共有する" en="Share an experience" /></h2>
      <p className="notice">
        <Bi
          ja="前職・現職の機密情報や、個人が特定できる情報（氏名、連絡先など）は書かないでください。"
          en="Do not write confidential information from your current or past employers, or information that identifies a person (such as names or contact details)."
        />
      </p>
      <form onSubmit={submit} className="form">
        <label>
          <Bi ja="タイトル" en="Title" />
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required />
        </label>
        <label>
          <Bi ja="本文" en="Body" />
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={6} maxLength={5000} required />
        </label>
        {error && <p className="error">{error}</p>}
        <button type="submit" className="primary" disabled={saving}>
          {saving ? <Bi ja="投稿中…" en="Posting…" /> : <Bi ja="投稿する" en="Post" />}
        </button>
      </form>
    </section>
  )
}

export default GroupPage
