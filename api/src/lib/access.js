const { HttpError } = require('./http')

// グループのメンバーかどうかをサーバー側で確認する（ルール2）。
// メンバーでない場合は、グループの存在自体を知らせないため 404 を返す。
async function requireMember(repo, groupId, user) {
  const member = await repo.getMember(groupId, user.userId)
  if (!member) throw new HttpError(404, 'グループが見つかりません。\nGroup not found.')
  return member
}

module.exports = { requireMember }
