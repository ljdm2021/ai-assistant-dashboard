'use client';

import { memo } from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import remarkGfm from 'remark-gfm';
import 'highlight.js/styles/github-dark.css';

/**
 * Markdown 渲染器（memo：流式增量时只有内容变化的气泡重渲染）。
 * 代码高亮：rehype-highlight（hljs 类名）+ github-dark 主题——
 * 代码块在明暗主题下统一使用深色底，聊天产品常见做法，省一套双主题 token。
 */
export const Markdown = memo(function Markdown({ content }: { content: string }) {
  return (
    <div className="markdown-body">
      <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}>
        {content}
      </ReactMarkdown>
    </div>
  );
});
