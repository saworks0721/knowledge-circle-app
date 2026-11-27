// API の呼び出し。エラー時は、サーバーが返したメッセージを使って例外を投げる。
export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  if (res.status === 401) {
    window.location.reload()
    throw new Error('サインインが必要です。\nPlease sign in.')
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `エラーが発生しました（${res.status}）\nAn error occurred (${res.status}).`)
  return data
}
