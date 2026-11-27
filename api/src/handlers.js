// API の処理本体。データベースと AI は引数で受け取るので、テストでは差し替えられる。
const crypto = require('node:crypto')
const { HttpError, json, readJson, text, groupIdParam } = require('./lib/http')
const { requireMember } = require('./lib/access')
const { buildMessages, citedPosts } = require('./lib/advice')

const INVITE_DAYS = 7
const hashToken = (t) => crypto.createHash('sha256').update(t).digest('hex')

function makeHandlers({ repo, chat, now = () => new Date() }) {
  return {
    // GET /api/groups … 自分が参加しているグループの一覧
    async listGroups({ user }) {
      return json(200, { groups: await repo.listGroupsForUser(user.userId) })
    },

    // POST /api/groups … グループを作成し、作成者を管理者として登録する
    async createGroup({ request, user }) {
      const body = await readJson(request)
      const name = text(body.name, { label: 'グループ名', labelEn: 'a group name', max: 60 })
      const description = text(body.description, { label: '説明', labelEn: 'a description', max: 300, required: false })
      const groupId = crypto.randomUUID()
      const at = now().toISOString()
      await repo.createGroup(
        { id: groupId, groupId, type: 'group', name, description, ownerId: user.userId, createdAt: at },
        {
          id: `member:${user.userId}`,
          groupId,
          type: 'member',
          userId: user.userId,
          displayName: user.name,
          role: 'owner',
          joinedAt: at,
        },
      )
      return json(201, { group: { id: groupId, name, description, role: 'owner' } })
    },

    // GET /api/groups/{groupId} … グループの情報とメンバー（メンバーだけが見られる）
    async getGroup({ request, user }) {
      const groupId = groupIdParam(request)
      const me = await requireMember(repo, groupId, user)
      const group = await repo.getGroup(groupId)
      if (!group) throw new HttpError(404, 'グループが見つかりません。\nGroup not found.')
      const members = await repo.listMembers(groupId)
      return json(200, {
        group: { id: group.id, name: group.name, description: group.description, role: me.role },
        members: members.map((m) => ({ name: m.displayName, role: m.role })),
      })
    },

    // GET /api/groups/{groupId}/posts?q= … 投稿の一覧と検索（メンバーだけ）
    async listPosts({ request, user }) {
      const groupId = groupIdParam(request)
      await requireMember(repo, groupId, user)
      const q = text(request.query.get('q') || '', { label: '検索語', labelEn: 'a search term', max: 100, required: false })
      return json(200, { posts: await repo.listPosts(groupId, { q }) })
    },

    // POST /api/groups/{groupId}/posts … 投稿する（メンバーだけ）
    async createPost({ request, user }) {
      const groupId = groupIdParam(request)
      await requireMember(repo, groupId, user)
      const body = await readJson(request)
      const post = {
        id: crypto.randomUUID(),
        groupId,
        type: 'post',
        title: text(body.title, { label: 'タイトル', labelEn: 'a title', max: 120 }),
        body: text(body.body, { label: '本文', labelEn: 'the body text', max: 5000 }),
        authorId: user.userId,
        authorName: user.name,
        createdAt: now().toISOString(),
      }
      await repo.createItem(post)
      const { groupId: _g, type: _t, authorId: _a, ...publicPost } = post
      return json(201, { post: publicPost })
    },

    // POST /api/groups/{groupId}/invites … 招待リンクを発行する（グループの管理者だけ）
    async createInvite({ request, user }) {
      const groupId = groupIdParam(request)
      const me = await requireMember(repo, groupId, user)
      if (me.role !== 'owner') throw new HttpError(403, '招待リンクを発行できるのはグループの管理者だけです。\nOnly the group owner can create invitation links.')
      // 推測できない長いランダム文字列（ルール6）。データベースにはハッシュ値だけを保存する。
      const token = crypto.randomBytes(32).toString('base64url')
      const expiresAt = new Date(now().getTime() + INVITE_DAYS * 24 * 60 * 60 * 1000).toISOString()
      await repo.createItem({
        id: `invite:${hashToken(token)}`,
        groupId,
        type: 'invite',
        createdBy: user.userId,
        createdAt: now().toISOString(),
        expiresAt,
        usedBy: null,
        usedAt: null,
      })
      return json(201, { invite: { groupId, token, expiresAt } })
    },

    // POST /api/invites/accept … 招待リンクでグループに参加する
    async acceptInvite({ request, user }) {
      const body = await readJson(request)
      const groupId = typeof body.groupId === 'string' ? body.groupId : ''
      const token = typeof body.token === 'string' ? body.token : ''
      const invalid = new HttpError(400, 'この招待リンクは無効か、有効期限が切れています。招待した人に新しいリンクを依頼してください。\nThis invitation link is not valid or has expired. Please ask the person who invited you for a new link.')
      if (!/^[0-9a-f-]{36}$/i.test(groupId) || !/^[A-Za-z0-9_-]{20,100}$/.test(token)) throw invalid

      const found = await repo.getInvite(groupId, hashToken(token))
      if (!found) throw invalid
      const group = await repo.getGroup(groupId)
      if (!group) throw invalid

      // すでにメンバーなら、招待を消費せずにそのまま案内する
      if (await repo.getMember(groupId, user.userId)) return json(200, { groupId, alreadyMember: true })

      const { invite, etag } = found
      if (invite.usedBy || new Date(invite.expiresAt) <= now()) throw invalid
      // 1回使ったら無効にする（ルール6）
      if (!(await repo.markInviteUsed(invite, etag, user.userId))) throw invalid

      await repo.createItem({
        id: `member:${user.userId}`,
        groupId,
        type: 'member',
        userId: user.userId,
        displayName: user.name,
        role: 'member',
        joinedAt: now().toISOString(),
      })
      return json(200, { groupId, alreadyMember: false })
    },

    // POST /api/groups/{groupId}/advice … 投稿をもとに AI が「自分の場合」の助言を返す（メンバーだけ）
    async advice({ request, user }) {
      const groupId = groupIdParam(request)
      await requireMember(repo, groupId, user)
      const body = await readJson(request)
      const situation = text(body.situation, { label: 'あなたの状況', labelEn: 'your situation', max: 2000 })
      const posts = await repo.listPosts(groupId, { limit: 30 })
      const { messages, used } = buildMessages(situation, posts)
      const answer = await chat(messages)
      return json(200, { advice: answer, sources: citedPosts(answer, used) })
    },
  }
}

module.exports = { makeHandlers, hashToken }
