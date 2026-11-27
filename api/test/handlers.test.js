// 漏えい防止（US-06）と招待（US-02）の動作確認。データベースはメモリー上の仮のものを使う。
const test = require('node:test')
const assert = require('node:assert/strict')
const { makeHandlers } = require('../src/handlers')
const { handler } = require('../src/lib/http')

function fakeRepo() {
  const items = new Map() // key: groupId|id
  const k = (g, id) => `${g}|${id}`
  const all = () => [...items.values()]
  return {
    items,
    async getGroup(g) { const x = items.get(k(g, g)); return x && x.type === 'group' ? x : null },
    async getMember(g, u) { return items.get(k(g, `member:${u}`)) || null },
    async listGroupsForUser(u) {
      return all().filter((x) => x.type === 'member' && x.userId === u)
        .map((m) => { const g = items.get(k(m.groupId, m.groupId)); return { id: g.id, name: g.name, role: m.role } })
    },
    async createGroup(g, m) { items.set(k(g.groupId, g.id), g); items.set(k(m.groupId, m.id), m) },
    async createItem(x) {
      if (items.has(k(x.groupId, x.id))) { const e = new Error('conflict'); e.code = 409; throw e }
      items.set(k(x.groupId, x.id), { ...x, _etag: '1' })
    },
    async listMembers(g) { return all().filter((x) => x.groupId === g && x.type === 'member') },
    async listPosts(g, { q = '' } = {}) {
      return all().filter((x) => x.groupId === g && x.type === 'post' &&
        (!q || (x.title + x.body).toLowerCase().includes(q.toLowerCase())))
    },
    async getInvite(g, h) { const x = items.get(k(g, `invite:${h}`)); return x ? { invite: x, etag: x._etag } : null },
    async markInviteUsed(inv, etag, u) {
      const cur = items.get(k(inv.groupId, inv.id))
      if (cur._etag !== etag) return false
      items.set(k(inv.groupId, inv.id), { ...cur, usedBy: u, _etag: String(Number(etag) + 1) })
      return true
    },
  }
}

const req = ({ method = 'GET', params = {}, query = {}, body, principal } = {}) => ({
  method, params,
  query: new URLSearchParams(query),
  headers: new Map(principal ? [['x-ms-client-principal', Buffer.from(JSON.stringify(principal)).toString('base64')]] : []),
  json: async () => body,
})
const A = { userId: 'user-a', userDetails: 'a@example.com', userRoles: ['anonymous', 'authenticated'] }
const B = { userId: 'user-b', userDetails: 'b@example.com', userRoles: ['anonymous', 'authenticated'] }
const ctx = { error: () => {} }

function setup({ answer = 'まず [1] を参考に。' } = {}) {
  const repo = fakeRepo()
  let sentToAi = null
  let clock = new Date('2026-11-22T00:00:00Z')
  const h = makeHandlers({ repo, chat: async (m) => { sentToAi = m; return answer }, now: () => clock })
  const call = (name, r) => handler(h[name])(req(r), ctx)
  return { repo, call, aiInput: () => sentToAi, setClock: (d) => { clock = d } }
}

async function twoGroups(call) {
  const ga = (await call('createGroup', { method: 'POST', principal: A, body: { name: 'グループA' } })).jsonBody.group.id
  const gb = (await call('createGroup', { method: 'POST', principal: B, body: { name: 'グループB' } })).jsonBody.group.id
  await call('createPost', { method: 'POST', principal: A, params: { groupId: ga }, body: { title: 'A の投稿', body: '転職の面接で聞かれたこと' } })
  await call('createPost', { method: 'POST', principal: B, params: { groupId: gb }, body: { title: 'B の秘密', body: 'ひみつのキーワード ZEBRA' } })
  return { ga, gb }
}

test('サインインしていないと API は 401', async () => {
  const { call } = setup()
  assert.equal((await call('listGroups', {})).status, 401)
  assert.equal((await call('listGroups', { principal: { userId: 'x', userRoles: ['anonymous'] } })).status, 401)
})

test('A のグループ一覧に B のグループは出ない', async () => {
  const { call } = setup()
  await twoGroups(call)
  const names = (await call('listGroups', { principal: A })).jsonBody.groups.map((g) => g.name)
  assert.deepEqual(names, ['グループA'])
})

test('A は B のグループの情報・投稿・検索・投稿作成・招待・AI のすべてで 404', async () => {
  const { call, repo } = setup()
  const { gb } = await twoGroups(call)
  const p = { principal: A, params: { groupId: gb } }
  assert.equal((await call('getGroup', p)).status, 404)
  assert.equal((await call('listPosts', p)).status, 404)
  assert.equal((await call('listPosts', { ...p, query: { q: 'ZEBRA' } })).status, 404)
  assert.equal((await call('createPost', { ...p, method: 'POST', body: { title: 't', body: 'b' } })).status, 404)
  assert.equal((await call('createInvite', { ...p, method: 'POST' })).status, 404)
  assert.equal((await call('advice', { ...p, method: 'POST', body: { situation: 'ZEBRA について' } })).status, 404)
  assert.equal([...repo.items.values()].filter((x) => x.groupId === gb && x.type === 'post').length, 1)
})

test('A が自分のグループで B の語句を検索しても 0 件', async () => {
  const { call } = setup()
  const { ga } = await twoGroups(call)
  const r = await call('listPosts', { principal: A, params: { groupId: ga }, query: { q: 'ZEBRA' } })
  assert.equal(r.status, 200)
  assert.equal(r.jsonBody.posts.length, 0)
})

test('AI に渡るのは自分のグループの投稿だけ', async () => {
  const { call, aiInput } = setup()
  const { ga } = await twoGroups(call)
  const r = await call('advice', { method: 'POST', principal: A, params: { groupId: ga }, body: { situation: 'ZEBRA を教えて' } })
  assert.equal(r.status, 200)
  const sent = JSON.stringify(aiInput())
  assert.ok(sent.includes('A の投稿'))
  assert.ok(!sent.includes('B の秘密'))
  assert.deepEqual(r.jsonBody.sources.map((s) => s.title), ['A の投稿'])
})

test('招待：管理者だけが発行でき、1回使うと無効になる', async () => {
  const { call } = setup()
  const { ga } = await twoGroups(call)
  const C = { userId: 'user-c', userDetails: 'c@example.com', userRoles: ['authenticated'] }
  const inv = (await call('createInvite', { method: 'POST', principal: A, params: { groupId: ga } })).jsonBody.invite
  assert.ok(inv.token.length >= 40)

  const ok = await call('acceptInvite', { method: 'POST', principal: B, body: { groupId: ga, token: inv.token } })
  assert.equal(ok.status, 200)
  assert.equal((await call('listPosts', { principal: B, params: { groupId: ga } })).status, 200)
  // 参加したメンバー（管理者ではない）は招待リンクを発行できない
  assert.equal((await call('createInvite', { method: 'POST', principal: B, params: { groupId: ga } })).status, 403)
  // 使用済みのリンクは別の人には使えない
  assert.equal((await call('acceptInvite', { method: 'POST', principal: C, body: { groupId: ga, token: inv.token } })).status, 400)
})

test('招待：期限切れ・別グループ・でたらめなトークンは無効', async () => {
  const { call, setClock } = setup()
  const { ga, gb } = await twoGroups(call)
  const C = { userId: 'user-c', userDetails: 'c', userRoles: ['authenticated'] }
  const inv = (await call('createInvite', { method: 'POST', principal: A, params: { groupId: ga } })).jsonBody.invite
  assert.equal((await call('acceptInvite', { method: 'POST', principal: C, body: { groupId: gb, token: inv.token } })).status, 400)
  assert.equal((await call('acceptInvite', { method: 'POST', principal: C, body: { groupId: ga, token: 'x'.repeat(43) } })).status, 400)
  setClock(new Date('2026-11-30T00:00:00Z'))
  assert.equal((await call('acceptInvite', { method: 'POST', principal: C, body: { groupId: ga, token: inv.token } })).status, 400)
})

test('入力チェック：空のタイトル、長すぎる本文、不正なグループ ID', async () => {
  const { call } = setup()
  const { ga } = await twoGroups(call)
  assert.equal((await call('createPost', { method: 'POST', principal: A, params: { groupId: ga }, body: { title: ' ', body: 'b' } })).status, 400)
  assert.equal((await call('createPost', { method: 'POST', principal: A, params: { groupId: ga }, body: { title: 't', body: 'x'.repeat(5001) } })).status, 400)
  assert.equal((await call('listPosts', { principal: A, params: { groupId: "' OR 1=1" } })).status, 404)
})
