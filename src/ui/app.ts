/** 起動確認用の仮画面。編集・保存機能は未実装。 */
export function mountApp(root: HTMLElement): void {
  root.innerHTML = `
    <main class="shell">
      <h1>tenote</h1>
      <p>執筆過程を振り返るためのアプリ</p>
      <section aria-labelledby="status-title">
        <h2 id="status-title">開発中</h2>
        <p>現在は開発基盤のみです。文章の編集・保存・入力速度の表示はまだ利用できません。</p>
      </section>
    </main>`;
}
