---
title: 你好，MathRank 新站上线！
published: 2026-12-17
description: 欢迎来到全新的个人博客空间，记录数学、代码与生活点滴。
image: /assets/images/wallpaper/homepage-anniversary-blossoms.webp
tags: [建站, Astro, 随笔]
category: 随笔
pinned: true
draft: false
---

欢迎来到全新的 **MathRank** 个人主页！

这里基于 **Astro + Aemeath** 搭建，支持暗黑模式、双主题切换（Aemeath / Pure）、Pagefind 全文搜索、代码高亮与 KaTeX 数学公式渲染。

### 数学公式展示

作为 MathRank，当然要测试一下欧拉恒等式：

$$
e^{i\pi} + 1 = 0
$$

以及高斯积分：

$$
\int_{-\infty}^{+\infty} e^{-x^2}\,\mathrm{d}x = \sqrt{\pi}
$$

### 自动化部署流

现在本站已经接入完整的自动化发布流程：

1. 在本地撰写文章并实时预览、验证构建。
2. 执行 `git push` 推送到 GitHub 仓库。
3. GitHub Actions 自动完成静态构建，并通过 `rsync` 安全同步到服务器上线。

期待在这里写下更多有趣的内容！
