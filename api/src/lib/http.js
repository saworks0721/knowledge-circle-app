class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

const json = (status, body) => ({ status, jsonBody: body })

// 各 API の共通処理：サインイン確認、エラー処理。
// 想定外のエラーは中身を利用者に返さず、ログにだけ残す。
function handler(fn, { requireAuth = true } = {}) {
  return async (request, context) => {
    try {
      const { getUser } = require('./auth')
      const user = getUser(request)
      if (requireAuth && !user) throw new HttpError(401, 'サインインしてください。\nPlease sign in.')
      return await fn({ request, context, user })
    } catch (err) {
      if (err instanceof HttpError) return json(err.status, { error: err.message })
      context.error(err)
      return json(500, { error: 'サーバーでエラーが発生しました。時間をおいてもう一度お試しください。\nA server error occurred. Please try again later.' })
    }
  }
}

async function readJson(request) {
  try {
    return (await request.json()) || {}
  } catch {
    throw new HttpError(400, 'リクエストの形式が正しくありません。\nThe request format is not valid.')
  }
}

// 文字列の入力チェック。前後の空白を除き、必須・最大文字数を確認する。
function text(value, { label, labelEn = label, max, required = true }) {
  const capEn = labelEn.charAt(0).toUpperCase() + labelEn.slice(1)
  const s = typeof value === 'string' ? value.trim() : ''
  if (required && !s) throw new HttpError(400, `${label}を入力してください。\nPlease enter ${labelEn}.`)
  if (s.length > max) throw new HttpError(400, `${label}は${max}文字以内にしてください。\n${capEn} must be ${max} characters or fewer.`)
  return s
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
function groupIdParam(request) {
  const id = request.params.groupId
  // 形式が不正な ID は、存在しないグループと同じ扱いにする
  if (!id || !UUID.test(id)) throw new HttpError(404, 'グループが見つかりません。\nGroup not found.')
  return id
}

module.exports = { HttpError, json, handler, readJson, text, groupIdParam }
