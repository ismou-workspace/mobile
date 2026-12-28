import { useAppImage, useNativePlatform } from '@ismou-workspace/mobile-platform';
import { colors, radii } from '@ismou-workspace/mobile-ui';
import { ImageBrokenIcon } from 'phosphor-react-native';
import { useEffect, useState } from 'react';
import { Image, type ImageStyle, type StyleProp, View } from 'react-native';

/** The full address of a picture the server names by a path or by a whole address. */
export function usePictureUrl(url: string | null | undefined): string | undefined {
  const { transport } = useNativePlatform();
  if (!url) return undefined;
  return url.startsWith('/') ? transport.url(url) : url;
}

/**
 * The headers Artemis's own pictures need (the session's token), `undefined` until known: what
 * the viewer opens them with.
 */
export function useSessionHeaders(): Record<string, string> | undefined {
  const { transport } = useNativePlatform();
  const [headers, setHeaders] = useState<Record<string, string>>();
  useEffect(() => {
    let current = true;
    void transport.authorization().then((found) => {
      if (current) setHeaders(found);
    });
    return () => {
      current = false;
    };
  }, [transport]);
  return headers;
}

/**
 * A picture Artemis serves (a file, a picture of the web through it), loaded with the session; a
 * tile with a broken picture when it can't be.
 */
export function AppPicture({
  url,
  style,
  fit = 'cover',
  label,
  onLoad,
}: {
  url: string;
  style: StyleProp<ImageStyle>;
  fit?: 'cover' | 'contain';
  label?: string;
  onLoad?: (size: { width: number; height: number }) => void;
}) {
  const source = useAppImage(url);
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <View
        style={[
          style,
          {
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.mist,
            borderRadius: radii.image,
          },
        ]}
        accessibilityLabel={label}
      >
        <ImageBrokenIcon size={22} color={colors.grey} />
      </View>
    );
  }
  if (!source) return <View style={style} />;
  return (
    <Image
      source={source}
      style={style}
      resizeMode={fit}
      accessibilityLabel={label}
      onError={() => setFailed(true)}
      onLoad={(event) => onLoad?.(event.nativeEvent.source)}
    />
  );
}
