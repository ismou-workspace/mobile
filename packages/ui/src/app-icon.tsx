import { type AppIconId, appIconSvg } from '@ismou-workspace/ui/brand';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { Artemis } from './artemis';

export type { AppIconId };

/** Where Artemis stands on her tile, as shares of its side. */
const HER = { at: '11%', size: 0.78 } as const;

/** Her tile without the picture, which `Artemis` draws over it: the PNG, which every renderer reads. */
const ground = (xml: string) => xml.replace(/<svg x=.*<\/svg>(?=<\/svg>$)/, '');

/** An app's icon as the suite draws it: the same as on the web and on the launcher. */
export function AppIcon({
  app,
  size = 88,
  label,
}: {
  app: AppIconId;
  size?: number;
  /** The app's name, for screen readers; leave out when its name is written next to it. */
  label?: string;
}) {
  const xml = useMemo(() => {
    const drawn = appIconSvg(app, { size });
    return app === 'artemis' ? ground(drawn) : drawn;
  }, [app, size]);
  return (
    <View
      style={{ width: size, height: size }}
      accessible={label !== undefined}
      accessibilityRole="image"
      accessibilityLabel={label}
    >
      <SvgXml xml={xml} width={size} height={size} />
      {app === 'artemis' ? (
        <View style={styles.her}>
          <Artemis size={size * HER.size} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ her: { position: 'absolute', left: HER.at, top: HER.at } });
