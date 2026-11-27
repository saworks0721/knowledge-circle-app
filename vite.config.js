import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// ローカル開発用：Azure Static Web Apps のログイン機能（/.auth/*）のまねをする。
// 本番（Azure）ではこのコードは使われず、Azure 自身が /.auth/* を処理する。
// 漏えい防止を手元で試せるように、仮の利用者を2人用意する。
//   Microsoft ボタン → 利用者A、GitHub ボタン → 利用者B
const DEV_USERS = {
  aad: { identityProvider: 'aad', userId: 'dev-user-a', userDetails: 'user-a@example.com' },
  github: { identityProvider: 'github', userId: 'dev-user-b', userDetails: 'user-b' },
}
const COOKIE = 'dev_auth_provider'

function principalFrom(req) {
  const provider = (req.headers.cookie || '').match(new RegExp(`${COOKIE}=(\\w+)`))?.[1]
  const u = DEV_USERS[provider]
  return u ? { ...u, userRoles: ['anonymous', 'authenticated'] } : null
}

function devAuth() {
  return {
    name: 'dev-auth',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url, 'http://localhost')
        const redirect = (cookie, to = '/') => {
          res.statusCode = 302
          res.setHeader('Set-Cookie', cookie)
          res.setHeader('Location', to.startsWith('/') && !to.startsWith('//') ? to : '/')
          res.end()
        }
        const login = url.pathname.match(/^\/\.auth\/login\/(aad|github)$/)
        if (login) {
          return redirect(`${COOKIE}=${login[1]}; Path=/`, url.searchParams.get('post_login_redirect_uri') || '/')
        }
        if (url.pathname === '/.auth/logout') return redirect(`${COOKIE}=; Path=/; Max-Age=0`)
        if (url.pathname === '/.auth/me') {
          res.setHeader('Content-Type', 'application/json')
          return res.end(JSON.stringify({ clientPrincipal: principalFrom(req) }))
        }
        if (url.pathname.startsWith('/api/')) {
          // Azure と同じく、ブラウザーから送られた同名のヘッダーは捨ててから付け直す
          delete req.headers['x-ms-client-principal']
          const p = principalFrom(req)
          if (!p) {
            res.statusCode = 401
            return res.end()
          }
          req.headers['x-ms-client-principal'] = Buffer.from(JSON.stringify(p)).toString('base64')
        }
        next()
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), devAuth()],
  server: {
    // API はローカルの Azure Functions（func start、ポート 7071）に転送する
    proxy: { '/api': 'http://localhost:7071' },
  },
})
