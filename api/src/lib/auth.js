// サインイン中の利用者を、Azure Static Web Apps が付けるヘッダーから取得する。
// ブラウザーから送られた ID は使わない（セキュリティ方針 ルール2）。
function getUser(request) {
  const header = request.headers.get('x-ms-client-principal')
  if (!header) return null
  try {
    const p = JSON.parse(Buffer.from(header, 'base64').toString('utf8'))
    if (!p || !p.userId || !Array.isArray(p.userRoles) || !p.userRoles.includes('authenticated')) {
      return null
    }
    // メールアドレス全体をほかのメンバーに見せないよう、表示名は @ の前だけにする
    const name = String(p.userDetails || '').split('@')[0] || '名前未設定'
    return { userId: String(p.userId), name }
  } catch {
    return null
  }
}

module.exports = { getUser }
