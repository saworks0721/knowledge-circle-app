// Azure OpenAI の Chat Completions を呼び出す。キーは環境変数（アプリケーション設定）から読む（ルール5）。
async function chat(messages) {
  const endpoint = process.env.AZURE_OPENAI_ENDPOINT
  const key = process.env.AZURE_OPENAI_API_KEY
  const deployment = process.env.AZURE_OPENAI_DEPLOYMENT
  const apiVersion = process.env.AZURE_OPENAI_API_VERSION || '2024-10-21'
  if (!endpoint || !key || !deployment) throw new Error('Azure OpenAI の設定がありません')

  const url = `${endpoint.replace(/\/+$/, '')}/openai/deployments/${encodeURIComponent(deployment)}/chat/completions?api-version=${apiVersion}`
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'api-key': key },
    body: JSON.stringify({ messages }),
    signal: AbortSignal.timeout(60000),
  })
  if (!res.ok) {
    const detail = await res.text().catch(() => '')
    throw new Error(`Azure OpenAI error ${res.status}: ${detail.slice(0, 500)}`)
  }
  const data = await res.json()
  return data?.choices?.[0]?.message?.content?.trim() || ''
}

module.exports = { chat }
