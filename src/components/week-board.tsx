import { Fragment, useEffect, useLayoutEffect, useReducer, useRef, useState, type PointerEvent as ReactPointerEvent, type CSSProperties, type ReactNode, type RefObject, type Dispatch, type SetStateAction } from 'react';
import { X } from './icons';
import { BlockSettings, type SettingsTarget } from './block-settings';
import { InsertButton } from './insert-button';
import { compareInSection, displayText, savedContent, timelineProblem, SECTION_LABELS } from '../utils/block-content';
import { BUCKET_DATE, BUCKET_SECTION, MAX_DEPTH, SECTION_TYPES, type Block, type Habit, type SectionType } from '../db/database';
import { checklistCells, checklistTree, isChild } from '../utils/checklist';
import { DayHeader } from './day-header';
import { DayNote } from './day-note';
import { useDays } from '../hooks/use-days';
import { useToday } from '../hooks/use-today';
import { useWeekBlocks, type InsertionPoint, type WeekRow } from '../hooks/use-week-blocks';
import { MonthGrid } from './month-grid';
import { dateFromKey, WEEKDAYS } from '../utils/week';
import { bucketTargetId, type PlannerRoute } from '../utils/routes';
import { editBlock, isCompositionKey, readEditorText, selectBlock, setCaret, usesNativeKeys, type Finish, type BlockFocus } from '../utils/block-focus';
import { BlockEditor } from './block-editor';
import { findDropTarget, type DropTarget } from '../utils/block-drop';
import { readBlocks, readTextLines, writeBlocks, type CopiedBlock } from '../utils/block-clipboard';
import { useFollowPointer } from '../hooks/use-follow-pointer';
import { useNumberSetting } from '../hooks/use-number-setting';
import { extractTags } from '../utils/tags';
import type { TagCatalog } from '../hooks/use-tags';
import type { useColumnWidths } from '../hooks/use-column-widths';
import { TimelineCalendar, calendarHours, isTimed } from './timeline-calendar';
import { TagSettings } from './tag-settings';
import { NO_TAG_FILTER, TagFilters } from './tag-filters';
import styles from './week-view.module.css';

const BLOCK_DRAG_THRESHOLD = 5;
const MIN_SECTION_HEIGHT = 40;
const MIN_DAY_MAIN_WIDTH = 260;
const MIN_DAY_SIDE_WIDTH = 280;
const DAY_COLUMN_GAP = 32;
const FILTER_KEYS = ['0', '1', '2', '3', '4', '5'];
const MIN_CALENDAR_HEIGHT = 80;
const ARROWS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
const BUCKET_SECTIONS: readonly SectionType[] = [BUCKET_SECTION];

function sectionsOf(date: string): readonly SectionType[] {
  return date === BUCKET_DATE ? BUCKET_SECTIONS : SECTION_TYPES;
}

// 버킷에 붙여 넣는 블록은 모두 체크리스트가 된다.
function toBucketItem(item: CopiedBlock): CopiedBlock {
  const copy: CopiedBlock = { ...item, type: BUCKET_SECTION };
  delete copy.start;
  delete copy.end;
  return copy;
}

function lastLiveId(rows: WeekRow[]) {
  return rows.filter(row => row.motion !== 'leave').at(-1)?.block.id;
}

function syncTimeChipWidth(grid: HTMLElement | null) {
  if (!grid) return;
  grid.style.setProperty('--time-chip-width', '0px');
  const widths = [...grid.querySelectorAll('.' + styles.timeChip)].map(chip => chip.getBoundingClientRect().width);
  grid.style.setProperty('--time-chip-width', Math.ceil(Math.max(0, ...widths)) + 'px');
}

interface Props {
  dates: string[];
  viewport: RefObject<HTMLDivElement | null>;
  route: PlannerRoute;
  returnLabel: string;
  essayDate: string | null;
  bucketOpen: boolean;
  onBucketOpen: () => void;
  onBucketClose: () => void;
  onEssay: (date: string) => void;
  onDay: (day: string | null) => void;
  habits: Habit[];
  catalog: TagCatalog;
  navigation: ReactNode;
  actions: ReactNode;
  calendar: boolean;
  readOnly: boolean;
  columns: ReturnType<typeof useColumnWidths>;
  selected: string[];
  setSelected: Dispatch<SetStateAction<string[]>>;
}

export function WeekBoard({ dates, viewport, route, returnLabel, onDay, essayDate, onEssay, bucketOpen, onBucketOpen, onBucketClose, habits, catalog,
  navigation, actions, calendar, readOnly, columns, selected, setSelected }: Props) {
  const { view, date: activeDate, target: jumpTo } = route;
  const day = view === 'day' ? activeDate : null;
  const month = view === 'month' ? activeDate.slice(0, 7) : null;
  const week = useWeekBlocks(dates[0], dates[dates.length - 1]);
  const today = useToday();
  const records = useDays(dates);
  const calendarOn = calendar || day !== null;

  const [calendarHeights, setCalendarHeights] = useState<Record<string, number>>({});
  const followPointer = useFollowPointer();
  const [sectionHeights, setSectionHeights] = useState<Record<string, number>>({});
  const [dayWidth, saveDayWidth] = useNumberSetting('day-timeline-width', 0);
  const [previewWidth, setPreviewWidth] = useState<number | null>(null);
  const [dragging, setDragging] = useState<{ block: Block; target: DropTarget | null } | null>(null);
  const dragListeners = useRef<AbortController | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const pickAnchor = useRef<string | null>(null);
  const restoredInWeek = useRef<Block[] | null>(null);
  const [, refreshFontMetrics] = useReducer((revision: number) => revision + 1, 0);
  const [focus, setFocus] = useState<BlockFocus | null>(null);
  const [settings, setSettings] = useState<SettingsTarget | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const [checklistColumns, setChecklistColumns] = useState(1);
  const bucket = useRef<HTMLElement>(null);
  const deferFocus = useRef(false);
  const ready = week.rows !== null && catalog.ready;
  const tagById = new Map(catalog.tags.map(tag => [tag.id, tag]));
  const previousTags = useRef(catalog.tags);
  const [tagMenu, setTagMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  const menuTag = tagMenu ? tagById.get(tagMenu.id) : undefined;
  const hasTagged = week.rows?.some(row => (row.block.date === BUCKET_DATE ? bucketOpen : !month || row.block.type !== 'timeline')
    && row.motion !== 'leave' && row.block.tags.some(id => tagById.has(id))) ?? false;
  const active = selected.filter(id => id === NO_TAG_FILTER ? hasTagged : tagById.has(id));
  useLayoutEffect(() => {
    if (ready && active.length !== selected.length) setSelected(active);
  }, [ready, active, selected, setSelected]);

  useLayoutEffect(() => {
    for (const tag of previousTags.current) {
      if (!tagById.has(tag.id)) week.forgetTag(tag.id);
    }
    previousTags.current = catalog.tags;
    if (tagMenu && !menuTag) setTagMenu(null);
  }, [catalog.tags, tagMenu, menuTag]);

  // 버킷 패널은 주간 격자 밖에 떠 있으므로 둘 다 플래너 영역으로 본다.
  function inBoard(element: Element) {
    return Boolean(grid.current?.contains(element) || bucket.current?.contains(element));
  }

  function boardQuery(selector: string) {
    return grid.current?.querySelector<HTMLElement>(selector) ?? bucket.current?.querySelector<HTMLElement>(selector) ?? null;
  }

  function toggleFilter(id: string) {
    setSelected(current => current.includes(id) ? current.filter(tag => tag !== id) : [...current, id]);
  }

  function inCalendar(block: Block) {
    // 다른 탭이 보기를 바꿔도 편집기의 blur 저장이 끝나기 전에는 행을 남겨 둔다.
    return calendarOn && isTimed(block) && !week.drafts.current.has(block.id)
      && !(focus?.mode === 'edit' && focus.blockId === block.id);
  }


  function openSettings(source: Block, input: string, x: number, y: number) {
    if (readOnly) return;
    const editor = document.activeElement;
    if (editor instanceof HTMLElement && editor.dataset.mode === 'edit' && editor.dataset.blockId !== source.id) editor.blur();
    const parsed = extractTags(input);
    const existing = source.tags.flatMap(id => tagById.get(id)?.name ?? []);
    setSettings({ block: savedContent(source, parsed.text), names: [...new Set([...existing, ...parsed.names])], x, y });
  }

  useLayoutEffect(() => {
    const editor = document.activeElement;
    if (calendarOn && editor instanceof HTMLElement && editor.dataset.mode === 'edit'
      && editor.dataset.type === 'timeline') editor.blur();
  }, [calendarOn]);

  useLayoutEffect(() => { syncTimeChipWidth(grid.current); });
  useLayoutEffect(() => {
    const group = day && grid.current?.querySelector<HTMLElement>('[data-section="checklist"]');
    if (!group) return;
    const measure = () => {
      const style = getComputedStyle(group);
      const gap = parseFloat(style.columnGap);
      const min = parseFloat(style.getPropertyValue('--column-min'));
      setChecklistColumns(style.display === 'grid' ? Math.max(1, Math.floor((group.clientWidth + gap) / (min + gap))) : 1);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(group);
    return () => observer.disconnect();
  }, [view, dates[0]]);
  useLayoutEffect(() => {
    const observer = new MutationObserver(refreshFontMetrics);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
    document.fonts.addEventListener('loadingdone', refreshFontMetrics);
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener('loadingdone', refreshFontMetrics);
    };
  }, []);
  useLayoutEffect(() => {
    if (!readOnly) return;
    const editor = document.activeElement;
    if (editor instanceof HTMLElement && editor.dataset.mode === 'edit') editor.blur();
    choose(null);
    setSettings(null);
    setTagMenu(null);
  }, [readOnly]);

  const allBlocks = (week.rows ?? []).filter(row => row.motion !== 'leave').map(row => row.block);
  const { parents, children } = checklistTree(allBlocks);
  const expandable = new Set<string>();
  const shownParents = new Set<string>();
  const shownIds = new Set<string>();
  const displayed = new Map<string, Record<SectionType, WeekRow[]>>([...dates, BUCKET_DATE].map(date => [
    date, { event: [], checklist: [], timeline: [], memo: [] },
  ]));
  for (const row of week.rows ?? []) {
    if (!displayed.has(row.block.date) || (month && row.block.type === 'timeline')) continue;
    const tags = row.block.tags.filter(id => tagById.has(id));
    if (active.length && !(tags.length ? tags.some(id => active.includes(id)) : active.includes(NO_TAG_FILTER))) continue;
    if (row.block.type === 'checklist' && row.motion !== 'leave') {
      const parent = parents.get(row.block.id);
      if (!parent) shownParents.add(row.block.id);
      else if (shownParents.has(parent.id)) {
        expandable.add(parent.id);
        if (parent.collapsed) continue;
      }
    }
    displayed.get(row.block.date)?.[row.block.type].push(row);
    shownIds.add(row.block.id);
  }
  for (const groups of displayed.values()) {
    groups.timeline.sort((a, b) => compareInSection(a.block, b.block));
  }

  const dayCalendars = dates.map(date => {
    const timed = displayed.get(date)!.timeline
      .filter(row => inCalendar(row.block) && row.motion !== 'leave').map(row => row.block);
    const fitKey = date + '|' + timed.map(block => block.id).sort().join(',');
    return { timed, fitKey };
  });

  useLayoutEffect(() => {
    // 필터를 되돌렸을 때도 지난 높이를 복원하지 않고 다시 자동 맞춤한다.
    const currentKeys = new Set(dayCalendars.map(day => day.fitKey));
    if (Object.keys(calendarHeights).some(key => !currentKeys.has(key))) {
      setCalendarHeights(current => Object.fromEntries(Object.entries(current).filter(([key]) => currentKeys.has(key))));
    }
  }, [dayCalendars, calendarHeights]);

  function startCalendarResize(event: ReactPointerEvent<HTMLDivElement>, fitKey: string) {
    if (event.button !== 0) return;
    const handle = event.currentTarget;
    const panel = handle.parentElement?.querySelector<HTMLElement>('[aria-label="시간표"]');
    if (!panel) return;
    const startHeight = panel.offsetHeight;
    const surface = panel.querySelector<HTMLElement>('[data-surface]');
    if (!surface) return;
    const max = Math.ceil(surface.offsetHeight + parseFloat(getComputedStyle(panel).paddingTop));
    const y = event.clientY;
    followPointer(event, e => {
      const height = Math.min(max, Math.max(MIN_CALENDAR_HEIGHT, Math.round(startHeight + e.clientY - y)));
      setCalendarHeights(current => ({ ...current, [fitKey]: height }));
    });
  }

  function resizeSection(event: ReactPointerEvent<HTMLDivElement>, key: string) {
    const group = event.currentTarget.previousElementSibling;
    if (event.button !== 0 || !(group instanceof HTMLElement)) return;
    const start = group.offsetHeight;
    const y = event.clientY;
    followPointer(event, e => {
      const height = Math.max(MIN_SECTION_HEIGHT, Math.round(start + e.clientY - y));
      const full = group.scrollHeight + group.offsetHeight - group.clientHeight;
      setSectionHeights(current => {
        const next = { ...current };
        if (height >= full) delete next[key];
        else next[key] = height;
        return next;
      });
    });
  }

  function resizeDay(event: ReactPointerEvent<HTMLDivElement>) {
    const section = event.currentTarget.parentElement;
    const column = section?.querySelector<HTMLElement>('[data-section="timeline"]');
    if (event.button !== 0 || !section || !column) return;
    const initial = column.offsetWidth;
    const max = section.clientWidth - DAY_COLUMN_GAP - MIN_DAY_SIDE_WIDTH;
    const x = event.clientX;
    let width = initial;
    followPointer(event, e => {
      width = Math.max(MIN_DAY_MAIN_WIDTH, Math.min(max, initial + e.clientX - x));
      setPreviewWidth(width);
    }, (_, cancelled) => {
      if (!cancelled && width !== initial) void saveDayWidth(width);
      setPreviewWidth(null);
    });
  }

  function liveBlocks(date: string, section: SectionType) {
    return (displayed.get(date)?.[section] ?? []).filter(row => row.motion !== 'leave' && !inCalendar(row.block)).map(row => row.block);
  }

  function vertical(position: BlockFocus, step: number, updated?: Block) {
    const places = sectionsOf(position.date).flatMap(section => {
      let blocks = liveBlocks(position.date, section);
      if (updated?.type === 'timeline' && section === updated.type) {
        blocks = blocks.map(block => block.id === updated.id ? updated : block).sort(compareInSection);
      }
      return [...blocks.map(block => selectBlock(position.date, section, block)), selectBlock(position.date, section)];
    });
    const index = places.findIndex(place => place.section === position.section && place.blockId === position.blockId);
    return places[Math.max(0, Math.min(index + step, places.length - 1))];
  }

  function choose(next: BlockFocus | null, afterBlur = false) {
    setPicked([]);
    pickAnchor.current = next?.blockId ?? null;
    deferFocus.current = afterBlur;
    setFocus(next);
  }

  useLayoutEffect(() => {
    if (!day && restoredInWeek.current) selectRestored(restoredInWeek.current);
    else choose(null);
    restoredInWeek.current = null;
  }, [view]);
  useLayoutEffect(() => {
    if (!bucketOpen && focus?.date === BUCKET_DATE) choose(null);
  }, [bucketOpen]);
  useEffect(() => {
    setDragging(null);
    return () => dragListeners.current?.abort();
  }, [view, readOnly]);

  const focusVisible = !focus || (displayed.has(focus.date)
    && (!focus.blockId || liveBlocks(focus.date, focus.section).some(block => block.id === focus.blockId)));
  useLayoutEffect(() => {
    if (focusVisible) return;
    if (!focus?.blockId || !displayed.has(focus.date)) return choose(null);
    const parent = parents.get(focus.blockId);
    if (parent?.collapsed && shownParents.has(parent.id)) choose(selectBlock(parent.date, parent.type, parent));
    else setFocus(null);
  }, [focusVisible, focus]);

  useLayoutEffect(() => {
    if (readOnly || settings || tagMenu || !focus || focus.caret === 'native') return;
    const target = focus.blockId === null
      ? boardQuery(`[data-add-date="${focus.date}"][data-add-section="${focus.section}"]`)
      : boardQuery(`[data-block-id="${CSS.escape(focus.blockId)}"]`);
    if (!target) return;
    const caret = focus.caret;
    function activate() {
      target!.focus({ preventScroll: deferFocus.current });
      if (focus?.blockId) setCaret(target!, caret);
    }
    if (deferFocus.current) {
      const timer = window.setTimeout(() => {
        if (!document.activeElement || document.activeElement === document.body) activate();
      }, 0);
      return () => window.clearTimeout(timer);
    }
    activate();
  }, [focus, settings, tagMenu, readOnly]);

  const jumpReady = ready && (!jumpTo || jumpTo === 'essay' || displayed.has(activeDate)
    && week.rows?.some(row => row.block.id === (bucketTargetId(jumpTo) ?? jumpTo)));
  useEffect(() => {
    if (!jumpTo || !jumpReady) return;
    const bucketId = bucketTargetId(jumpTo);
    if (!day && !bucketId) return;
    if (bucketId && !bucketOpen) return;
    const parent = parents.get(bucketId ?? jumpTo);
    if (parent?.collapsed) week.setCollapsed(parent, false);
    let node: HTMLElement | null | undefined;
    let timer: number;
    const frame = requestAnimationFrame(() => {
      node = bucketId ? bucket.current?.querySelector<HTMLElement>('[data-row-id="' + CSS.escape(bucketId) + '"]')
        : grid.current?.querySelector<HTMLElement>(jumpTo === 'essay' ? `[aria-labelledby="${day}"] [data-day-essay]`
          : '[data-row-id="' + CSS.escape(jumpTo) + '"], [data-timed-id="' + CSS.escape(jumpTo) + '"]');
      if (!node) return;
      node.scrollIntoView({ block: 'center', inline: 'nearest' });
      node.setAttribute('data-found', '');
      timer = window.setTimeout(() => node?.removeAttribute('data-found'), 2200);
    });
    return () => { cancelAnimationFrame(frame); clearTimeout(timer); node?.removeAttribute('data-found'); };
  }, [jumpTo, day, jumpReady, selected, bucketOpen]);

  function add(date: string, section: SectionType, anchor?: InsertionPoint) {
    if (!ready || readOnly) return;
    let depth: number | undefined;
    if (section === 'checklist' && anchor) {
      if (parents.has(anchor.id)) depth = MAX_DEPTH;
      const last = children.get(anchor.id)?.at(-1);
      if (last && anchor.side === 'after') anchor = { id: last.id, side: 'after' };
    }
    choose(editBlock(week.insert(date, section, active.filter(id => id !== NO_TAG_FILTER), anchor, depth), 'end'));
  }

  function changeDepth(block: Block, indent: boolean) {
    if (readOnly || isChild(block) === indent) return;
    if (indent) {
      const peers = allBlocks.filter(item => item.date === block.date && item.type === 'checklist');
      const previous = peers[peers.findIndex(item => item.id === block.id) - 1];
      if (!previous) return;
      const parent = parents.get(previous.id) ?? previous;
      if (parent.collapsed) week.setCollapsed(parent, false);
    }
    week.setDepth(block, indent);
  }

  function withChildren(blocks: Block[]) {
    const group = new Map<string, Block>();
    for (const block of blocks) {
      group.set(block.id, block);
      for (const child of children.get(block.id) ?? []) group.set(child.id, child);
    }
    return [...group.values()];
  }

  function finish(block: Block, text: string, action: Finish) {
    const rows = liveBlocks(block.date, block.type);
    const index = rows.findIndex(row => row.id === block.id);
    const parsed = extractTags(text);
    const isDraft = week.drafts.current.has(block.id);
    let remove = action === 'cancel' ? isDraft : !text.trim()
      && (isDraft || Boolean(block.text) || !block.tags.some(id => tagById.has(id)));
    const updated = savedContent(block, parsed.text);
    if (!remove && action !== 'cancel') {
      const { ids, created } = catalog.resolve(parsed.names);
      const tags = [...new Set([...block.tags.filter(id => tagById.has(id)), ...ids])];
      if (tags.length !== block.tags.length || tags.some((id, i) => id !== block.tags[i])) updated.tags = tags;
      if (!updated.text.trim() && !updated.start && !tags.length) {
        remove = true;
      } else week.save(block, updated, created);
    }
    if (remove) week.remove(withChildren([block]), shownIds);

    if (action === 'enter') {
      if (remove) choose(null);
      else add(block.date, block.type, { id: block.id, side: 'after' });
      return;
    }
    const position = selectBlock(block.date, block.type, block);
    if (action === 'next' || action === 'previous') {
      const destination = vertical(position, action === 'next' ? 1 : -1, remove ? undefined : updated);
      if (!remove || destination.blockId !== block.id) {
        choose(destination);
        return;
      }
    }
    const following = rows.slice(index + 1).find(item => parents.get(item.id)?.id !== block.id);
    choose(remove ? selectBlock(block.date, block.type, following ?? rows[index - 1]) : position,
      action === 'blur');
  }

  function visibleBlock(id: string) {
    const block = week.rows?.find(row => row.block.id === id)?.block;
    if (!block || !displayed.has(block.date)) return undefined;
    if (!bucketOpen && block.date === BUCKET_DATE) return undefined;
    return liveBlocks(block.date, block.type).find(item => item.id === id);
  }

  function pickedBlocks() {
    const ids = picked.length ? picked : focus?.mode === 'select' && focus.blockId ? [focus.blockId] : [];
    return ids.flatMap(id => visibleBlock(id) ?? []).sort((a, b) => a.date.localeCompare(b.date)
      || SECTION_TYPES.indexOf(a.type) - SECTION_TYPES.indexOf(b.type) || compareInSection(a, b));
  }

  function rangeIds(block: Block, fromId: string | null) {
    const ids = liveBlocks(block.date, block.type).map(row => row.id);
    const a = fromId ? ids.indexOf(fromId) : -1;
    const b = ids.indexOf(block.id);
    return a < 0 || b < 0 ? null : ids.slice(Math.min(a, b), Math.max(a, b) + 1);
  }

  function pick(block: Block, range: boolean) {
    const span = range ? rangeIds(block, pickAnchor.current) : null;
    const ids = pickedBlocks().map(item => item.id);
    const next = span ?? (ids.includes(block.id) ? ids.filter(id => id !== block.id) : [...ids, block.id]);
    if (!span) pickAnchor.current = block.id;
    setPicked(next);
    const target = next.includes(block.id) ? block : visibleBlock(next.at(-1) ?? '');
    deferFocus.current = false;
    setFocus(target ? selectBlock(target.date, target.type, target) : null);
  }

  function extendPick(step: number) {
    if (!focus?.blockId) return;
    const peers = liveBlocks(focus.date, focus.section);
    const next = peers[peers.findIndex(block => block.id === focus.blockId) + step];
    if (!next) return;
    if (!rangeIds(next, pickAnchor.current)) pickAnchor.current = focus.blockId;
    setPicked(rangeIds(next, pickAnchor.current) ?? [next.id]);
    setFocus(selectBlock(next.date, next.type, next));
  }

  function removePicked(blocks: Block[]) {
    const last = blocks.at(-1);
    if (!last) return;
    const group = withChildren(blocks);
    const ids = new Set(group.map(block => block.id));
    const peers = liveBlocks(last.date, last.type);
    const rest = peers.filter(block => !ids.has(block.id));
    const next = peers.slice(peers.indexOf(last) + 1).find(block => !ids.has(block.id)) ?? rest.at(-1);
    week.remove(group, shownIds);
    choose(selectBlock(last.date, last.type, next));
  }

  function selectRestored(blocks: Block[]) {
    if (blocks.some(block => block.date === BUCKET_DATE)) onBucketOpen();
    if (active.length && blocks.some(block => block.tags.length
      ? !block.tags.some(id => active.includes(id)) : !active.includes(NO_TAG_FILTER))) setSelected([]);
    const last = blocks.at(-1);
    choose(last ? selectBlock(last.date, last.type, last) : null);
    setPicked(blocks.map(block => block.id));
    pickAnchor.current = blocks[0]?.id ?? null;
  }

  async function restoreBlocks(redo: boolean) {
    const blocks = await week.restore(redo ? 'redo' : 'undo');
    if (!blocks || (!grid.current && !bucket.current)) return;
    if (day && blocks.some(block => block.date !== day && block.date !== BUCKET_DATE)) {
      // 다른 요일로 돌아간 블록도 선택이 보이도록 주간 화면이 열린 뒤 포커스를 옮긴다.
      restoredInWeek.current = blocks;
      onDay(null);
      return;
    }
    selectRestored(blocks);
  }

  function pasteBlocks(items: CopiedBlock[]) {
    if (!focus) return;
    const source = focus.date === BUCKET_DATE ? items.map(toBucketItem) : items;
    const pasted = SECTION_TYPES.flatMap(type => {
      const group = source.filter(item => item.type === type).map(item => ({
        ...item, tags: item.tags.filter(id => tagById.has(id)),
      }));
      if (!group.length) return [];
      return week.paste(focus.date, type, group, type === focus.section ? focus.blockId ?? undefined : undefined);
    }).filter(block => !inCalendar(block) && (!active.length || (block.tags.length
      ? block.tags.some(id => active.includes(id)) : active.includes(NO_TAG_FILTER))));
    const last = pasted.at(-1);
    choose(last ? selectBlock(last.date, last.type, last) : selectBlock(focus.date, focus.section));
    setPicked(pasted.map(block => block.id));
    pickAnchor.current = pasted[0]?.id ?? null;
  }

  useLayoutEffect(() => {
    function clipboard(event: ClipboardEvent) {
      if (event.target instanceof Element && event.target !== document.body && !inBoard(event.target)) return;
      const data = event.clipboardData;
      if (!data || !ready || readOnly || !focus || document.querySelector('dialog[open]')) return;
      const element = event.target instanceof Element ? event.target : null;
      const input = element?.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])');
      const selectable = focus.mode === 'select' && (!input || input.hasAttribute('data-armed'));
      if (event.type === 'paste') {
        if (!selectable && !element?.closest('[data-block-id]')) return;
        const items = readBlocks(data) ?? readTextLines(data, focus.section);
        if (!items?.length) return;
        event.preventDefault();
        if (focus.mode === 'edit' && document.activeElement instanceof HTMLElement) {
          const editor = document.activeElement;
          const problem = focus.section === 'timeline' && timelineProblem(extractTags(readEditorText(editor)).text);
          editor.blur();
          if (problem) return;
        }
        pasteBlocks(items);
      } else if (selectable) {
        const blocks = pickedBlocks();
        if (!blocks.length) return;
        event.preventDefault();
        writeBlocks(data, withChildren(blocks));
        if (event.type === 'cut') removePicked(blocks);
      }
    }
    const controller = new AbortController();
    for (const name of ['copy', 'cut', 'paste'] as const) window.addEventListener(name, clipboard, { signal: controller.signal });
    return () => controller.abort();
  });

  function drop(block: Block, target: DropTarget) {
    const peers = allBlocks.filter(item => item.date === target.date && item.type === target.section);
    const group = withChildren([block]);
    const ids = new Set(group.map(item => item.id));
    if (target.date === block.date && target.section === block.type) {
      const following = peers[peers.findIndex(item => item.id === block.id) + group.length];
      if ((target.beforeId && ids.has(target.beforeId)) || target.beforeId === (following?.id ?? null)) return;
    }
    const remaining = peers.filter(item => !ids.has(item.id));
    const i = target.beforeId ? remaining.findIndex(item => item.id === target.beforeId) : remaining.length;
    if (i < 0) return;
    const before = remaining[i - 1], after = remaining[i];
    const step = before && after ? (after.order - before.order) / (group.length + 1) : 1;
    const start = before ? before.order : (after?.order ?? 1) - group.length - 1;
    const keepChild = target.section === 'checklist' && isChild(block) && Boolean(before);
    const parent = before && (parents.get(before.id) ?? before);
    if (keepChild && parent?.collapsed) week.setCollapsed(parent, false);
    week.move(group, target.date, target.section, start, step, keepChild);
    choose(selectBlock(target.date, target.section, block));
  }

  function armBlockDrag(event: ReactPointerEvent<HTMLDivElement>, block: Block) {
    if (event.pointerType === 'touch' || event.button !== 0 || readOnly || week.drafts.current.has(block.id) || event.shiftKey || event.ctrlKey
      || event.metaKey || (focus?.mode === 'edit' && focus.blockId === block.id)
      || (event.target instanceof Element && event.target.closest('button'))) return;
    const x = event.clientX, y = event.clientY, pointer = event.pointerId;
    dragListeners.current?.abort();
    const controller = new AbortController();
    dragListeners.current = controller;
    const options = { signal: controller.signal };
    let started = false;
    window.addEventListener('pointermove', e => {
      if (e.pointerId !== pointer) return;
      if (!started) {
        if (Math.hypot(e.clientX - x, e.clientY - y) <= BLOCK_DRAG_THRESHOLD) return;
        started = true;
        if (document.activeElement instanceof HTMLElement && document.activeElement.dataset.mode === 'edit') document.activeElement.blur();
        getSelection()?.removeAllRanges();
      }
      e.preventDefault();
      setDragging({ block, target: findDropTarget(e, block) });
    }, options);
    function end(e: PointerEvent) {
      if (e.pointerId !== pointer) return;
      controller.abort(); dragListeners.current = null;
      if (!started) return;
      setDragging(null);
      function swallow(click: MouseEvent) { click.preventDefault(); click.stopImmediatePropagation(); }
      window.addEventListener('click', swallow, { capture: true, once: true });
      window.setTimeout(() => window.removeEventListener('click', swallow, true), 0);
      const target = findDropTarget(e, block);
      if (e.type === 'pointerup' && target) drop(block, target);
    }
    window.addEventListener('pointerup', end, options);
    window.addEventListener('pointercancel', end, options);
  }

  useLayoutEffect(() => {
    function keyDown(event: KeyboardEvent) {
      if (document.querySelector('dialog[open]') || settings || event.defaultPrevented) return;
      const element = event.target instanceof Element ? event.target : null;
      const boardKey = !element || element === document.body || inBoard(element);
      const panelEscape = event.key === 'Escape' && (bucketOpen || (day && element?.closest('nav')));
      const filterKey = element?.closest('[aria-label="태그 필터"]') && FILTER_KEYS.includes(event.key);
      if (!boardKey && !panelEscape && !filterKey) return;
      const input = element?.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"])');
      if (input && !input.hasAttribute('data-armed')) return;
      if ((event.ctrlKey || event.metaKey) && !event.altKey && !isCompositionKey(event)
        && (event.code === 'KeyZ' || event.key.toLowerCase() === 'z')) {
        if (!ready || readOnly || essayDate || !boardKey || focus?.mode === 'edit') return;
        event.preventDefault();
        void restoreBlocks(event.shiftKey);
        return;
      }
      if (!readOnly && ready && focus?.mode === 'select' && focus.blockId && event.shiftKey && !event.ctrlKey && !event.altKey
        && !event.metaKey && !event.isComposing && ['ArrowUp', 'ArrowDown'].includes(event.key)) {
        event.preventDefault(); extendPick(event.key === 'ArrowUp' ? -1 : 1); return;
      }
      if (usesNativeKeys(event)) return;
      if (bucketOpen && event.key === 'Escape' && focus?.mode !== 'edit') {
        event.preventDefault();
        onBucketClose();
        return;
      }
      if (event.key === 'Escape' && picked.length > 1) { event.preventDefault(); choose(focus); return; }
      if (day && event.key === 'Escape' && focus?.mode !== 'edit') {
        event.preventDefault();
        onDay(null);
        return;
      }
      if (focus?.mode !== 'edit' && !input && FILTER_KEYS.includes(event.key)) {
        const id = event.key === '0' ? hasTagged && NO_TAG_FILTER : catalog.tags[Number(event.key) - 1]?.id;
        if (id) { event.preventDefault(); toggleFilter(id); }
        return;
      }
      if (readOnly || !ready || focus?.mode === 'edit' || (month && focus?.date !== BUCKET_DATE)) return;
      if (day && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) return;
      const target = event.target;
      if (target instanceof HTMLElement) {
        if (target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')
          && !target.hasAttribute('data-armed')) return;
        if (event.key === 'Enter' && target.closest('button')) return;
      }
      if (!focus) {
        if (!ARROWS.includes(event.key)) return;
        event.preventDefault();
        const date = activeDate;
        const section = SECTION_TYPES[0];
        choose(selectBlock(date, section, liveBlocks(date, section)[0]));
        return;
      }
      const rows = liveBlocks(focus.date, focus.section);
      const index = focus.blockId === null ? rows.length : rows.findIndex(row => row.id === focus.blockId);
      const block = rows[index];
      switch (event.key) {
        case 'ArrowUp':
        case 'ArrowDown': {
          const step = event.key === 'ArrowUp' ? -1 : 1;
          choose(vertical(focus, step));
          break;
        }
        case 'ArrowLeft':
        case 'ArrowRight': {
          if (focus.date === BUCKET_DATE) break;
          const date = dates[dates.indexOf(focus.date) + (event.key === 'ArrowLeft' ? -1 : 1)];
          if (date) {
            const others = liveBlocks(date, focus.section);
            choose(selectBlock(date, focus.section, others[Math.min(index, others.length - 1)]));
          }
          break;
        }
        case 'Enter':
          if (block) choose(editBlock(block, 'end'));
          else add(focus.date, focus.section);
          break;
        case 'Delete':
        case 'Backspace':
          if (block) removePicked(pickedBlocks());
          break;
        default: return;
      }
      event.preventDefault();
    }
    window.addEventListener('keydown', keyDown);
    return () => window.removeEventListener('keydown', keyDown);
  });

  function dropTargetIn(date: string, section: SectionType) {
    const target = dragging?.target;
    return target?.date === date && target.section === section ? target : null;
  }

  function renderRows(date: string, section: SectionType, rows: WeekRow[], dropHere: DropTarget | null, last?: string) {
    const cells = day && date !== BUCKET_DATE && section === 'checklist' && checklistColumns > 1
      ? checklistCells(rows.map(row => row.block), checklistColumns, parents) : null;
    return rows.map(({ block, motion }) => (
      <Fragment key={block.id}>
        {motion !== 'leave' && section !== 'timeline' && (
          <InsertButton date={date} section={section} before={block.id}
            onInsert={() => add(date, section, { id: block.id, side: 'before' })} />
        )}
        {dropHere?.beforeId === block.id && <div className={styles.dropLine} />}
        <div className={styles.motion} data-row-id={block.id} data-depth={block.depth} style={cells?.get(block.id)}
          data-dragging={dragging && (dragging.block.id === block.id || parents.get(block.id)?.id === dragging.block.id) || undefined}
          data-drop-before={dropHere?.beforeId === block.id || undefined}
          data-drop-after={dropHere?.beforeId === null && last === block.id || undefined}
          onPointerDown={motion === 'leave' ? undefined : e => armBlockDrag(e, block)} data-motion={motion} inert={motion === 'leave'}
          onAnimationEnd={event => {
            if (motion && event.target === event.currentTarget
              && event.animationName === getComputedStyle(event.currentTarget).animationName) {
              week.finishMotion(block.id, motion);
            }
          }}>
          <div className={styles.clip}>
            <BlockEditor block={block} catalog={catalog.tags} picked={picked.length > 1 && picked.includes(block.id)} onPick={pick} exiting={motion === 'leave'} readOnly={readOnly}
              onDepth={changeDepth} onCollapse={expandable.has(block.id) ? () => {
                if (!readOnly) choose(selectBlock(date, section, block));
                week.setCollapsed(block, !block.collapsed);
              } : undefined}
              focus={focus?.blockId === block.id ? focus : null} onFocus={choose}
              tags={block.tags.flatMap(id => tagById.get(id) ?? [])}
              onDetach={id => {
                const remaining = block.tags.filter(other => other !== id && tagById.has(other));
                const hidesBlock = active.length > 0 && !(remaining.length
                  ? remaining.some(other => active.includes(other)) : active.includes(NO_TAG_FILTER));
                if (hidesBlock && focus?.mode === 'edit' && focus.blockId === block.id
                  && document.activeElement instanceof HTMLElement) document.activeElement.blur();
                week.detachTag(id, block.id);
              }}
              settingsOpen={settings?.block.id === block.id}
              onSettings={openSettings}
              onFinish={finish} onToggle={week.toggleChecked} />
          </div>
        </div>
      </Fragment>
    ));
  }

  const bucketRows = displayed.get(BUCKET_DATE)![BUCKET_SECTION];
  const bucketDrop = dropTargetIn(BUCKET_DATE, BUCKET_SECTION);

  return (
    <>
      <nav className={styles.toolbar} data-weekly={!month && !day || undefined} aria-label="날짜 이동 및 태그 필터"
        onWheel={event => {
          if (event.ctrlKey || event.metaKey || event.altKey || event.target instanceof Element
            && event.target.closest('select, [data-native-scroll]')) return;
          viewport.current?.scrollBy(0, event.deltaY * (event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1));
        }}>
        {navigation}
        <TagFilters tags={catalog.tags} active={active} onToggle={toggleFilter} showUntagged={hasTagged}
          onSettings={readOnly ? undefined : (tag, x, y) => setTagMenu({ id: tag.id, x, y })} />
        {actions}
      </nav>
      <div className={styles.viewport} ref={viewport} data-period-scroll="">
        {(week.error || catalog.error) && <p role="alert">{week.error || catalog.error}</p>}
        {month ? <MonthGrid month={month} today={today} dates={dates} records={records} tags={tagById}
          displayed={displayed} ready={ready} onDay={onDay} /> :
        <div className={styles.week} ref={grid} aria-busy={!ready} data-read-only={readOnly || undefined}
          data-day={Boolean(day) || undefined} data-fortnight={view === 'two-weeks' || undefined}
          data-resized={!day && Boolean(columns.widths) || undefined} style={!day && columns.widths
            ? { gridTemplateColumns: columns.widths.map(w => w + 'px').join(' ') } : undefined}>
          {dates.map((date, index) => {
            const weekday = WEEKDAYS[day ? (dateFromKey(date).getDay() + 6) % 7 : index % WEEKDAYS.length];
            const dayStyle: CSSProperties = {};
            const width = previewWidth ?? dayWidth;
            if (day && width) dayStyle.gridTemplateColumns = `min(${width}px, max(${MIN_DAY_MAIN_WIDTH}px, calc(100% - ${DAY_COLUMN_GAP + MIN_DAY_SIDE_WIDTH}px))) minmax(${MIN_DAY_SIDE_WIDTH}px, 1fr)`;
            return (
              <section key={date} aria-labelledby={date} style={dayStyle}
                data-calendar-row={day || index % WEEKDAYS.length === 0 ? date : undefined}
                onClick={event => { if (!day && event.target === event.currentTarget) add(date, 'memo'); }}>
                <DayHeader date={date} weekday={weekday} returnLabel={returnLabel} today={today} record={records.get(date)} habits={habits}
                  readOnly={readOnly} large={Boolean(day)} essayOpen={essayDate === date} onEssay={day ? undefined : () => onEssay(date)} onOpen={() => onDay(day ? null : date)} />
                {SECTION_TYPES.map(section => {
                  const group = displayed.get(date)![section];
                  const rows = group.filter(row => !inCalendar(row.block));
                  const { timed, fitKey } = dayCalendars[index];
                  const showCalendar = section === 'timeline' && calendarOn;
                  const empty = (!showCalendar || !timed.length) && rows.every(row => row.motion === 'leave');
                  const limitKey = date + '|' + section;
                  const limit = !day && !showCalendar ? sectionHeights[limitKey] : undefined;
                  const dropHere = dropTargetIn(date, section);
                  const last = lastLiveId(rows);
                  return <Fragment key={section}>
                    <div data-drop-date={date} data-limited={limit || undefined} style={limit ? { maxHeight: limit } : undefined} role="group" aria-label={SECTION_LABELS[section]}
                      data-section={section} data-calendar={showCalendar || undefined} className={styles.group}>
                      {showCalendar && <TimelineCalendar key={(day ? 'day|' : 'week|') + fitKey} fill={Boolean(day)} blocks={timed} tags={tagById} picked={picked}
                        hours={calendarHours(timed)} readOnly={readOnly} isToday={date === today}
                        viewHeight={calendarHeights[fitKey] ?? null}
                        onChange={(block, start, end) => week.save(block, { ...block, start, end }, [])}
                        onOpen={(block, x, y) => openSettings(block, displayText(block), x, y)} />}
                      {renderRows(date, section, rows, dropHere, last)}
                      {dropHere?.beforeId === null && <div className={styles.dropLine} />}
                      <InsertButton date={date} section={section} empty={empty} disabled={!ready || readOnly}
                        onInsert={() => add(date, section)}
                        selected={focus?.date === date && focus.section === section && focus.blockId === null} />
                      {showCalendar && !day && <div className={styles.calendarResizer} aria-hidden="true" data-tooltip="끌어서 캘린더 높이 조절"
                        onPointerDown={event => startCalendarResize(event, fitKey)} />}
                    </div>
                    {!readOnly && !day && !showCalendar && <div className={styles.sectionResizer} aria-hidden="true" data-tooltip="끌어서 높이 조절"
                      onPointerDown={event => resizeSection(event, limitKey)} />}
                  </Fragment>;
                })}
                {day && <div className={styles.dayDivider} aria-hidden="true" data-tooltip="끌어서 너비 조절 · 두 번 클릭: 되돌리기"
                  onPointerDown={resizeDay} onDoubleClick={() => saveDayWidth(0)} />}
                {day ? <div className={styles.dayNote} data-day-essay=""><DayNote key={date} date={date} note={records.get(date)?.note}
                  readOnly={readOnly} /></div> : <div className={styles.resizer} data-tooltip="요일 너비 조절" onPointerDown={e => columns.start(e, index % WEEKDAYS.length)}
                  onPointerMove={columns.move} onPointerUp={columns.end} onPointerCancel={columns.cancel}
                  onLostPointerCapture={columns.cancel} />}
              </section>
            );
          })}
        </div>}
      </div>
      {bucketOpen && <aside ref={bucket} className={styles.bucket} aria-label="버킷" data-read-only={readOnly || undefined}>
        <header>
          <strong>버킷</strong>
          <span>{bucketRows.filter(row => row.motion !== 'leave').length}</span>
          <button type="button" aria-label="닫기 (Esc)" data-tooltip="닫기 (Esc)" onClick={onBucketClose}>
            <X className="planner-icon" />
          </button>
        </header>
        <div className={styles.bucketBody}>
          <div data-drop-date={BUCKET_DATE} data-section={BUCKET_SECTION} role="group" aria-label="버킷 할 일" className={styles.group}>
            {renderRows(BUCKET_DATE, BUCKET_SECTION, bucketRows, bucketDrop, lastLiveId(bucketRows))}
            {bucketDrop?.beforeId === null && <div className={styles.dropLine} />}
            <InsertButton date={BUCKET_DATE} section={BUCKET_SECTION} empty={bucketRows.every(row => row.motion === 'leave')}
              disabled={!ready || readOnly} onInsert={() => add(BUCKET_DATE, BUCKET_SECTION)}
              selected={focus?.date === BUCKET_DATE && focus.blockId === null} />
          </div>
        </div>
      </aside>}
      {menuTag && tagMenu && !readOnly && <TagSettings tag={menuTag} x={tagMenu.x} y={tagMenu.y}
        onUpdate={catalog.update} onClose={() => setTagMenu(null)} onDelete={async () => {
          if (await catalog.remove(menuTag.id)) setTagMenu(null);
        }} />}
      {settings && !readOnly && <BlockSettings target={settings} tags={catalog.tags} onClose={() => setSettings(null)}
        onApply={(updated, names) => {
          const original = week.rows?.find(row => row.block.id === updated.id)?.block;
          if (!original) return;
          const { ids, created } = catalog.resolve(names);
          week.saveSettings(original, { ...updated, tags: ids }, created);
          choose(week.drafts.current.has(updated.id) ? editBlock(updated, 'end') : selectBlock(updated.date, updated.type, updated));
        }} />}
    </>
  );
}
