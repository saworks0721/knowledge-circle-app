// Cosmos DB へのアクセスをまとめたモジュール。
// コンテナー items はグループ ID（/groupId）で区切って保存する（ルール3）。
// グループ内のデータを読む処理は、必ず groupId を指定して1つの区切りの中だけを読む。
const { CosmosClient } = require('@azure/cosmos')

const DATABASE_ID = 'knowledgecircle'
const CONTAINER_ID = 'items'
let containerPromise

function container() {
  if (!containerPromise) {
    const conn = process.env.COSMOS_CONNECTION_STRING
    if (!conn) throw new Error('COSMOS_CONNECTION_STRING が設定されていません')
    const client = new CosmosClient(conn)
    containerPromise = (async () => {
      const { database } = await client.databases.createIfNotExists({ id: DATABASE_ID })
      const { container } = await database.containers.createIfNotExists({
        id: CONTAINER_ID,
        partitionKey: { paths: ['/groupId'] },
      })
      return container
    })().catch((e) => {
      containerPromise = undefined
      throw e
    })
  }
  return containerPromise
}

async function readItem(id, groupId) {
  const c = await container()
  try {
    const { resource } = await c.item(id, groupId).read()
    return resource || null
  } catch (e) {
    if (e.code === 404) return null
    throw e
  }
}

async function queryInGroup(groupId, query, parameters) {
  const c = await container()
  const { resources } = await c.items
    .query({ query, parameters }, { partitionKey: groupId })
    .fetchAll()
  return resources
}

const repo = {
  async getGroup(groupId) {
    const g = await readItem(groupId, groupId)
    return g && g.type === 'group' ? g : null
  },

  async getMember(groupId, userId) {
    const m = await readItem(`member:${userId}`, groupId)
    return m && m.type === 'member' ? m : null
  },

  // 自分が参加しているグループの一覧。区切りをまたぐ検索だが、条件に自分の userId を必ず含める。
  async listGroupsForUser(userId) {
    const c = await container()
    const { resources: members } = await c.items
      .query({
        query: "SELECT c.groupId, c.role FROM c WHERE c.type = 'member' AND c.userId = @u",
        parameters: [{ name: '@u', value: userId }],
      })
      .fetchAll()
    const groups = await Promise.all(
      members.map(async (m) => {
        const g = await repo.getGroup(m.groupId)
        return g && { id: g.id, name: g.name, description: g.description, role: m.role }
      }),
    )
    return groups.filter(Boolean).sort((a, b) => a.name.localeCompare(b.name, 'ja'))
  },

  async createGroup(group, ownerMember) {
    const c = await container()
    await c.items.create(group)
    await c.items.create(ownerMember)
  },

  async createItem(item) {
    const c = await container()
    await c.items.create(item)
  },

  async listMembers(groupId) {
    return queryInGroup(
      groupId,
      "SELECT c.userId, c.displayName, c.role, c.joinedAt FROM c WHERE c.type = 'member' ORDER BY c.joinedAt ASC",
      [],
    )
  },

  // 投稿の一覧と検索。q があればタイトルと本文から探す（大文字小文字は区別しない）。
  async listPosts(groupId, { q = '', limit = 50 } = {}) {
    const n = Math.min(Math.max(Number.parseInt(limit, 10) || 50, 1), 100)
    const base = "SELECT c.id, c.title, c.body, c.authorName, c.createdAt FROM c WHERE c.type = 'post'"
    if (q) {
      return queryInGroup(
        groupId,
        `${base} AND (CONTAINS(c.title, @q, true) OR CONTAINS(c.body, @q, true)) ORDER BY c.createdAt DESC OFFSET 0 LIMIT ${n}`,
        [{ name: '@q', value: q }],
      )
    }
    return queryInGroup(groupId, `${base} ORDER BY c.createdAt DESC OFFSET 0 LIMIT ${n}`, [])
  },

  async getInvite(groupId, tokenHash) {
    const c = await container()
    try {
      const { resource, etag } = await c.item(`invite:${tokenHash}`, groupId).read()
      return resource && resource.type === 'invite' ? { invite: resource, etag } : null
    } catch (e) {
      if (e.code === 404) return null
      throw e
    }
  },

  // 招待を「使用済み」にする。同時に2人が使おうとしても、1人だけが成功する（etag で確認）。
  async markInviteUsed(invite, etag, userId) {
    const c = await container()
    const updated = { ...invite, usedBy: userId, usedAt: new Date().toISOString() }
    try {
      await c.item(invite.id, invite.groupId).replace(updated, {
        accessCondition: { type: 'IfMatch', condition: etag },
      })
      return true
    } catch (e) {
      if (e.code === 412) return false
      throw e
    }
  },
}

module.exports = repo
