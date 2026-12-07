import { Lexer, type Token, type Tokens } from 'marked';
import { Fragment, memo, type ReactNode, useMemo } from 'react';
import {
  Linking,
  Text as NativeText,
  ScrollView,
  StyleSheet,
  type TextStyle,
  View,
} from 'react-native';
import { textStyle } from '../components/text';
import { Skeleton } from '../layout/rows';
import { radius, space, type Theme, useTheme } from '../theme/theme';
import { CodeBlock } from './code-block';

export type MarkdownProps = {
  children: string;
  /**
   * Fenced blocks drawn otherwise, by language (a chart, product cards): `undefined` when the
   * block can't be drawn (its JSON incomplete), which then shows as code.
   */
  blocks?: Readonly<Record<string, (code: string) => ReactNode | undefined>>;
  /** A link drawn otherwise (a source's badge); `undefined`: a link. */
  renderLink?: (href: string, text: string) => ReactNode | undefined;
  /** A link's or a picture's address as it should be; `''` drops it. */
  transformUrl?: (url: string, key: 'href' | 'src') => string;
  /** A picture standing alone in a paragraph, drawn by the app (its address may need a token). */
  renderImage?: (src: string, alt: string) => ReactNode;
  /** Muted, a little smaller: a thought's text. */
  tone?: 'default' | 'muted';
  /** Still being written: a block not drawable yet shows as a placeholder, not as code. */
  streaming?: boolean;
};

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&#x27;': "'",
  '&nbsp;': ' ',
};

/** marked's text keeps a few HTML entities: the characters they stand for. */
const decode = (text: string) =>
  text.replace(/&(?:amp|lt|gt|quot|nbsp|#39|#x27);/g, (it) => ENTITIES[it] ?? it);

type Context = MarkdownProps & { theme: Theme; base: TextStyle };

/**
 * Markdown, as the web's `Markdown` draws it: paragraphs, headings, lists, quotes, tables, code,
 * and the blocks and links the app draws itself. Selectable, as text should be.
 */
export const Markdown = memo(function Markdown(props: MarkdownProps) {
  const theme = useTheme();
  const tokens = useMemo(() => Lexer.lex(props.children, { gfm: true }), [props.children]);
  const muted = props.tone === 'muted';
  const base: TextStyle = {
    ...textStyle(muted ? 'small' : 'body'),
    color: muted ? theme.ink.mutedForeground : theme.ink.foreground,
  };
  const context: Context = { ...props, theme, base };
  return <View style={styles.blocks}>{blocks(tokens, context, true)}</View>;
});

function blocks(tokens: readonly Token[], context: Context, top = false): ReactNode[] {
  const shown = tokens.filter((token) => token.type !== 'space' && token.type !== 'def');
  return shown.map((token, index) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: Markdown's tokens have no ids: their place is theirs as the text grows.
    <Fragment key={index}>{block(token, context, top && index === shown.length - 1)}</Fragment>
  ));
}

function block(token: Token, context: Context, last: boolean): ReactNode {
  const { theme, base } = context;
  switch (token.type) {
    case 'paragraph': {
      const paragraph = token as Tokens.Paragraph;
      const [only] = paragraph.tokens;
      if (paragraph.tokens.length === 1 && only?.type === 'image' && context.renderImage) {
        const image = only as Tokens.Image;
        const src = context.transformUrl ? context.transformUrl(image.href, 'src') : image.href;
        return src ? context.renderImage(src, image.text) : null;
      }
      return (
        <NativeText selectable style={base}>
          {inline(paragraph.tokens, context)}
        </NativeText>
      );
    }
    case 'text': {
      const text = token as Tokens.Text;
      return (
        <NativeText selectable style={base}>
          {text.tokens ? inline(text.tokens, context) : decode(text.text)}
        </NativeText>
      );
    }
    case 'heading': {
      const heading = token as Tokens.Heading;
      const variant = heading.depth <= 2 ? 'heading' : heading.depth === 3 ? 'subheading' : 'label';
      return (
        <NativeText
          selectable
          accessibilityRole="header"
          style={[base, textStyle(variant), styles.heading]}
        >
          {inline(heading.tokens, context)}
        </NativeText>
      );
    }
    case 'code': {
      const code = token as Tokens.Code;
      const language = (code.lang ?? '').trim().split(/\s/)[0] ?? '';
      const draw = context.blocks?.[language];
      if (draw) {
        const drawn = draw(code.text);
        if (drawn !== undefined) return drawn;
        if (context.streaming && last)
          return <Skeleton width="100%" height={120} round={radius.lg} />;
      }
      return <CodeBlock code={code.text} language={language || undefined} />;
    }
    case 'blockquote': {
      const quote = token as Tokens.Blockquote;
      return (
        <View style={[styles.quote, { borderColor: theme.ink.border }]}>
          {blocks(quote.tokens, {
            ...context,
            base: { ...base, color: theme.ink.mutedForeground },
          })}
        </View>
      );
    }
    case 'list': {
      const list = token as Tokens.List;
      const start = typeof list.start === 'number' ? list.start : 1;
      return (
        <View style={styles.list}>
          {list.items.map((item, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: Markdown's tokens have no ids: their place is theirs as the text grows.
            <View key={index} style={styles.item}>
              <NativeText style={[base, styles.marker, { color: theme.ink.mutedForeground }]}>
                {item.task ? (item.checked ? '☑' : '☐') : list.ordered ? `${start + index}.` : '•'}
              </NativeText>
              <View style={styles.itemBody}>{blocks(item.tokens, context)}</View>
            </View>
          ))}
        </View>
      );
    }
    case 'table':
      return <Table table={token as Tokens.Table} context={context} />;
    case 'hr':
      return <View style={[styles.rule, { backgroundColor: theme.ink.border }]} />;
    case 'html':
      return (
        <NativeText selectable style={base}>
          {decode((token as Tokens.HTML).text.trim())}
        </NativeText>
      );
    default:
      return 'text' in token && typeof token.text === 'string' ? (
        <NativeText selectable style={base}>
          {decode(token.text)}
        </NativeText>
      ) : null;
  }
}

function Table({ table, context }: { table: Tokens.Table; context: Context }) {
  const { theme, base } = context;
  const cell = (content: Tokens.TableCell, header: boolean, index: number) => (
    <View
      key={index}
      style={[
        styles.cell,
        { borderColor: theme.ink.border },
        header && { backgroundColor: theme.ink.muted },
      ]}
    >
      <NativeText
        selectable
        style={[
          base,
          textStyle(header ? 'smallLabel' : 'small'),
          { textAlign: content.align ?? 'left' },
        ]}
      >
        {inline(content.tokens, context)}
      </NativeText>
    </View>
  );
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <View style={[styles.table, { borderColor: theme.ink.border }]}>
        <View style={styles.row}>{table.header.map((it, index) => cell(it, true, index))}</View>
        {table.rows.map((row, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: Markdown's tokens have no ids: their place is theirs as the text grows.
          <View key={index} style={styles.row}>
            {row.map((it, column) => cell(it, false, column))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

function inline(tokens: readonly Token[], context: Context): ReactNode[] {
  return tokens.map((token, index) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: Markdown's tokens have no ids: their place is theirs as the text grows.
    <Fragment key={index}>{span(token, context)}</Fragment>
  ));
}

function span(token: Token, context: Context): ReactNode {
  const { theme } = context;
  switch (token.type) {
    case 'strong':
      return (
        <NativeText style={textStyle('label')}>
          {inline((token as Tokens.Strong).tokens, context)}
        </NativeText>
      );
    case 'em':
      return (
        <NativeText style={styles.em}>{inline((token as Tokens.Em).tokens, context)}</NativeText>
      );
    case 'del':
      return (
        <NativeText style={styles.del}>{inline((token as Tokens.Del).tokens, context)}</NativeText>
      );
    case 'codespan':
      return (
        <NativeText style={[styles.codespan, { backgroundColor: theme.ink.muted }]}>
          {decode((token as Tokens.Codespan).text)}
        </NativeText>
      );
    case 'br':
      return '\n';
    case 'link': {
      const link = token as Tokens.Link;
      const href = context.transformUrl ? context.transformUrl(link.href, 'href') : link.href;
      const drawn = href ? context.renderLink?.(href, link.text) : undefined;
      if (drawn !== undefined) return drawn;
      if (!href) return inline(link.tokens, context);
      return (
        <NativeText
          accessibilityRole="link"
          onPress={() => void Linking.openURL(href).catch(() => undefined)}
          style={[styles.link, { color: theme.primary.foreground }]}
        >
          {inline(link.tokens, context)}
        </NativeText>
      );
    }
    // A picture amid text: its description (pictures standing alone are drawn).
    case 'image':
      return (token as Tokens.Image).text;
    case 'text': {
      const text = token as Tokens.Text;
      return text.tokens ? inline(text.tokens, context) : decode(text.text);
    }
    default:
      return 'text' in token && typeof token.text === 'string' ? decode(token.text) : null;
  }
}

const styles = StyleSheet.create({
  blocks: { gap: 12, minWidth: 0 },
  heading: { paddingTop: space.xs },
  quote: { borderLeftWidth: 3, paddingLeft: 12, gap: space.sm },
  list: { gap: space.xs },
  item: { flexDirection: 'row', gap: space.sm },
  marker: { minWidth: 16, textAlign: 'right' },
  itemBody: { flex: 1, minWidth: 0, gap: space.xs },
  rule: { height: StyleSheet.hairlineWidth },
  table: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.sm, overflow: 'hidden' },
  row: { flexDirection: 'row' },
  cell: {
    minWidth: 96,
    maxWidth: 240,
    paddingHorizontal: 12,
    paddingVertical: space.sm,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  em: { fontStyle: 'italic' },
  del: { textDecorationLine: 'line-through' },
  codespan: { fontFamily: 'monospace', fontSize: 14 },
  link: { textDecorationLine: 'underline' },
});
