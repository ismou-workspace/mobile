import {
  createTranscriptionSession,
  LIVE_TRANSCRIPTION_RATE,
  type LiveTranscription,
  openLiveTranscription,
  transcribe,
} from '@ismou-workspace/artemis-contracts/client';
import { acquireSwipeLock, Text, useColors } from '@ismou-workspace/mobile-ui';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioStream,
} from 'expo-audio';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useMessages } from '@/translations';

/** The live waveform: one sample per tick, one 2 px bar per sample, 2 px apart. */
const SAMPLE_MS = 60;
const BAR_STEP = 4;
const MAX_SAMPLES = 1000;
/** The button under a held finger zooms by 75% and rises by 120% of its 36 px, on a spring. */
const LIFT_SCALE = 1.75;
const LIFT_PX = 36 * 1.2;

export type Voice = 'idle' | 'recording' | 'transcribing';

/** How people dictate here (`Capabilities.dictation`). */
export type DictationMode = 'live' | 'recorded' | null;

/** The microphone right now: its loudness from 0 to 1, and for how long it has listened. */
export interface Meter {
  level: number;
  millis: number;
}

export interface Dictation {
  voice: Voice;
  /** What was heard so far, when written as it is said (`live`); empty otherwise. */
  heard: string;
  meter: () => Meter;
  /** Starts listening; `false` when it couldn't (the microphone refused). */
  start: () => Promise<boolean>;
  /** Stops, and gives what was said (empty when nothing was, or it failed: told). */
  finish: () => Promise<string>;
  cancel: () => Promise<void>;
  /** Holds the drawer's swipe while a dictation press is down. */
  holdSwipe: () => void;
  releaseSwipe: () => void;
}

/** Microphone loudness from 0 to 1, from its level in decibels (about -60 silent, 0 loudest). */
function levelOf(decibels: number | undefined): number {
  if (decibels === undefined) return 0;
  return Math.min(1, Math.max(0, (decibels + 60) / 50));
}

/** The loudness of samples from -1 to 1, on the same scale. */
function loudnessOf(samples: Float32Array): number {
  let sum = 0;
  for (const sample of samples) sum += sample * sample;
  const rms = Math.sqrt(sum / Math.max(1, samples.length));
  return levelOf(20 * Math.log10(Math.max(rms, 0.000_01)));
}

/**
 * What the person dictates, as Artemis's administrators chose: written as they speak (`live`,
 * the microphone's samples to OpenAI) or recorded on the phone and written once done
 * (`recorded`). Failures are told, briefly; `onFailed` gets what a live one had heard when it
 * breaks off.
 */
export function useDictation(
  mode: DictationMode,
  onError: (message: string) => void,
  onFailed: (heard: string) => void,
): Dictation {
  const t = useMessages();
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true });
  const [voice, setVoice] = useState<Voice>('idle');
  const [heard, setHeard] = useState('');
  const live = useRef<LiveTranscription | null>(null);
  const liveMeter = useRef({ level: 0, since: 0 });
  const latestHeard = useRef('');
  const { stream } = useAudioStream({
    sampleRate: LIVE_TRANSCRIPTION_RATE,
    channels: 1,
    encoding: 'float32',
    onBuffer: (buffer) => {
      const samples = new Float32Array(buffer.data);
      liveMeter.current.level = loudnessOf(samples);
      live.current?.append(samples, buffer.sampleRate);
    },
  });

  // While a dictation press is held, the drawer's sideways swipe is off.
  const swipeHold = useRef<(() => void) | null>(null);
  const releaseSwipe = () => {
    swipeHold.current?.();
    swipeHold.current = null;
  };
  useEffect(
    () => () => {
      releaseSwipe();
      live.current?.cancel();
    },
    [],
  );

  const failureOf = (error: unknown) =>
    error instanceof Error && error.message
      ? `${t.chat.dictationFailed}: ${error.message}`
      : t.chat.dictationFailed;

  /** The live transcription over, its microphone released. */
  function endLive() {
    live.current = null;
    stream.stop();
    latestHeard.current = '';
    setHeard('');
  }

  async function start(): Promise<boolean> {
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        onError(t.thread.microphoneDenied);
        return false;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      if (mode === 'live') {
        liveMeter.current = { level: 0, since: Date.now() };
        live.current = openLiveTranscription(
          async () => (await createTranscriptionSession()).secret,
          {
            onText: (text) => {
              latestHeard.current = text;
              setHeard(text);
            },
            onError: (error) => {
              const kept = latestHeard.current;
              endLive();
              setVoice('idle');
              onFailed(kept);
              onError(failureOf(error));
            },
          },
        );
        await stream.start();
      } else {
        await recorder.prepareToRecordAsync();
        recorder.record();
      }
      setVoice('recording');
      return true;
    } catch (error) {
      live.current?.cancel();
      endLive();
      onError(error instanceof Error ? error.message : t.chat.dictationFailed);
      return false;
    }
  }

  async function finish(): Promise<string> {
    setVoice('transcribing');
    try {
      const listening = live.current;
      if (listening) {
        stream.stop();
        return (await listening.finish()).trim();
      }
      await recorder.stop();
      const uri = recorder.uri;
      if (!uri) throw new Error(t.chat.dictationFailed);
      const text = await transcribe({ uri, name: 'dictation.m4a', type: 'audio/mp4' });
      return text.trim();
    } catch (error) {
      onError(failureOf(error));
      return latestHeard.current.trim();
    } finally {
      if (live.current) endLive();
      setVoice('idle');
    }
  }

  async function cancel() {
    if (live.current) {
      live.current.cancel();
      endLive();
    } else await recorder.stop().catch(() => undefined);
    setVoice('idle');
  }

  return {
    voice,
    heard,
    meter: () => {
      if (live.current) {
        const { level, since } = liveMeter.current;
        return { level, millis: Date.now() - since };
      }
      const status = recorder.getStatus();
      return { level: levelOf(status.metering), millis: status.durationMillis };
    },
    start,
    finish,
    cancel,
    holdSwipe: () => {
      swipeHold.current ??= acquireSwipeLock();
    },
    releaseSwipe,
  };
}

/**
 * The live recording: a scrolling row of the microphone's levels (the newest on the right) and
 * the time. Transcribing, the bars stay still and the label replaces the time.
 */
export function DictationWaveform({
  meter,
  transcribing,
  tone,
}: {
  meter: () => Meter;
  transcribing: boolean;
  tone: string;
}) {
  const colors = useColors();
  const t = useMessages().thread;
  const [slots, setSlots] = useState(0);
  const samplesRef = useRef<number[]>([]);
  const [samples, setSamples] = useState<number[]>([]);
  const [millis, setMillis] = useState(0);
  const read = useRef(meter);
  read.current = meter;

  // One sample per tick while listening.
  useEffect(() => {
    if (transcribing) return;
    const timer = setInterval(() => {
      const { level, millis: elapsed } = read.current();
      const list = samplesRef.current;
      list.push(level);
      if (list.length > MAX_SAMPLES) list.splice(0, list.length - MAX_SAMPLES);
      setSamples(list.slice());
      setMillis(elapsed);
    }, SAMPLE_MS);
    return () => clearInterval(timer);
  }, [transcribing]);

  const visible = slots > 0 ? samples.slice(-slots) : [];
  const padded = [
    ...Array.from({ length: Math.max(0, slots - visible.length) }, () => 0),
    ...visible,
  ];
  const seconds = Math.floor(millis / 1000);
  const timer = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  return (
    <View
      style={[styles.waveform, transcribing && styles.frozen]}
      accessibilityLabel={transcribing ? t.transcribing : t.recording}
    >
      <View style={[styles.dot, { backgroundColor: transcribing ? tone : colors.danger }]} />
      <View
        style={styles.bars}
        onLayout={(event) =>
          setSlots(Math.max(1, Math.floor((event.nativeEvent.layout.width + 2) / BAR_STEP)))
        }
      >
        {padded.map((level, index) => (
          <View
            key={index}
            style={[
              styles.bar,
              { height: `${Math.round(12 + level * 88)}%`, backgroundColor: tone },
            ]}
          />
        ))}
      </View>
      <Text style={[styles.timer, { color: tone }]}>{transcribing ? t.transcribing : timer}</Text>
    </View>
  );
}

/**
 * The button under a held finger: it springs up and zooms, with a short squash and stretch as it
 * is picked up and let go. A button appearing doesn't bounce.
 */
export function Lift({
  active,
  style,
  children,
}: {
  active: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const progress = useSharedValue(0);
  const wobble = useSharedValue(0);
  const mounted = useRef(false);
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    progress.value = withSpring(active ? 1 : 0, { damping: 12, stiffness: 260, mass: 0.7 });
    wobble.value = withSequence(
      withTiming(1, { duration: 70 }),
      withSpring(0, { damping: 5, stiffness: 320, mass: 0.6 }),
    );
  }, [active, progress, wobble]);
  const animated = useAnimatedStyle(() => {
    const scale = 1 + (LIFT_SCALE - 1) * progress.value;
    const deform = 0.14 * wobble.value;
    return {
      transform: [
        { translateY: -LIFT_PX * progress.value },
        { scaleX: scale * (1 - deform) },
        { scaleY: scale * (1 + deform) },
      ],
    };
  });
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  waveform: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 4,
  },
  frozen: { opacity: 0.6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  bars: {
    flex: 1,
    minWidth: 0,
    height: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 2,
    overflow: 'hidden',
  },
  bar: { width: 2, borderRadius: 1, opacity: 0.7 },
  timer: { fontFamily: 'monospace', fontSize: 13, fontVariant: ['tabular-nums'] },
});
