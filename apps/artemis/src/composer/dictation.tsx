import {
  createTranscriptionSession,
  LIVE_TRANSCRIPTION_RATE,
  type LiveTranscription,
  openLiveTranscription,
  transcribe,
} from '@ismou-workspace/artemis-contracts/client';
import { colors, Text, tint } from '@ismou-workspace/mobile-ui';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioStream,
} from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMessages } from '@/translations';

/** The live waveform: one sample per tick, one 2 px bar per sample, 2 px apart. */
const SAMPLE_MS = 60;
const BAR_STEP = 4;
const MAX_SAMPLES = 1000;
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
  /** Android no longer asks for the microphone. */
  onBlocked: () => void,
): Dictation {
  const t = useMessages().composer;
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

  useEffect(() => () => live.current?.cancel(), []);

  const failureOf = (error: unknown) =>
    error instanceof Error && error.message ? `${t.dictFailed}: ${error.message}` : t.dictFailed;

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
        if (!permission.canAskAgain) onBlocked();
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
      onError(error instanceof Error ? error.message : t.dictFailed);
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
      if (!uri) throw new Error(t.dictFailed);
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
  };
}

/**
 * The live recording: a scrolling row of the microphone's levels (the newest on the right) and
 * the time. Transcribing, the bars stay still and the label replaces the time.
 */
export function DictationWaveform({
  meter,
  transcribing,
  hint,
}: {
  meter: () => Meter;
  transcribing: boolean;
  /** Said beside the time: how to cancel a held recording. */
  hint?: string;
}) {
  const t = useMessages().composer;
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
      <View
        style={[styles.dot, { backgroundColor: transcribing ? colors.grey : tint('coral').ink }]}
      />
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
              { height: `${Math.round(12 + level * 88)}%`, backgroundColor: colors.ink },
            ]}
          />
        ))}
      </View>
      <Text variant="small">{transcribing ? t.transcribing : timer}</Text>
      {hint ? (
        <Text variant="small" numberOfLines={1}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  waveform: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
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
});
