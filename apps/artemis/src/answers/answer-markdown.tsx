import {
  type ConversationFile,
  FILE_LINK_SCHEME,
  type Source,
} from '@ismou-workspace/artemis-contracts';
import { Markdown } from '@ismou-workspace/mobile-ui/markdown';
import { memo, useCallback, useMemo } from 'react';
import { AnswerFile } from './answer-file';
import { SourceBadge } from './source-badge';
import { visualBlocks } from './visual-blocks';

/** The name a link of the answer gives a file it made (`artemis-file:report.pdf`). */
function fileNameOf(url: string): string {
  const name = url.slice(FILE_LINK_SCHEME.length);
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}

export interface AnswerMarkdownProps {
  text: string;
  /** The pages the answer found, read or cited: a link to one shows as a source. */
  sources: ReadonlyMap<string, Source>;
  /** The files the answer made, by name: a link or picture of one shows the file. */
  files: ReadonlyMap<string, ConversationFile>;
  streaming?: boolean;
  onLongPress?: () => void;
}

/**
 * What the assistant wrote: Markdown with its visuals, its sources (badges) and its files (a
 * picture, or a card). Pictures of other sites are left out: they would tell those sites who
 * reads the answer; the visuals show the web's pictures through Artemis instead.
 */
export const AnswerMarkdown = memo(function AnswerMarkdown({
  text,
  sources,
  files,
  streaming = false,
  onLongPress,
}: AnswerMarkdownProps) {
  const blocks = useMemo(() => visualBlocks(onLongPress), [onLongPress]);

  const fileAt = useCallback(
    (url: string) => (url.startsWith(FILE_LINK_SCHEME) ? files.get(fileNameOf(url)) : undefined),
    [files],
  );

  const renderLink = useCallback(
    (href: string) => {
      const source = sources.get(href);
      if (source) return <SourceBadge source={source} />;
      if (!href.startsWith(FILE_LINK_SCHEME)) return undefined;
      // A file not kept yet (the answer is still being written) shows when it is.
      const file = fileAt(href);
      return file ? <AnswerFile file={file} onLongPress={onLongPress} /> : null;
    },
    [sources, fileAt, onLongPress],
  );

  const renderImage = useCallback(
    (src: string) => {
      const file = fileAt(src);
      return file ? <AnswerFile file={file} onLongPress={onLongPress} /> : undefined;
    },
    [fileAt, onLongPress],
  );

  return (
    <Markdown
      blocks={blocks}
      renderLink={renderLink}
      renderImage={renderImage}
      streaming={streaming}
      onLongPress={onLongPress}
    >
      {text}
    </Markdown>
  );
}, sameProps);

/** Whether two maps hold the same entries (they are built again at each chunk of an answer). */
function sameEntries<Value>(a: ReadonlyMap<string, Value>, b: ReadonlyMap<string, Value>): boolean {
  if (a === b) return true;
  if (a.size !== b.size) return false;
  for (const [key, value] of a) {
    const other = b.get(key);
    if (other !== value && JSON.stringify(other) !== JSON.stringify(value)) return false;
  }
  return true;
}

/** A bubble whose text, sources and files are the same is not drawn (nor parsed) again. */
function sameProps(before: AnswerMarkdownProps, after: AnswerMarkdownProps): boolean {
  return (
    before.text === after.text &&
    before.streaming === after.streaming &&
    before.onLongPress === after.onLongPress &&
    sameEntries(before.sources, after.sources) &&
    sameEntries(before.files, after.files)
  );
}
