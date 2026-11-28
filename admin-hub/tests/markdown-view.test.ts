import { describe, expect, it } from 'vitest';
import { renderInlineMarkdown } from '@/components/MarkdownView';

describe('MarkdownView', () => {
  it('parses bold, italic, and bold-italic markdown', () => {
    const boldNodes = renderInlineMarkdown('This is **bold text**');
    expect(boldNodes).toHaveLength(2);

    const italicNodes = renderInlineMarkdown('This is *italic text*');
    expect(italicNodes).toHaveLength(2);

    const strikeNodes = renderInlineMarkdown('This is ~~deleted text~~');
    expect(strikeNodes).toHaveLength(2);
  });

  it('parses inline code blocks', () => {
    const nodes = renderInlineMarkdown('Run `npm install` to start');
    expect(nodes).toHaveLength(3);
  });

  it('parses links and images', () => {
    const linkNodes = renderInlineMarkdown('Visit [Google](https://google.com) now');
    expect(linkNodes).toHaveLength(3);

    const imgNodes = renderInlineMarkdown('Check this ![logo](https://example.com/logo.png)');
    expect(imgNodes).toHaveLength(2);
  });
});
