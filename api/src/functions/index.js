// API の入口。すべての API はサインイン済みの利用者だけが呼べる。
const { app } = require('@azure/functions')
const { handler } = require('../lib/http')
const { makeHandlers } = require('../handlers')
const repo = require('../lib/repo')
const { chat } = require('../lib/openai')

const h = makeHandlers({ repo, chat })

app.http('groups', { route: 'groups', methods: ['GET', 'POST'], authLevel: 'anonymous',
  handler: handler((ctx) => (ctx.request.method === 'POST' ? h.createGroup(ctx) : h.listGroups(ctx))) })

app.http('group', { route: 'groups/{groupId}', methods: ['GET'], authLevel: 'anonymous',
  handler: handler(h.getGroup) })

app.http('posts', { route: 'groups/{groupId}/posts', methods: ['GET', 'POST'], authLevel: 'anonymous',
  handler: handler((ctx) => (ctx.request.method === 'POST' ? h.createPost(ctx) : h.listPosts(ctx))) })

app.http('invites', { route: 'groups/{groupId}/invites', methods: ['POST'], authLevel: 'anonymous',
  handler: handler(h.createInvite) })

app.http('acceptInvite', { route: 'invites/accept', methods: ['POST'], authLevel: 'anonymous',
  handler: handler(h.acceptInvite) })

app.http('advice', { route: 'groups/{groupId}/advice', methods: ['POST'], authLevel: 'anonymous',
  handler: handler(h.advice) })
