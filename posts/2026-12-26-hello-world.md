---
title: 博客文章的发布流程
date: 2026-12-26
summary: 从 Markdown 排版到生成静态页面，记录一篇文章的发布步骤。
tags: 随笔
---

这个博客的每篇文章都是一个 Markdown 文件。写完后，运行一次构建脚本，就能生成文章页、首页列表和 RSS 订阅源。

## 这里能放什么

- 一段普通的文字
- **加粗**、*斜体*、`行内代码`
- [链接](https://pages.github.com/)

> 引用也支持。

```js
console.log('hello, blog');
```

## 怎么发新文章

在 `posts/` 里新建一个 `YYYY-MM-DD-slug.md`，然后跑一下 `node build.mjs`，推上去就好了。
