import { type ReactNode, useMemo } from 'react';
import { Linking, StyleSheet, type TextStyle, View } from 'react-native';
import { type MarkedStyles, Renderer, useMarkdown } from 'react-native-marked';
import { geistFamily } from '../fonts';
import { type Palette, useColors } from '../theme';
import { HighlightedCode } from './code-block';

/** A fenced block a `Markdown` draws itself (a visual): its source, and whether it is whole yet. */
export interface MarkdownBlock {
  language: string;
  code: string;
  /** Its closing fence came: its source is whole. */
  complete: boolean;
}

export interface MarkdownProps {
  children: string;
  /** The fenced blocks drawn as visuals, by their language; any other fence is code. */
  blocks?: Readonly<Record<string, (block: MarkdownBlock) => ReactNode>>;
  /** A link drawn otherwise (a source, a file): `undefined` keeps it a link. */
  renderLink?: (href: string, label: string) => ReactNode | undefined;
  /** A picture: `undefined` leaves it out (pictures of other sites are never fetched). */
  renderImage?: (src: string, alt: string | undefined) => ReactNode | undefined;
  /** Still being written: its code stays plain until it is whole. */
  streaming?: boolean;
  /** A long press on what scrolls inside it (code): the message's. */
  onLongPress?: () => void;
}

type Segment =
  | { kind: 'markdown'; text: string }
  | { kind: 'block'; language: string; code: string; complete: boolean };

const OPENING_FENCE = /^ {0,3}(`{3,}|~{3,})\s*([^\s`]*)/;

/**
 * Splits a text into Markdown and the fenced blocks drawn as visuals. A block still arriving (no
 * closing fence yet) isn't complete.
 */
function splitBlocks(text: string, languages: ReadonlySet<string>): Segment[] {
  const lines = text.split('\n');
  const segments: Segment[] = [];
  let markdown: string[] = [];
  const flush = () => {
    if (markdown.join('').trim() !== '')
      segments.push({ kind: 'markdown', text: markdown.join('\n') });
    markdown = [];
  };

  let index = 0;
  while (index < lines.length) {
    const open = OPENING_FENCE.exec(lines[index] ?? '');
    if (!open) {
      markdown.push(lines[index] ?? '');
      index++;
      continue;
    }
    const marker = open[1] ?? '```';
    const language = (open[2] ?? '').toLowerCase();
    const closing = new RegExp(`^ {0,3}${marker[0]}{${marker.length},}\\s*$`);
    let end = index + 1;
    while (end < lines.length && !closing.test(lines[end] ?? '')) end++;
    const complete = end < lines.length;
    const after = complete ? end + 1 : lines.length;
    if (languages.has(language)) {
      flush();
      segments.push({
        kind: 'block',
        language,
        code: lines.slice(index + 1, end).join('\n'),
        complete,
      });
    } else {
      markdown.push(...lines.slice(index, after));
    }
    index = after;
  }
  flush();
  return segments;
}

/** A short hash of a text: a code block's key, the same while it streams. */
function hashOf(text: string): string {
  let hash = 5381;
  for (let index = 0; index < text.length; index++) {
    hash = (Math.imul(hash, 33) ^ text.charCodeAt(index)) | 0;
  }
  return (hash >>> 0).toString(36);
}

/** The text of a link, as the renderer hands it. */
function labelOf(children: string | ReactNode[]): string {
  if (typeof children === 'string') return children;
  return children.map((child) => (typeof child === 'string' ? child : '')).join('');
}

interface RendererOptions {
  renderLink: MarkdownProps['renderLink'];
  renderImage: MarkdownProps['renderImage'];
  streaming: boolean;
  onLongPress: (() => void) | undefined;
}

function createRenderer({ renderLink, renderImage, streaming, onLongPress }: RendererOptions) {
  class AnswerRenderer extends Renderer {
    // The key comes from the block's code, not a counter: the text is parsed again at each streamed
    // chunk, and another key would mount the block (and its sideways scroll) again.
    code(text: string, language?: string): ReactNode {
      return (
        <HighlightedCode
          key={`code-${language ?? ''}-${hashOf(text)}`}
          code={text}
          language={language ?? ''}
          streaming={streaming}
          onLongPress={onLongPress}
        />
      );
    }

    // A nested text has no padding: its highlight gets its sides from two spaces.
    codespan(text: string, styles?: TextStyle): ReactNode {
      return super.codespan(` ${text} `, styles);
    }

    link(children: string | ReactNode[], href: string, styles?: TextStyle, title?: string) {
      const drawn = renderLink?.(href, labelOf(children));
      if (drawn !== undefined) return <View key={this.getKey()}>{drawn}</View>;
      return super.link(children, href, styles, title);
    }

    image(uri: string, alt?: string): ReactNode {
      const drawn = renderImage?.(uri, alt);
      return drawn === undefined ? null : <View key={this.getKey()}>{drawn}</View>;
    }

    linkImage(_href: string, imageUrl: string, alt?: string): ReactNode {
      return this.image(imageUrl, alt);
    }
  }
  // Not selectable: a long press on a message opens its actions.
  return new AnswerRenderer({ selectable: false });
}

/** Headings near the text's size; Geist by weight; inline code upright, a little smaller. */
function stylesOf(colors: Palette): MarkedStyles {
  const regular = geistFamily('400');
  const semiBold = geistFamily('600');
  return {
    text: { fontFamily: regular, fontSize: 16, lineHeight: 24, color: colors.text },
    // No padding of its own: the bubble that holds the text gives the padding, as the person's does.
    // The blocks' spacing is the text's gap (`layout.text`).
    paragraph: { paddingVertical: 0 },
    strong: { fontFamily: geistFamily('700'), fontWeight: 'normal' },
    em: { fontFamily: regular, fontStyle: 'italic' },
    link: { color: colors.accent, textDecorationLine: 'underline' },
    h1: {
      fontFamily: semiBold,
      fontWeight: 'normal',
      fontSize: 19,
      borderBottomWidth: 0,
      marginVertical: 0,
    },
    h2: {
      fontFamily: semiBold,
      fontWeight: 'normal',
      fontSize: 17,
      borderBottomWidth: 0,
      marginVertical: 0,
    },
    h3: { fontFamily: semiBold, fontWeight: 'normal', fontSize: 16, marginVertical: 0 },
    h4: { fontFamily: semiBold, fontWeight: 'normal', fontSize: 16, marginVertical: 0 },
    li: { fontFamily: regular, fontSize: 16, lineHeight: 24, color: colors.text },
    codespan: {
      fontFamily: 'monospace',
      fontStyle: 'normal',
      fontWeight: 'normal',
      fontSize: 13,
    },
  };
}

/** A stretch of Markdown, without its visuals. */
function MarkdownText({ text, renderer }: { text: string; renderer: Renderer }) {
  const colors = useColors();
  const theme = useMemo(
    () => ({
      colors: {
        text: colors.text,
        // Inline code's background shows on the message's.
        code: colors.surfaceStrong,
        link: colors.accent,
        border: colors.border,
      },
    }),
    [colors],
  );
  const styles = useMemo(() => stylesOf(colors), [colors]);
  const elements = useMarkdown(text, { renderer, theme, styles });
  return <View style={layout.text}>{elements}</View>;
}

/**
 * Markdown as answers write it: its text in Geist, its code highlighted, its links opening in the
 * browser, and the fenced blocks of `blocks` drawn as visuals in place.
 */
export function Markdown({
  children,
  blocks = {},
  renderLink,
  renderImage,
  streaming = false,
  onLongPress,
}: MarkdownProps) {
  const languages = useMemo(() => new Set(Object.keys(blocks)), [blocks]);
  const segments = useMemo(() => splitBlocks(children, languages), [children, languages]);
  const renderer = useMemo(
    () => createRenderer({ renderLink, renderImage, streaming, onLongPress }),
    [renderLink, renderImage, streaming, onLongPress],
  );

  return (
    <View style={layout.root}>
      {segments.map((segment, index) => {
        if (segment.kind === 'markdown') {
          // biome-ignore lint/suspicious/noArrayIndexKey: a segment's place is its identity
          return <MarkdownText key={index} text={segment.text} renderer={renderer} />;
        }
        const draw = blocks[segment.language];
        // biome-ignore lint/suspicious/noArrayIndexKey: a segment's place is its identity
        return <View key={index}>{draw?.(segment)}</View>;
      })}
    </View>
  );
}

/** Opens a link of an answer in the browser. */
export function openLink(href: string): void {
  void Linking.openURL(href);
}

const layout = StyleSheet.create({
  root: { gap: 8 },
  // The paragraphs and blocks of a text are 8 apart, as the bubble's padding is 8 vertically.
  text: { gap: 8 },
});
