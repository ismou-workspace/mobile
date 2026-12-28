import { type AttachedEntity, MAX_ATTACHMENTS } from '@ismou-workspace/artemis-contracts';
import {
  type PendingAttachment,
  useAttachments,
  useCapabilities,
  useEntityAttachments,
} from '@ismou-workspace/artemis-contracts/client';
import { IsmouLauncher } from '@ismou-workspace/mobile-platform';
import {
  AttachmentChip,
  Bar,
  colors,
  IconButton,
  TOUCH,
  useToast,
} from '@ismou-workspace/mobile-ui';
import * as Haptics from 'expo-haptics';
import { ArrowUpIcon, MicrophoneIcon, PaperclipIcon, StopIcon, XIcon } from 'phosphor-react-native';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { AppMark } from '@/answers/app-mark';
import { useMessages } from '@/translations';
import { AttachMenu } from './attach-menu';
import type { AttachableType } from './attachable';
import { DictationWaveform, useDictation } from './dictation';
import { keepDraft, readDraft } from './drafts';
import { cancels, HOLD_MS, releaseOf } from './hold-to-talk';
import { ItemPicker } from './item-picker';
import { askSettings } from './permission';

export interface ComposedMessage {
  text: string;
  fileIds: string[];
  entities: AttachedEntity[];
}

const append = (text: string, addition: string) =>
  [text.trimEnd(), addition].filter(Boolean).join(' ');

/** Says once why a picked file was refused. */
function useRefusals(attachments: readonly PendingAttachment[]) {
  const t = useMessages().composer;
  const toast = useToast();
  const told = useRef(new Set<string>());
  useEffect(() => {
    for (const { key, name, status, file } of attachments) {
      // A file she can't open is taken all the same: it is said, and it goes with the message.
      const refused = status === 'tooLarge' || status === 'failed';
      if (!(refused || file?.closed) || told.current.has(key)) continue;
      told.current.add(key);
      const message = file?.closed
        ? t.cantRead
        : status === 'tooLarge'
          ? t.tooLarge(name)
          : t.uploadFailed(name);
      toast({ message });
    }
  }, [attachments, t, toast]);
}

/**
 * The bar where the person writes: the apps, attach, the message, dictate and send. A tap on the
 * microphone dictates; holding it records until released, then sends.
 */
export function Composer({
  draft,
  prefill,
  running,
  blocked,
  asleep,
  onSend,
  onStop,
}: {
  /** Where this conversation's draft is kept. */
  draft: string;
  /** Words a link brings, put in the field and never sent. */
  prefill?: string | undefined;
  running: boolean;
  /** Nothing can be sent for now (offline, asleep): the text stays. */
  blocked: boolean;
  asleep: boolean;
  /** `false` when refused: the text comes back. */
  onSend: (message: ComposedMessage) => Promise<boolean>;
  onStop: () => void;
}) {
  const t = useMessages().composer;
  const toast = useToast();
  const attachments = useAttachments();
  const entities = useEntityAttachments();
  useRefusals(attachments.attachments);
  const [text, setText] = useState('');
  const current = useRef(text);
  current.current = text;
  const write = (next: string) => {
    setText(next);
    keepDraft(draft, next);
  };

  useEffect(() => {
    let open = true;
    void readDraft(draft).then((kept) => {
      if (open) setText(prefill ?? kept);
    });
    return () => {
      open = false;
    };
  }, [draft]);
  useEffect(() => {
    if (prefill) write(prefill);
  }, [prefill]);

  const [launching, setLaunching] = useState(false);
  const [attaching, setAttaching] = useState(false);
  const [picking, setPicking] = useState<AttachableType>();

  const attached = attachments.attachments.length > 0 || entities.entities.length > 0;
  const something = text.trim() !== '' || attached;

  const submit = async (content: string) => {
    const trimmed = content.trim();
    if (blocked || !attachments.ready || !(trimmed || attached)) return;
    const message = {
      text: trimmed,
      fileIds: attachments.fileIds,
      entities: entities.attached,
    };
    write('');
    if (await onSend(message)) {
      attachments.clear();
      entities.clear();
    } else {
      write(append(trimmed, current.current));
      toast({ message: t.notSent });
    }
  };

  const mode = useCapabilities().data?.dictation ?? null;
  const dictation = useDictation(
    mode,
    (message) => toast({ message }),
    (heard) => write(append(current.current, heard)),
    () => askSettings(t.micBlocked, t),
  );
  const { voice } = dictation;
  const finish = async (andSend: boolean) => {
    const next = append(current.current, await dictation.finish());
    write(next);
    if (andSend) await submit(next);
  };

  // The press on the microphone: its timer, whether it became a hold, how far it slid.
  const press = useRef<{ timer?: ReturnType<typeof setTimeout>; held: boolean; dx: number }>(null);
  // The recording on its way: the permission may take a while.
  const starting = useRef<Promise<boolean>>(null);
  const [holding, setHolding] = useState(false);
  const [sliding, setSliding] = useState(false);

  const tap = () => {
    if (voice === 'recording') void finish(false);
    else if (voice === 'idle') void dictation.start();
  };
  const down = () => {
    const next = { held: false, dx: 0 } as NonNullable<typeof press.current>;
    press.current = next;
    if (voice !== 'idle') return;
    next.timer = setTimeout(() => {
      next.held = true;
      setHolding(true);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      starting.current = dictation.start();
    }, HOLD_MS);
  };
  const move = (dx: number) => {
    if (!press.current?.held) return;
    press.current.dx = dx;
    setSliding(cancels(dx));
  };
  const up = async () => {
    const ended = press.current;
    press.current = null;
    if (!ended) return;
    clearTimeout(ended.timer);
    if (!ended.held) return tap();
    setSliding(false);
    const started = await starting.current;
    setHolding(false);
    if (!started) return;
    const release = releaseOf(ended.dx, dictation.meter().millis);
    if (release === 'send') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      return finish(true);
    }
    await dictation.cancel();
    if (release === 'cancel') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    } else toast({ message: t.holdToTalk });
  };
  // The gesture calls the latest render's handlers.
  const handlers = useRef({ down, move, up });
  handlers.current = { down, move, up };
  const [gesture] = useState(() =>
    Gesture.Pan()
      .runOnJS(true)
      .minDistance(0)
      .shouldCancelWhenOutside(false)
      .onBegin(() => handlers.current.down())
      .onUpdate((event) => handlers.current.move(event.translationX))
      .onFinalize(() => void handlers.current.up()),
  );

  const dictating = voice !== 'idle' || holding;
  const stopping = running && !something && !dictating;
  const action = stopping
    ? { icon: StopIcon, label: t.stop, onPress: onStop }
    : dictating
      ? {
          icon: ArrowUpIcon,
          label: t.dictSend,
          onPress: () => void finish(true),
          disabled: voice !== 'recording' || holding || blocked,
        }
      : {
          icon: ArrowUpIcon,
          label: t.send,
          onPress: () => void submit(text),
          disabled: blocked || !something || !attachments.ready,
        };
  const MicIcon = voice !== 'idle' && !holding ? StopIcon : MicrophoneIcon;

  return (
    <View>
      {attached ? (
        <ScrollView horizontal contentContainerStyle={styles.chips}>
          {attachments.attachments.map((attachment) => (
            <AttachmentChip
              key={attachment.key}
              name={attachment.name}
              uploading={attachment.status === 'uploading'}
              invalid={!['ready', 'uploading'].includes(attachment.status)}
              removeLabel={t.remove(attachment.name)}
              onRemove={() => attachments.remove(attachment.key)}
            />
          ))}
          {entities.entities.map((entity) => (
            <AttachmentChip
              key={entity.key}
              name={entity.title}
              detail={entity.typeName}
              icon={
                <AppMark
                  id={entity.provider.id}
                  name={entity.provider.name}
                  iconUrl={entity.iconUrl}
                />
              }
              removeLabel={t.remove(entity.title)}
              onRemove={() => entities.remove(entity.key)}
            />
          ))}
        </ScrollView>
      ) : null}
      <Bar
        app="artemis"
        appLabel={t.apps}
        onApp={() => setLaunching(true)}
        value={text}
        onChangeText={write}
        placeholder={asleep ? t.placeholderAsleep : t.placeholder}
        multiline
        field={
          dictating ? (
            <DictationWaveform
              meter={dictation.meter}
              transcribing={voice === 'transcribing'}
              hint={holding ? t.slideToCancel : undefined}
            />
          ) : undefined
        }
        extra={
          <>
            {dictating ? null : (
              <IconButton
                icon={PaperclipIcon}
                label={t.attach}
                onPress={() => setAttaching(true)}
              />
            )}
            {voice !== 'idle' && !holding ? (
              <IconButton
                icon={XIcon}
                label={t.dictCancel}
                onPress={() => void dictation.cancel()}
              />
            ) : null}
            {mode === null ? null : (
              <GestureDetector key="mic" gesture={gesture}>
                <View
                  accessible
                  accessibilityRole="button"
                  accessibilityLabel={voice !== 'idle' ? t.dictKeep : t.dictate}
                  accessibilityActions={[{ name: 'activate' }]}
                  onAccessibilityAction={tap}
                  style={[styles.mic, holding && styles.held, sliding && styles.sliding]}
                >
                  <MicIcon size={22} color={holding ? colors.white : colors.ink} />
                </View>
              </GestureDetector>
            )}
          </>
        }
        action={action}
      />
      <IsmouLauncher visible={launching} onClose={() => setLaunching(false)} />
      <AttachMenu
        visible={attaching}
        onClose={() => setAttaching(false)}
        onFiles={(files) => {
          if (files.length + attachments.attachments.length > MAX_ATTACHMENTS)
            toast({ message: t.tooMany });
          attachments.add(files);
        }}
        onType={setPicking}
      />
      <ItemPicker
        type={picking}
        max={entities.remaining}
        onPick={entities.add}
        onClose={() => setPicking(undefined)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { gap: 8, paddingHorizontal: 12 },
  mic: {
    width: TOUCH - 4,
    height: TOUCH - 4,
    borderRadius: (TOUCH - 4) / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  held: { backgroundColor: colors.ink, transform: [{ scale: 1.25 }] },
  sliding: { backgroundColor: colors.grey },
});
