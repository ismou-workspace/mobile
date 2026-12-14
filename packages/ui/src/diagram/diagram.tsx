import { useSharedMessages } from '@ismou-workspace/translations/react';
import { useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { Text } from '../text';
import { useColors } from '../theme';

/** Mermaid, the web's version, loaded in the diagram's page (it is large). */
const MERMAID_SCRIPT = 'https://cdn.jsdelivr.net/npm/mermaid@12.4.1/dist/mermaid.min.js';

const MIN_HEIGHT = 80;
const MAX_HEIGHT = 640;
const PENDING_HEIGHT = 160;

/** The page drawing one diagram. Its source goes as a JSON string: it can't leave the script. */
function diagramPage(source: string, textColor: string): string {
  const safeSource = JSON.stringify(source).replace(/</g, '\\u003c');
  return `<!doctype html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  html, body { margin: 0; padding: 0; background: transparent; color: ${textColor}; font-family: sans-serif; }
  #out { display: flex; justify-content: center; }
  #out svg { max-width: 100%; height: auto; }
</style>
<script src="${MERMAID_SCRIPT}"></script>
</head><body><div id="out"></div><script>
  function post(payload) { window.ReactNativeWebView.postMessage(JSON.stringify(payload)); }
  try {
    mermaid.initialize({ startOnLoad: false, securityLevel: "strict", theme: "neutral", suppressErrorRendering: true });
    mermaid.render("diagram", ${safeSource})
      .then(function (result) {
        document.getElementById("out").innerHTML = result.svg;
        post({ height: document.body.scrollHeight });
      })
      .catch(function () { post({ failed: true }); });
  } catch (error) { post({ failed: true }); }
</script></body></html>`;
}

export interface DiagramProps {
  /** The diagram, in Mermaid's language (`flowchart LR; A --> B`). */
  source: string;
  /** Its source is still arriving: a placeholder shows until it is whole. */
  pending?: boolean;
}

/** A Mermaid diagram, drawn in a web view the height of the drawing. */
export function Diagram({ source, pending = false }: DiagramProps) {
  const colors = useColors();
  const t = useSharedMessages().ui.diagram;
  const [height, setHeight] = useState(PENDING_HEIGHT);
  const [failed, setFailed] = useState(false);
  const page = useMemo(() => diagramPage(source, colors.text), [source, colors.text]);
  const card = [styles.card, { borderColor: colors.border, backgroundColor: colors.surface }];

  if (pending) {
    return (
      <View style={[card, styles.pending]}>
        <ActivityIndicator color={colors.muted} />
      </View>
    );
  }
  if (failed) {
    return (
      <View style={[card, styles.padded]}>
        <Text style={{ color: colors.muted }}>{t.failed}</Text>
      </View>
    );
  }

  const onMessage = (event: WebViewMessageEvent) => {
    try {
      const payload = JSON.parse(event.nativeEvent.data) as { height?: number; failed?: boolean };
      if (payload.failed) setFailed(true);
      else if (payload.height) {
        setHeight(Math.min(Math.max(payload.height, MIN_HEIGHT), MAX_HEIGHT));
      }
    } catch {
      setFailed(true);
    }
  };

  return (
    <View style={[card, styles.padded]}>
      <View style={{ height }}>
        <WebView
          originWhitelist={['*']}
          source={{ html: page }}
          onMessage={onMessage}
          scrollEnabled={false}
          javaScriptEnabled
          style={styles.transparent}
          containerStyle={styles.transparent}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 14, overflow: 'hidden' },
  pending: { height: PENDING_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  padded: { padding: 8 },
  transparent: { backgroundColor: 'transparent' },
});
