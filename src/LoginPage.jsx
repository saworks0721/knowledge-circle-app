import Bi from './Bi.jsx'

function LoginPage() {
  // 招待リンクから来た場合も、サインイン後に同じページへ戻す
  const back = encodeURIComponent(window.location.pathname + window.location.search)
  return (
    <main className="page login">
      <h1>Knowledge Circle</h1>
      <p className="lead">
        組織の外のつながりで、経験と知恵を共有する招待制の場所。
      </p>
      <p className="lead-en" lang="en">
        An invite-only space for sharing experience and wisdom with the people
        you know beyond your organization.
      </p>

      <div className="login-buttons">
        <a className="button" href={`/.auth/login/aad?post_login_redirect_uri=${back}`}>
          <Bi ja="Microsoft アカウントでサインイン" en="Sign in with a Microsoft account" />
        </a>
        <a className="button" href={`/.auth/login/github?post_login_redirect_uri=${back}`}>
          <Bi ja="GitHub アカウントでサインイン" en="Sign in with a GitHub account" />
        </a>
      </div>

      <p className="notice">
        <Bi
          ja="個人のアカウントでサインインしてください。会社のアカウントは使わないでください。"
          en="Please sign in with a personal account. Do not use a work account."
        />
      </p>
      <p className="hint">
        <Bi
          ja="Gmail をお使いの方は、Gmail アドレスで Microsoft アカウントを無料で作成できます。"
          en="If you use Gmail, you can create a free Microsoft account with your Gmail address."
        />
      </p>
      <p className="footnote"><Bi ja="招待された方だけが利用できます。" en="Only invited members can use this app." /></p>
    </main>
  )
}

export default LoginPage
