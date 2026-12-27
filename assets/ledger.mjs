// Shared by the static homepage and the filtered/paged list.
export const escapeHtml = value => String(value)
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

export function articleRow(post, index) {
  const figure = post.tags?.includes('笔记') ? 'journal' : 'terminal';
  const title = escapeHtml(post.title);
  const date = escapeHtml(post.date);
  const tags = (post.tags || []).map(tag => `<span class="ledger-tag">${escapeHtml(tag)}</span>`).join('');
  return `<li class="ledger-item">
    <a class="ledger-link" href="/posts/${escapeHtml(post.slug)}/">
      <svg class="entry-figure" aria-hidden="true"><use href="#${figure}"/></svg>
      <div class="entry-text">
        <div class="ledger-meta">
          <time datetime="${date}">${date.replaceAll('-', '.')}</time>
          <span>${post.readingTime || 1} 分钟阅读</span>
          ${tags}
        </div>
        <h2 class="ledger-title">${title}</h2>
        ${post.summary ? `<p class="ledger-summary">${escapeHtml(post.summary)}</p>` : ''}
      </div>
    </a>
    <button hidden class="dial-post" type="button" data-pair-slot="${index}" aria-keyshortcuts="${index + 1}" title="按 ${index + 1} 拨号阅读《${title}》">
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round">
        <path d="M4 3h4l2 5-2.6 2.4a16 16 0 0 0 6.2 6.2L16 14l5 2v4c0 1-1 1.5-2 1.4C10.4 20.4 3.6 13.6 2.6 5 2.5 4 3 3 4 3Z"/>
      </svg>
      <span>${index + 1}</span>
    </button>
  </li>`;
}
