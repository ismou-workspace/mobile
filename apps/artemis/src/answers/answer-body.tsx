import {
  type ConversationFile,
  type EntityCardData,
  FILE_LINK_SCHEME,
  SANDBOX_LINK_SCHEME,
  type Source,
  sandboxLinkPath,
  THING_LINK_SCHEME,
} from '@ismou-workspace/artemis-contracts';
import type { AnswerPart } from '@ismou-workspace/artemis-contracts/client';
import { Link } from '@ismou-workspace/mobile-ui';
import { Markdown } from '@ismou-workspace/mobile-ui/markdown';
import { memo, useCallback, useMemo } from 'react';
import { View } from 'react-native';
import { useOpenWeb } from '@/web';
import { AnswerFile } from './answer-file';
import { EntityCardView } from './entity-card';
import { SourceChip } from './source-chip';
import { visualBlocks } from './visual-blocks';

const isFileLink = (url: string) =>
  url.startsWith(FILE_LINK_SCHEME) || url.startsWith(SANDBOX_LINK_SCHEME);

/**
 * What a link of an answer names a file by: the name of one it made (`artemis-file:report.pdf`),
 * the path of one of the computer (`sandbox:/home/user/report.pdf`).
 */
function fileKeyOf(url: string): string | undefined {
  if (url.startsWith(SANDBOX_LINK_SCHEME)) return sandboxLinkPath(url);
  const name = url.slice(FILE_LINK_SCHEME.length);
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}

/** What an answer's parts are drawn from, gathered once for the message. */
export interface AnswerContext {
  sources: ReadonlyMap<string, Source>;
  /** The files it may link to (`linkedFilesOf`). */
  files: ReadonlyMap<string, ConversationFile>;
  /** The cards as read last, by their key. */
  cards: ReadonlyMap<string, EntityCardData>;
  /** Sends a suggested choice; none unless the answer is the last thing said. */
  onChoose?: ((choice: string) => void) | undefined;
}

/**
 * One idea of an answer: a paragraph, cards, or a block. Pictures of other sites are left out:
 * they would tell those sites who reads the answer.
 */
export const AnswerBody = memo(function AnswerBody({
  part,
  context,
}: {
  part: AnswerPart;
  context: AnswerContext;
}) {
  const openWeb = useOpenWeb();
  const { sources, files, cards, onChoose } = context;
  const blocks = useMemo(() => visualBlocks(onChoose), [onChoose]);

  const fileAt = useCallback(
    (url: string) => {
      const key = isFileLink(url) ? fileKeyOf(url) : undefined;
      return key === undefined ? undefined : files.get(key);
    },
    [files],
  );

  const renderLink = useCallback(
    (href: string, label: string) => {
      const source = sources.get(href);
      if (source) return <SourceChip source={source} />;
      if (href.startsWith(THING_LINK_SCHEME)) {
        const ref = href.slice(THING_LINK_SCHEME.length).split('?')[0];
        const url = [...cards.values()].find((card) => card.ref === ref)?.url;
        return url ? <Link label={label} onPress={() => openWeb(url)} /> : label;
      }
      if (!isFileLink(href)) return undefined;
      // A file not kept yet (the answer is still being written) shows when it is.
      const file = fileAt(href);
      return file ? <AnswerFile file={file} /> : null;
    },
    [sources, cards, fileAt, openWeb],
  );

  const renderImage = useCallback(
    (src: string) => {
      const file = fileAt(src);
      return file ? <AnswerFile file={file} /> : undefined;
    },
    [fileAt],
  );

  if (part.kind === 'cards') {
    return (
      <View style={{ alignSelf: 'stretch', gap: 8 }}>
        {part.cards.map((card) => {
          const data = cards.get(card.key) ?? card.data;
          return data ? (
            <EntityCardView key={card.key} data={data} />
          ) : (
            <Markdown key={card.key}>{card.title}</Markdown>
          );
        })}
      </View>
    );
  }
  return (
    <Markdown
      blocks={blocks}
      renderLink={renderLink}
      renderImage={renderImage}
      streaming={!part.complete}
    >
      {part.markdown}
    </Markdown>
  );
});
