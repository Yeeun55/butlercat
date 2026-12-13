import { useEffect, useLayoutEffect, useState } from 'react';
import { noteHref, plannerHref, useWorkspaceRoute } from '../utils/routes';
import { useFont } from '../hooks/use-font';
import { useFontSize } from '../hooks/use-font-size';
import { useTooltips } from '../hooks/use-tooltips';
import { WeekView } from './week-view';
import { Notebook } from './notebook';
import { RecordSearch } from './record-search';

export function Workspace() {
  useTooltips();
  const route = useWorkspaceRoute();
  const [search, setSearch] = useState(false);
  const [lastPlanner, setLastPlanner] = useState('#planner');
  const [font, setFont] = useFont();
  const [size, setSize] = useFontSize();
  const planner = route.view === 'notes' ? lastPlanner : plannerHref(route.view, route.date);
  useEffect(() => { setLastPlanner(planner); }, [planner]);
  const routeKey = route.view === 'notes' ? noteHref(route.id) : plannerHref(route.view, route.date, route.target);
  useLayoutEffect(() => { window.scrollTo(0, 0); }, [routeKey]);
  useEffect(() => {
    function keyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey
        && !event.isComposing && !document.querySelector('dialog[open]')) {
        event.preventDefault();
        setSearch(true);
      }
    }
    window.addEventListener('keydown', keyDown);
    return () => window.removeEventListener('keydown', keyDown);
  }, []);
  return <>
    {route.view === 'notes' ? <Notebook id={route.id} planner={lastPlanner} onSearch={() => setSearch(true)} /> :
      <WeekView onSearch={() => setSearch(true)} route={route} font={font} size={size} onFont={setFont} onSize={setSize} />}
    {search && <RecordSearch onClose={() => setSearch(false)} />}
  </>;
}
