import type { ToolPart } from '@ismou-workspace/artemis-contracts';
import {
  describeToolStep,
  type ToolStepIcon,
  type TypePlural,
  toolResultOf,
  toolStatusOf,
} from '@ismou-workspace/artemis-contracts/client';
import { type Icon, Text, useColors } from '@ismou-workspace/mobile-ui';
import { HighlightedCode } from '@ismou-workspace/mobile-ui/markdown';
import {
  BrainIcon,
  CaretDownIcon,
  CodeIcon,
  CursorClickIcon,
  FileTextIcon,
  FolderPlusIcon,
  GlobeIcon,
  LightbulbIcon,
  ListMagnifyingGlassIcon,
  MagnifyingGlassIcon,
  NotePencilIcon,
  PaintBrushIcon,
  PencilSimpleLineIcon,
  PlusCircleIcon,
  ShapesIcon,
  TerminalWindowIcon,
  TrashIcon,
  WrenchIcon,
} from 'phosphor-react-native';
import { type ReactNode, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useMessages } from '@/translations';
import { AnswerFile } from './answer-file';
import { SourceBadge } from './source-badge';

/** The icon of each kind of step, as the web's. */
const STEP_ICONS: Record<ToolStepIcon, Icon> = {
  'find-entities': ListMagnifyingGlassIcon,
  read: FileTextIcon,
  type: ShapesIcon,
  create: PlusCircleIcon,
  update: NotePencilIcon,
  delete: TrashIcon,
  'page-action': CursorClickIcon,
  'web-search': MagnifyingGlassIcon,
  'web-fetch': GlobeIcon,
  code: CodeIcon,
  terminal: TerminalWindowIcon,
  write: PencilSimpleLineIcon,
  memory: BrainIcon,
  'save-to-project': FolderPlusIcon,
  draw: PaintBrushIcon,
  tool: WrenchIcon,
};

/** A long output is cut on the phone: its start tells what it was. */
const OUTPUT_KEPT = 2000;

const clip = (text: string) =>
  text.length > OUTPUT_KEPT ? `${text.slice(0, OUTPUT_KEPT)}…` : text;

/**
 * One step of an answer: its icon and line, quiet; a tap shows what came of it under it. A step
 * going on shows a spinner, one that failed its icon in red.
 */
export function ActivityStep({
  icon: StepIcon,
  title,
  status = 'done',
  children,
}: {
  icon: Icon;
  title: string;
  status?: 'running' | 'done' | 'failed';
  children?: ReactNode;
}) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  const openable = Boolean(children);
  return (
    <View style={styles.step}>
      <Pressable
        onPress={() => setOpen((value) => !value)}
        disabled={!openable}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={styles.row}
      >
        <View style={styles.icon}>
          {status === 'running' ? (
            <ActivityIndicator size="small" color={colors.muted} />
          ) : (
            <StepIcon size={16} color={status === 'failed' ? colors.danger : colors.muted} />
          )}
        </View>
        <Text numberOfLines={open ? undefined : 2} style={[styles.title, { color: colors.muted }]}>
          {title}
        </Text>
        {openable ? (
          <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
            <CaretDownIcon size={14} color={colors.muted} />
          </View>
        ) : null}
      </Pressable>
      {open ? <View style={styles.details}>{children}</View> : null}
    </View>
  );
}

/** A thought of the answer: its line, what it thought under it. */
export function ThoughtStep({ title, text }: { title: string; text: string }) {
  const colors = useColors();
  return (
    <ActivityStep icon={LightbulbIcon} title={title}>
      {text.trim() ? (
        <Text style={[styles.thought, { color: colors.muted }]}>{text.trim()}</Text>
      ) : null}
    </ActivityStep>
  );
}

/** A tool the assistant ran: what it did, and what came of it. */
export function ToolStep({ part, plural }: { part: ToolPart; plural: TypePlural }) {
  const colors = useColors();
  const t = useMessages().chat.tools;
  const result = toolResultOf(part);
  const { icon, title, code } = describeToolStep(part, t, plural);
  // How a command that ended badly ended (0 is success; none when it didn't end).
  const failedWith = result?.exitCode || undefined;
  const hasDetails =
    Boolean(code) ||
    Boolean(result?.output) ||
    Boolean(result?.error) ||
    failedWith !== undefined ||
    (result?.sources.length ?? 0) > 0 ||
    (result?.files.length ?? 0) > 0;

  return (
    <ActivityStep icon={STEP_ICONS[icon]} title={title} status={toolStatusOf(part)}>
      {hasDetails ? (
        <View style={styles.detailsBody}>
          {code ? <HighlightedCode code={clip(code)} /> : null}
          {result && result.sources.length > 0 ? (
            <View style={styles.wrap}>
              {result.sources.map((source) => (
                <SourceBadge key={source.url} source={source} />
              ))}
            </View>
          ) : null}
          {result?.output ? <HighlightedCode code={clip(result.output)} /> : null}
          {failedWith !== undefined ? (
            <Text style={[styles.caption, { color: colors.muted }]}>{t.exitCode(failedWith)}</Text>
          ) : null}
          {result?.error ? (
            <Text style={[styles.caption, { color: colors.danger }]}>{result.error}</Text>
          ) : null}
          {result && result.files.length > 0 ? (
            <View style={styles.wrap}>
              {result.files.map((file) => (
                <AnswerFile key={file.id} file={file} />
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
    </ActivityStep>
  );
}

const styles = StyleSheet.create({
  step: { gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  icon: { width: 18, alignItems: 'center' },
  title: { flex: 1, fontSize: 14 },
  details: { marginLeft: 26 },
  detailsBody: { gap: 8 },
  thought: { fontSize: 13, lineHeight: 19 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  caption: { fontSize: 13 },
});
