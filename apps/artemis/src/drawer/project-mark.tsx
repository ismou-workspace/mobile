import type { ProjectColor } from '@ismou-workspace/artemis-contracts';
import { PROJECT_COLOR_HEX } from '@ismou-workspace/mobile-ui';
import { FolderSimpleIcon } from 'phosphor-react-native';
import { View } from 'react-native';

/** A project's mark: a folder, filled with its colour. */
export function ProjectMark({ color, size = 18 }: { color: ProjectColor; size?: number }) {
  return <FolderSimpleIcon size={size} color={PROJECT_COLOR_HEX[color]} weight="fill" />;
}

/** A thin bar of a project's colour, before the title of one of its conversations. */
export function ProjectBar({ color, height = 16 }: { color: ProjectColor; height?: number }) {
  return (
    <View
      style={{ width: 3, height, borderRadius: 2, backgroundColor: PROJECT_COLOR_HEX[color] }}
    />
  );
}
