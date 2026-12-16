import { HomePane } from '@/home/home-pane';
import { PanelPane } from '@/panel/panel-pane';
import { Sidebar } from '@/sidebar/sidebar';
import { SpatialLayout } from '@/spatial/spatial-layout';
import { useSpatialState } from '@/spatial/store';

/**
 * Artemis's one screen: the sidebar, the home and the panel, side by side. The screens pushed over
 * it (the search, the settings, an agent's form) are stack screens of their own.
 */
export default function SpatialScreen() {
  const { panel } = useSpatialState();
  return (
    <SpatialLayout sidebar={<Sidebar />} home={<HomePane />} panel={<PanelPane target={panel} />} />
  );
}
