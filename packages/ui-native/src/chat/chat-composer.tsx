import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { type ComponentRef, type ReactNode, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { IconButton } from '../components/button';
import { Text, textStyle } from '../components/text';
import { messages } from '../i18n';
import { ArrowUp, Check, Microphone, Stop, X } from '../icons';
import { radius, space, useTheme } from '../theme/theme';

/** Dictation: what the person says, recorded, then written into the message. */
export type ChatComposerDictation = {
  /** Turns a recording (a local file's address) into text: a speech-to-text service. */
  transcribe: (uri: string) => Promise<string>;
  /** The microphone was refused, or the recording could not be transcribed. */
  onError?: (error: unknown) => void;
};

export type ChatComposerProps = {
  value: string;
  onValueChange: (value: string) => void;
  /** Sends `text` (the value, or the value with what was just dictated). */
  onSubmit: (text: string) => void;
  /** An answer is being written: the send button becomes a stop button calling `onStop`. */
  running?: boolean;
  onStop?: () => void;
  /** Whether the message may be sent: something written, attachments ready. */
  canSubmit?: boolean;
  /** A microphone button: people may speak their message. */
  dictation?: ChatComposerDictation;
  placeholder?: string;
  /** Above the text: the attachments, as `AttachmentChip`s. */
  attachments?: ReactNode;
  /** Bottom start, before the send button: an attach button, choices for the answer. */
  tools?: ReactNode;
  disabled?: boolean;
  autoFocus?: boolean;
};

/** `addition` after `value`, a space between where words would touch. */
const joined = (value: string, addition: string) =>
  !value ? addition : `${value}${/\s$/.test(value) ? '' : ' '}${addition}`;

/** How many level bars the waveform keeps: the last few seconds. */
const BARS = 36;

/**
 * Where a message to an assistant is written: the text grows with what is typed, the attachments
 * sit above it, the tools and the send button under it. With `dictation`, people may speak
 * instead: the bar then becomes a cancel button, their voice's waveform, a button writing what
 * they said, and one sending it at once.
 */
export function ChatComposer({
  value,
  onValueChange,
  onSubmit,
  running = false,
  onStop,
  canSubmit = value.trim() !== '',
  dictation,
  placeholder,
  attachments,
  tools,
  disabled = false,
  autoFocus = false,
}: ChatComposerProps) {
  const theme = useTheme();
  const { ink, primary } = theme;
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true });
  const recording = useAudioRecorderState(recorder, 80);
  const [dictating, setDictating] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [levels, setLevels] = useState<number[]>([]);
  const sendable = canSubmit && !running && !disabled && !dictating;

  // The voice's level, from its loudness (decibels, -60 and below being silence).
  const metering = recording.metering;
  useEffect(() => {
    if (!dictating || metering === undefined) return;
    const level = Math.min(1, Math.max(0.06, (metering + 60) / 60));
    setLevels((it) => [...it.slice(-(BARS - 1)), level]);
  }, [dictating, metering]);

  const startDictation = async () => {
    try {
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) throw new Error(messages.chat.microphoneRefused);
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setLevels([]);
      setDictating(true);
    } catch (error) {
      dictation?.onError?.(error);
    }
  };

  /** Ends the dictation: what was said is written after the text, then maybe sent. */
  const endDictation = async (outcome: 'cancel' | 'write' | 'send') => {
    if (!dictation || transcribing) return;
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false });
    } catch {
      // Already stopped.
    }
    const uri = recorder.uri;
    if (outcome === 'cancel' || !uri) {
      setDictating(false);
      return;
    }
    setTranscribing(true);
    try {
      const said = (await dictation.transcribe(uri)).trim();
      const text = said ? joined(value, said) : value;
      onValueChange(text);
      if (outcome === 'send' && text.trim() && !running && !disabled) onSubmit(text);
    } catch (error) {
      dictation.onError?.(error);
    } finally {
      setTranscribing(false);
      setDictating(false);
    }
  };

  const seconds = Math.floor((recording.durationMillis ?? 0) / 1000);

  return (
    <View style={[styles.composer, { backgroundColor: ink.card, borderColor: ink.border }]}>
      {attachments ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.attachments}
          keyboardShouldPersistTaps="handled"
        >
          {attachments}
        </ScrollView>
      ) : null}
      <TextInput
        ref={input}
        value={value}
        onChangeText={onValueChange}
        placeholder={placeholder}
        placeholderTextColor={ink.mutedForeground}
        multiline
        editable={!disabled && !dictating}
        autoFocus={autoFocus}
        cursorColor={primary.solid}
        selectionColor={primary.light}
        style={[textStyle('body'), styles.input, { color: ink.foreground }]}
      />
      {dictating ? (
        <View style={styles.bar}>
          <IconButton
            icon={X}
            label={messages.chat.dictationCancel}
            disabled={transcribing}
            onPress={() => void endDictation('cancel')}
          />
          <View style={styles.waveform}>
            {transcribing ? (
              <>
                <ActivityIndicator size="small" color={primary.solid} />
                <Text variant="small" tone="muted">
                  {messages.chat.transcribing}
                </Text>
              </>
            ) : (
              <>
                <View style={[styles.dot, { backgroundColor: theme.tone('danger').solid }]} />
                <View style={styles.bars}>
                  {levels.map((level, index) => (
                    <View
                      // biome-ignore lint/suspicious/noArrayIndexKey: the bars only ever shift: their place is their key.
                      key={index}
                      style={[
                        styles.level,
                        { height: 4 + level * 24, backgroundColor: primary.solid },
                      ]}
                    />
                  ))}
                </View>
                <Text variant="small" tone="muted">
                  {`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`}
                </Text>
              </>
            )}
          </View>
          <IconButton
            icon={Check}
            label={messages.chat.dictationWrite}
            disabled={transcribing}
            onPress={() => void endDictation('write')}
          />
          <RoundButton
            icon="send"
            label={messages.chat.dictationSend}
            disabled={transcribing || running || disabled}
            onPress={() => void endDictation('send')}
          />
        </View>
      ) : (
        <View style={styles.bar}>
          <View style={styles.tools}>{tools}</View>
          {dictation && !running ? (
            <IconButton
              icon={Microphone}
              label={messages.chat.dictate}
              disabled={disabled}
              onPress={() => void startDictation()}
            />
          ) : null}
          {running ? (
            <RoundButton icon="stop" label={messages.chat.stop} onPress={() => onStop?.()} />
          ) : (
            <RoundButton
              icon="send"
              label={messages.chat.send}
              disabled={!sendable}
              onPress={() => onSubmit(value)}
            />
          )}
        </View>
      )}
    </View>
  );
}

/** The send or stop button: a disc of the primary. */
function RoundButton({
  icon,
  label,
  onPress,
  disabled = false,
}: {
  icon: 'send' | 'stop';
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { primary, ink } = useTheme();
  const fill = disabled ? ink.muted : primary.solid;
  const glyph = disabled ? ink.mutedForeground : primary.onSolid;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.round, { backgroundColor: pressed ? primary.dark : fill }]}
    >
      {icon === 'send' ? (
        <ArrowUp size={20} color={glyph} weight="bold" />
      ) : (
        <Stop size={16} color={glyph} weight="fill" />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  composer: {
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    paddingTop: space.sm,
    paddingBottom: 6,
    gap: space.xs,
  },
  attachments: { gap: space.sm, paddingHorizontal: 12 },
  input: {
    minHeight: 44,
    maxHeight: 168,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    textAlignVertical: 'top',
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    gap: space.xs,
    minHeight: 44,
  },
  tools: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.xs },
  waveform: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm, minWidth: 0 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  bars: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 2,
    overflow: 'hidden',
    height: 28,
  },
  level: { width: 3, borderRadius: 2 },
  round: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
