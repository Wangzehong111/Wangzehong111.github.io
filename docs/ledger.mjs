// Shared by the static homepage and the filtered/paged list.
export const escapeHtml = value => String(value)
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

export function articleList(posts, showYears = spansYears(posts)) {
  let year;
  return posts.map((post, index) => {
    const y = post.date.slice(0, 4);
    const heading = !showYears || year === y ? '' : '<h3 class="ledger-year">' + escapeHtml(y) + '</h3>';
    year = y;
    return articleRow(post, index, heading);
  }).join('\n') || '<li class="ledger-empty">暂无文章</li>';
}

export function spansYears(posts) {
  return posts.length > 1 && posts[0].date.slice(0, 4) !== posts.at(-1).date.slice(0, 4);
}

function articleRow(post, index, heading) {
  const title = escapeHtml(post.title);
  const date = escapeHtml(post.date);
  return `<li class="ledger-item">${heading}
    <a class="ledger-link" href="/posts/${escapeHtml(post.slug)}/">
      <time datetime="${date}" aria-label="${date}">${Number(date.slice(5, 7))} 月 ${Number(date.slice(8, 10))} 日</time>
      <span class="ledger-title">${title}</span>
    </a>
    <button hidden class="dial-post" type="button" data-pair-slot="${index}" data-shortcut="${index + 1}" title="拨号阅读《${title}》">
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round">
        <path d="M4 3h4l2 5-2.6 2.4a16 16 0 0 0 6.2 6.2L16 14l5 2v4c0 1-1 1.5-2 1.4C10.4 20.4 3.6 13.6 2.6 5 2.5 4 3 3 4 3Z"/>
      </svg>
      <span>${index + 1}</span>
    </button>
  </li>`;
}
