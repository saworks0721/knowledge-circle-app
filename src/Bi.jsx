// 日本語の下に英語を小さく表示する部品
// Shows Japanese text with the English translation below it.
function Bi({ ja, en }) {
  return (
    <span className="bi">
      <span className="bi-ja">{ja}</span>
      <span className="bi-en" lang="en">
        {en}
      </span>
    </span>
  )
}

export default Bi
