import { type AttachedEntity, MAX_ATTACHMENT_BYTES } from '@ismou-workspace/artemis-contracts';
import {
  type Attachments,
  type EntityAttachments,
  fileContentUrl,
  type OfferedType,
  type PendingAttachment,
  type PickedFile,
  useCapabilities,
} from '@ismou-workspace/artemis-contracts/client';
import { useAppImage } from '@ismou-workspace/mobile-platform';
import {
  ActionSheet,
  ActionSheetOption,
  AppLogo,
  AttachmentChip,
  notify,
  Text,
  TextInput,
  useColors,
} from '@ismou-workspace/mobile-ui';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ArrowUpIcon,
  CameraIcon,
  FileIcon,
  type IconProps,
  ImageIcon,
  MicrophoneIcon,
  PlusIcon,
  StopIcon,
  XIcon,
} from 'phosphor-react-native';
import {
  type ComponentRef,
  type ComponentType,
  type Ref,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Alert, Keyboard, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  interpolateColor,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { useMessages } from '@/translations';
import { DictationWaveform, Lift, useDictation } from './dictation';
import { EntityPicker, useOfferedTypes } from './entity-picker';
import { pickDocuments, pickPhotos, takePhoto } from './picked-files';

const ICON_SIZE = 18;
/** The room the send button takes when it is in: the 36 px button and the 8 px before it. */
const SEND_SLOT = 44;
/** A press shorter than this is a tap: dictation goes on after the finger lifts. Longer, push to talk. */
const HOLD_MS = 250;
/** How far outside a button the finger still counts as on it. */
const HIT_SLOP = 4;
const BYTES_PER_MEGABYTE = 1024 * 1024;
const TOOLBAR_GAP = 6;
/** How long the text takes to move between the line and the whole width. */
const MOVE_MS = 180;

type ViewRef = ComponentRef<typeof View>;
/** The buttons a held finger can end on while dictating. */
type Target = 'cancel' | 'stop' | 'send';
interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}
/** A press on the dictation button, from the finger going down until it lifts. */
interface Press {
  x: number;
  y: number;
  /** Held past `HOLD_MS`: where it lifts decides. */
  held: boolean;
  /** It started while recording: a tap on stop. */
  onStop: boolean;
  hover: Target | null;
  timer?: ReturnType<typeof setTimeout>;
}

/** What the composer sends. */
export interface ComposedMessage {
  text: string;
  fileIds: string[];
  entities: AttachedEntity[];
}

/** A message of the person being edited in the composer: its text, sent again as a new version. */
export interface Editing {
  messageId: string;
  text: string;
}

/** The tint of an edit: the primary, light. The message edited takes it too. */
export function editTint(accent: string): string {
  return /^#[0-9a-f]{6}$/i.test(accent) ? `${accent}26` : accent;
}

/** `addition` as it will sit in `text` at `at`: what comes before, it (spaced), what comes after. */
function around(text: string, at: number, addition: string) {
  const index = Math.min(Math.max(at, 0), text.length);
  const before = text.slice(0, index);
  const after = text.slice(index);
  return {
    before,
    lead: before && !/\s$/.test(before) ? ' ' : '',
    addition,
    trail: after && !/^\s/.test(after) ? ' ' : '',
    after,
  };
}

function insertAt(text: string, at: number, addition: string): string {
  const parts = around(text, at, addition);
  return `${parts.before}${parts.lead}${addition}${parts.trail}${parts.after}`;
}

export interface ComposerProps {
  attachments: Attachments;
  entities: EntityAttachments;
  /** Entities may be attached. */
  entitiesAllowed: boolean;
  /**
   * An answer is being written: with nothing to send, the button stops it; with text, it sends
   * (what is sent meanwhile joins the answer, see `ConversationChat`). The field stays editable.
   */
  running: boolean;
  onSend: (message: ComposedMessage) => void;
  onStop: () => void;
  /** Sending is impossible (Artemis isn't set up), or under way. */
  disabled: boolean;
  /** A message being edited: the composer holds its text until sent or dropped. */
  editing: Editing | null;
  onEditSend: (text: string) => void;
  onEditCancel: () => void;
  /** What the empty field says it is for; the chat's own text by default. */
  placeholder?: string;
}

/** The room under the card, above the system's bar (its inset comes on top): clear of the gesture bar. */
const BOTTOM_ROOM = 20;
/** How far the messages fade out above the card. */
const FADE_HEIGHT = 28;

/**
 * Where the person writes, as on the web: a rounded card, one line — attach on the left, the
 * text, dictate and send on the right. Outgrown, the text takes the card's width above that row.
 * While dictating, the card turns to the primary, the text stays across it with what is heard
 * where it goes, and the row under it reads cancel, the live waveform, stop (the text goes in
 * the field) and send. A tap on dictate leaves it running; holding it dictates while the finger is down, and
 * lifting it on cancel, stop or send does that (anywhere else, stop). Editing a message happens
 * here too: the card then sits in a tinted frame saying so, with its close button.
 */
export function Composer({
  attachments,
  entities,
  entitiesAllowed,
  running,
  onSend,
  onStop,
  disabled,
  editing,
  onEditSend,
  onEditCancel,
  placeholder: placeholderOf,
}: ComposerProps) {
  const colors = useColors();
  const t = useMessages();
  const insets = useSafeAreaInsets();
  const placeholder = placeholderOf ?? t.chat.placeholder;
  const dictationMode = useCapabilities().data?.dictation ?? null;
  const canDictate = dictationMode !== null;
  const [text, setText] = useState('');
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  // An edit takes the field: the draft written so far comes back once it's done.
  const draft = useRef('');
  const editedId = editing?.messageId;
  useEffect(() => {
    if (!editing) return;
    draft.current = text;
    setText(editing.text);
    const timer = setTimeout(() => inputRef.current?.focus(), 50);
    return () => clearTimeout(timer);
  }, [editedId]);
  const endEdit = () => {
    setText(draft.current);
    draft.current = '';
  };

  const chips = !editing && (attachments.attachments.length > 0 || entities.entities.length > 0);
  const something = editing
    ? text.trim() !== ''
    : text.trim() !== '' || attachments.attachments.length > 0 || entities.entities.length > 0;
  // While an answer runs, a message sent is a steer into it (the chat decides): an edit is not.
  const canSend =
    something && (editing !== null || attachments.ready) && !disabled && !(running && editing);
  // Running with nothing to send: the button stops the answer. With text, it sends (a steer).
  const stopping = running && !something;
  const refusal = useRefusal(attachments.attachments);

  function submit(content = text) {
    const trimmed = content.trim();
    if (disabled || (running && editing)) return;
    if (editing) {
      if (!trimmed) return;
      Keyboard.dismiss();
      endEdit();
      onEditSend(trimmed);
      return;
    }
    if (!(trimmed || attachments.attachments.length > 0 || entities.entities.length > 0)) return;
    if (!attachments.ready) return;
    // Sending closes the keyboard: the answer is read, not typed into.
    Keyboard.dismiss();
    onSend({ text: trimmed, fileIds: attachments.fileIds, entities: entities.attached });
    setText('');
    attachments.clear();
    entities.clear();
  }

  // The send button shows while there is something to send (or an answer runs: then it stops it).
  // Until then it takes no room: dictate is the button at the end, on the primary.
  const sendShown = canSend || running || !canDictate;
  const sendProgress = useSharedValue(sendShown ? 1 : 0);
  useEffect(() => {
    sendProgress.value = withTiming(sendShown ? 1 : 0, { duration: 220 });
  }, [sendShown, sendProgress]);
  const dictateStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(sendProgress.value, [0, 1], [colors.accent, 'rgba(0,0,0,0)']),
  }));
  const sendSlotStyle = useAnimatedStyle(() => ({ width: sendProgress.value * SEND_SLOT }));
  const sendInnerStyle = useAnimatedStyle(() => ({
    opacity: sendProgress.value,
    transform: [{ translateX: (1 - sendProgress.value) * SEND_SLOT }],
  }));

  // Dictation: its text goes at the caret, at the end when the field had no focus.
  const selection = useRef(0);
  const [insertion, setInsertion] = useState(0);
  const textRef = useRef(text);
  textRef.current = text;
  const dictation = useDictation(dictationMode, notify, (heard) => {
    if (heard.trim()) setText(insertAt(textRef.current, insertion, heard.trim()));
  });
  const { voice } = dictation;
  const startDictation = () => {
    const at = inputRef.current?.isFocused() ? selection.current : textRef.current.length;
    setInsertion(at);
    return dictation.start();
  };

  // The line's room for the text, between the buttons: outgrown, the text takes the width.
  const [leftWidth, setLeftWidth] = useState(0);
  const [rightWidth, setRightWidth] = useState(0);
  const [cardWidth, setCardWidth] = useState(0);
  const [lines, setLines] = useState(1);
  const room = cardWidth - leftWidth - rightWidth - TOOLBAR_GAP * 2;
  const full = voice !== 'idle' || text.includes('\n') || (room > 0 && lines > 1);
  const preview = voice === 'idle' ? null : around(text, insertion, dictation.heard);
  const previewRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [hover, setHover] = useState<Target | null>(null);
  const press = useRef<Press | null>(null);
  // What a press lifted before recording started wants (the microphone's permission dialog).
  const pendingEnd = useRef<{ target: Target | null } | null>(null);
  const targetRects = useRef<Partial<Record<Target, Rect>>>({});
  const cancelRef = useRef<ViewRef>(null);
  const stopRef = useRef<ViewRef>(null);
  const sendRef = useRef<ViewRef>(null);
  const inverted = voice !== 'idle';
  const tone = inverted ? colors.accentText : colors.muted;

  const finishVoice = async (andSend: boolean) => {
    const dictated = await dictation.finish();
    const next = dictated ? insertAt(textRef.current, insertion, dictated) : textRef.current;
    setText(next);
    if (andSend && next.trim()) submit(next);
  };
  const cancelVoice = async () => {
    pendingEnd.current = null;
    await dictation.cancel();
  };
  const perform = (target: Target | null) => {
    if (target === 'cancel') void cancelVoice();
    else void finishVoice(target === 'send');
  };

  const hitTest = (x: number, y: number): Target | null => {
    for (const key of ['cancel', 'stop', 'send'] as Target[]) {
      const rect = targetRects.current[key];
      if (
        rect &&
        x >= rect.x - HIT_SLOP &&
        x <= rect.x + rect.width + HIT_SLOP &&
        y >= rect.y - HIT_SLOP &&
        y <= rect.y + rect.height + HIT_SLOP
      ) {
        return key;
      }
    }
    return null;
  };
  // The button under a held finger is picked at once: as the hold starts, and as the buttons'
  // places arrive.
  const refreshHover = () => {
    const current = press.current;
    if (!current?.held || current.onStop) return;
    const target = hitTest(current.x, current.y);
    if (target !== current.hover) {
      current.hover = target;
      setHover(target);
    }
  };

  // Recording, the buttons are where they are: measured for the hit test. A press that ended
  // before recording started acts now.
  useEffect(() => {
    if (voice !== 'recording') return;
    const timer = setTimeout(() => {
      const measure = (key: Target, node: ViewRef | null) =>
        node?.measureInWindow((x, y, width, height) => {
          targetRects.current[key] = { x, y, width, height };
          refreshHover();
        });
      measure('cancel', cancelRef.current);
      measure('stop', stopRef.current);
      measure('send', sendRef.current);
    }, 0);
    const pending = pendingEnd.current;
    pendingEnd.current = null;
    if (pending) perform(pending.target);
    return () => clearTimeout(timer);
  }, [voice]);

  const onPressDown = (x: number, y: number) => {
    if (voice === 'recording') {
      press.current = { x, y, held: false, onStop: true, hover: null };
      return;
    }
    if (voice === 'transcribing') return;
    const next: Press = { x, y, held: false, onStop: false, hover: null };
    next.timer = setTimeout(() => {
      if (press.current === next) {
        next.held = true;
        dictation.holdSwipe();
        refreshHover();
      }
    }, HOLD_MS);
    press.current = next;
    void startDictation().then((started) => {
      if (!started) pendingEnd.current = null;
    });
  };
  const onPressMove = (x: number, y: number) => {
    const current = press.current;
    if (!current) return;
    current.x = x;
    current.y = y;
    if (!current.held || current.onStop) return;
    const target = hitTest(x, y);
    if (target !== current.hover) {
      current.hover = target;
      setHover(target);
      if (target) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  };
  const onPressUp = (x: number, y: number) => {
    const current = press.current;
    press.current = null;
    dictation.releaseSwipe();
    if (!current) return;
    if (current.timer) clearTimeout(current.timer);
    setHover(null);
    if (current.onStop) {
      void finishVoice(false);
      return;
    }
    // A tap: dictation goes on until stop, cancel or send.
    if (!current.held) return;
    const target = hitTest(x, y);
    if (target) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (voice === 'recording') perform(target);
    else pendingEnd.current = { target };
  };
  // The gesture calls the latest render's handlers.
  const handlers = useRef({ down: onPressDown, move: onPressMove, up: onPressUp });
  handlers.current = { down: onPressDown, move: onPressMove, up: onPressUp };
  const pressGesture = useMemo(() => {
    const dispatch = (kind: 'down' | 'move' | 'up', x: number, y: number) =>
      handlers.current[kind](x, y);
    return Gesture.Pan()
      .minDistance(0)
      .onBegin((event) => {
        scheduleOnRN(dispatch, 'down', event.absoluteX, event.absoluteY);
      })
      .onUpdate((event) => {
        scheduleOnRN(dispatch, 'move', event.absoluteX, event.absoluteY);
      })
      .onFinalize((event) => {
        scheduleOnRN(dispatch, 'up', event.absoluteX, event.absoluteY);
      });
  }, []);

  // The `+` sheet, and the entity picker it opens.
  const [attaching, setAttaching] = useState(false);
  const [picking, setPicking] = useState<OfferedType>();
  const offered = useOfferedTypes(entitiesAllowed);
  const pick = (picker: () => Promise<PickedFile[]>) => async () => {
    setAttaching(false);
    try {
      attachments.add(await picker());
    } catch (error) {
      notify(error instanceof Error ? error.message : t.chat.unknownError);
    }
  };

  const closeEdit = () => {
    if (!editing) return;
    if (text === editing.text) {
      endEdit();
      onEditCancel();
      return;
    }
    Alert.alert(t.thread.discardTitle, t.thread.discardDescription, [
      { text: t.thread.keepEditing, style: 'cancel' },
      {
        text: t.thread.discard,
        style: 'destructive',
        onPress: () => {
          endEdit();
          onEditCancel();
        },
      },
    ]);
  };

  return (
    <View style={[styles.wrapper, { paddingBottom: insets.bottom + BOTTOM_ROOM }]}>
      {/* The messages fade out above the card, rather than stopping at its rounded corners. */}
      <LinearGradient
        pointerEvents="none"
        colors={[`${colors.background}00`, colors.background]}
        style={styles.fade}
      />
      <View style={[styles.editFrame, editing && { backgroundColor: editTint(colors.accent) }]}>
        {editing ? (
          <View style={styles.editHeader}>
            <Text style={[styles.editLabel, { color: colors.accent }]}>{t.thread.editing}</Text>
            <Pressable
              onPress={closeEdit}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t.thread.stopEditing}
              style={styles.editClose}
            >
              <XIcon size={16} color={colors.accent} />
            </Pressable>
          </View>
        ) : null}
        <View
          style={[
            styles.card,
            inverted
              ? { backgroundColor: colors.accent, borderColor: colors.accent }
              : { backgroundColor: colors.surfaceStrong, borderColor: colors.border },
          ]}
        >
          {chips ? (
            <View style={styles.chips}>
              {entities.entities.map((entity) => (
                <AttachmentChip
                  key={entity.key}
                  name={entity.title}
                  detail={entity.typeName}
                  icon={<AppLogo uri={entity.iconUrl} name={entity.provider.name} size={18} />}
                  onRemove={() => entities.remove(entity.key)}
                  removeLabel={t.thread.remove(entity.title)}
                />
              ))}
              {attachments.attachments.map((attachment) => (
                <PendingChip
                  key={attachment.key}
                  attachment={attachment}
                  onRemove={() => attachments.remove(attachment.key)}
                />
              ))}
            </View>
          ) : null}
          {chips && refusal ? (
            <Text style={[styles.refusal, { color: colors.danger }]}>{refusal}</Text>
          ) : null}

          {/* The text's width on one line, measured. */}
          <View
            pointerEvents="none"
            style={styles.measure}
            onLayout={(event) => setCardWidth(event.nativeEvent.layout.width)}
          >
            <Text
              style={[styles.input, styles.mirror, { width: Math.max(0, room) }]}
              onTextLayout={(event) => setLines(event.nativeEvent.lines.length)}
            >
              {text}
            </Text>
          </View>

          <View>
            {/* The text: on the toolbar's line, between its buttons; outgrown or dictated, above
                it. The same field either way, so it keeps its focus. */}
            <Animated.View
              layout={LinearTransition.duration(MOVE_MS)}
              style={
                full
                  ? styles.fullText
                  : [
                      styles.lineText,
                      {
                        marginLeft: leftWidth + TOOLBAR_GAP,
                        marginRight: rightWidth + TOOLBAR_GAP,
                      },
                    ]
              }
            >
              <TextInput
                ref={inputRef}
                value={text}
                onChangeText={setText}
                onSelectionChange={(event) => {
                  selection.current = event.nativeEvent.selection.end;
                }}
                editable={voice === 'idle'}
                placeholder={placeholder}
                placeholderTextColor={colors.muted}
                accessibilityLabel={editing ? t.chat.editMessage : placeholder}
                multiline
                style={[styles.input, { color: colors.text }, preview && styles.hidden]}
              />
              {preview ? (
                <ScrollView
                  ref={previewRef}
                  style={styles.preview}
                  onContentSizeChange={() => {
                    if (!preview.after) previewRef.current?.scrollToEnd();
                  }}
                >
                  <Text style={[styles.input, { color: colors.accentText }]}>
                    {preview.before}
                    {preview.lead}
                    {preview.addition ? (
                      <Text style={[styles.heard, { color: colors.accentText }]}>
                        {preview.addition}
                      </Text>
                    ) : (
                      <MicrophoneIcon size={16} color={colors.accentText} style={styles.heard} />
                    )}
                    {preview.trail}
                    {preview.after}
                  </Text>
                </ScrollView>
              ) : null}
            </Animated.View>

            <View style={styles.toolbar} pointerEvents="box-none">
              <View
                style={styles.group}
                onLayout={(event) => setLeftWidth(event.nativeEvent.layout.width)}
              >
                {voice !== 'idle' ? (
                  <IconButton
                    buttonRef={cancelRef}
                    icon={XIcon}
                    label={t.thread.cancelDictation}
                    tone={tone}
                    onPress={() => void cancelVoice()}
                    disabled={voice === 'transcribing'}
                    highlighted={hover === 'cancel'}
                  />
                ) : editing ? null : (
                  <IconButton
                    icon={PlusIcon}
                    label={t.chat.attach}
                    tone={tone}
                    onPress={() => setAttaching(true)}
                    disabled={disabled}
                  />
                )}
              </View>

              {voice !== 'idle' ? (
                <View style={styles.middle}>
                  <DictationWaveform
                    meter={dictation.meter}
                    transcribing={voice === 'transcribing'}
                    tone={colors.accentText}
                  />
                </View>
              ) : null}

              <View
                style={[styles.group, voice !== 'idle' && styles.dictating]}
                onLayout={(event) => setRightWidth(event.nativeEvent.layout.width)}
              >
                {canDictate ? (
                  <GestureDetector gesture={pressGesture}>
                    <Animated.View
                      accessibilityRole="button"
                      accessibilityLabel={
                        voice === 'idle' ? t.thread.dictate : t.thread.stopDictation
                      }
                      accessibilityHint={voice === 'idle' ? t.thread.dictateHint : undefined}
                      style={[
                        styles.iconButton,
                        voice === 'idle' && dictateStyle,
                        voice === 'transcribing' && styles.faded,
                      ]}
                    >
                      <View ref={stopRef} collapsable={false} style={styles.fill}>
                        <Lift active={hover === 'stop'} style={styles.fill}>
                          {voice === 'idle' ? (
                            <MicrophoneIcon
                              size={ICON_SIZE}
                              color={sendShown ? colors.muted : colors.accentText}
                            />
                          ) : (
                            <StopIcon size={14} color={tone} weight="fill" />
                          )}
                        </Lift>
                      </View>
                    </Animated.View>
                  </GestureDetector>
                ) : null}

                {voice !== 'idle' ? (
                  <Pressable
                    ref={sendRef}
                    onPress={() => void finishVoice(true)}
                    disabled={voice === 'transcribing'}
                    accessibilityRole="button"
                    accessibilityLabel={t.thread.sendDictation}
                    style={[styles.send, voice === 'transcribing' && styles.faded]}
                  >
                    <Lift
                      active={hover === 'send'}
                      style={[styles.send, { backgroundColor: colors.accentText }]}
                    >
                      <ArrowUpIcon size={ICON_SIZE} color={colors.accent} weight="bold" />
                    </Lift>
                  </Pressable>
                ) : (
                  <Animated.View style={[styles.sendSlot, sendSlotStyle]}>
                    <Animated.View style={[styles.sendInner, sendInnerStyle]}>
                      {stopping ? (
                        <Pressable
                          onPress={onStop}
                          accessibilityRole="button"
                          accessibilityLabel={t.thread.stop}
                          style={[styles.send, { backgroundColor: colors.text }]}
                        >
                          <StopIcon size={14} color={colors.background} weight="fill" />
                        </Pressable>
                      ) : (
                        <Pressable
                          onPress={() => submit()}
                          disabled={!canSend}
                          accessibilityRole="button"
                          accessibilityLabel={t.chat.send}
                          style={[
                            styles.send,
                            { backgroundColor: colors.accent },
                            !canSend && styles.faded,
                          ]}
                        >
                          <ArrowUpIcon size={ICON_SIZE} color={colors.accentText} weight="bold" />
                        </Pressable>
                      )}
                    </Animated.View>
                  </Animated.View>
                )}
              </View>
            </View>
          </View>
        </View>
      </View>

      <ActionSheet visible={attaching} onClose={() => setAttaching(false)}>
        {attachments.full ? null : (
          <>
            <ActionSheetOption
              label={t.thread.photos}
              icon={ImageIcon}
              onPress={pick(pickPhotos)}
            />
            <ActionSheetOption
              label={t.thread.camera}
              icon={CameraIcon}
              onPress={pick(takePhoto)}
            />
            <ActionSheetOption
              label={t.thread.files}
              icon={FileIcon}
              onPress={pick(pickDocuments)}
            />
          </>
        )}
        {entities.remaining <= 0
          ? null
          : offered.map((type) => (
              <ActionSheetOption
                key={type.id}
                label={t.chat.addEntities(type.plural)}
                icon={entityIcon(type)}
                onPress={() => {
                  setAttaching(false);
                  setPicking(type);
                }}
              />
            ))}
      </ActionSheet>
      <EntityPicker
        type={picking}
        title={picking ? t.chat.addEntities(picking.plural) : ''}
        max={entities.remaining}
        onPick={(picked, type) => entities.add(picked, type)}
        onClose={() => setPicking(undefined)}
      />
    </View>
  );
}

/** An option's icon for a type: its app's logo, at the size of the sheet's icons. */
function entityIcon(type: OfferedType): ComponentType<IconProps> {
  return function TypeIcon() {
    return <AppLogo uri={type.provider.iconUrl} name={type.provider.name} size={18} />;
  };
}

/** A file that can't go: too large, unreadable without a computer, or not uploaded. */
function isRefused({ status }: PendingAttachment): boolean {
  return status === 'tooLarge' || status === 'unsupported' || status === 'failed';
}

/** Why a file can't go, if one can't. */
function useRefusal(attachments: readonly PendingAttachment[]): string | undefined {
  const t = useMessages().chat;
  const refused = attachments.find((attachment) => isRefused(attachment));
  if (!refused) return undefined;
  if (refused.status === 'unsupported') return t.attachmentUnsupported(refused.name);
  return refused.status === 'tooLarge'
    ? t.attachmentTooLarge(refused.name, MAX_ATTACHMENT_BYTES / BYTES_PER_MEGABYTE)
    : t.attachmentFailed(refused.name, refused.error ?? t.unknownError);
}

/** A file attached to the message being written: a picture once uploaded shows itself. */
function PendingChip({
  attachment,
  onRemove,
}: {
  attachment: PendingAttachment;
  onRemove: () => void;
}) {
  const t = useMessages().thread;
  const { file } = attachment;
  const image = file?.contentType.startsWith('image/') ?? false;
  const thumbnail = useAppImage(file && image ? fileContentUrl(file.id) : undefined);
  return (
    <AttachmentChip
      name={attachment.name}
      thumbnail={thumbnail}
      uploading={attachment.status === 'uploading'}
      invalid={isRefused(attachment)}
      onRemove={onRemove}
      removeLabel={t.remove(attachment.name)}
    />
  );
}

function IconButton({
  buttonRef,
  icon: Icon,
  label,
  onPress,
  disabled = false,
  tone,
  highlighted = false,
}: {
  buttonRef?: Ref<ViewRef>;
  icon: ComponentType<IconProps>;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone: string;
  highlighted?: boolean;
}) {
  return (
    <Pressable
      ref={buttonRef}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.iconButton, disabled && styles.faded]}
    >
      <Lift active={highlighted}>
        <Icon size={ICON_SIZE} color={tone} />
      </Lift>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: { paddingHorizontal: 12, gap: 8 },
  // Above the composer, over the messages: the room the gradient takes.
  fade: { position: 'absolute', top: -FADE_HEIGHT, left: 0, right: 0, height: FADE_HEIGHT },
  // Transparent and without padding when not editing; the card's radius.
  editFrame: { borderRadius: 24 },
  editHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 16,
    paddingRight: 12,
    paddingVertical: 8,
  },
  editLabel: { fontSize: 13, fontWeight: '600' },
  editClose: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 24,
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 8,
    gap: 6,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  refusal: { fontSize: 12, paddingHorizontal: 4 },
  // One line is the buttons' height (36): 22 of text, 7 above and under. It grows with its text
  // (no flex basis: a zero basis pins a multiline input to its minimum) up to five lines; past
  // them, the text scrolls inside it.
  input: {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 36,
    maxHeight: 124,
    fontSize: 16,
    lineHeight: 22,
    paddingHorizontal: 6,
    paddingTop: 7,
    paddingBottom: 7,
    textAlignVertical: 'top',
  },
  // Without a waveform, its buttons stand at both ends, the line's text between them.
  toolbar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: TOOLBAR_GAP,
  },
  // On the line: pulled down under the toolbar, which lets touches through to it.
  lineText: { marginBottom: -36 },
  fullText: { marginBottom: 6 },
  // Out of the card's flow (no gap for it), across its width.
  measure: { position: 'absolute', top: 0, left: 10, right: 10, height: 0, overflow: 'hidden' },
  mirror: { position: 'absolute', opacity: 0, maxHeight: undefined },
  hidden: { display: 'none' },
  preview: { maxHeight: 124 },
  heard: { fontStyle: 'italic', opacity: 0.65 },
  // No gap here: a gap would count the send slot while it's empty.
  group: { flexDirection: 'row', alignItems: 'center' },
  dictating: { gap: 6 },
  middle: { flex: 1, minWidth: 0 },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fill: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  send: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  sendSlot: { height: 36, overflow: 'hidden', justifyContent: 'center' },
  sendInner: { width: 36, marginLeft: 8 },
  faded: { opacity: 0.35 },
});
