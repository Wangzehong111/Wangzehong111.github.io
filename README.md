# 博客

零依赖静态博客，`posts/*.md` 编译成 `docs/`，由 GitHub Pages 托管在 https://wangzehong111.github.io/ 。

## 写文章

在 `posts/` 新建 `YYYY-MM-DD-slug.md`：

```md
---
title: 标题
date: 2026-12-26
summary: 列表里显示的一句话摘要
tags: 随笔, 笔记
---

正文……
```

然后：

```bash
node build.mjs
git add -A && git commit -m "new post" && git push
```

## 改配置

`site.json` 里改站点标题、作者、简介和导航。`about.md` 是「关于」页。

## 目录

- `posts/` — 文章源文件（Markdown）
- `assets/` — 静态资源（CSS、图片），会原样复制到 `docs/`
- `docs/` — 构建产物，不要手改
- `build.mjs` — 生成器
