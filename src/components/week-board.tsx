import { Fragment, useEffect, useLayoutEffect, useReducer, useRef, useState, type PointerEvent as ReactPointerEvent, type CSSProperties, type ReactNode, type Dispatch, type SetStateAction } from 'react';
import { BlockSettings, type SettingsTarget } from './block-settings';
import { InsertButton } from './insert-button';
import { compareInSection, displayText, savedContent, SECTION_LABELS } from '../utils/block-content';
import { SECTION_TYPES, type Block, type Habit, type SectionType } from '../db/database';
import { DayHeader } from './day-header';
import { DayNote } from './day-note';
import { useDays } from '../hooks/use-days';
import { useToday } from '../hooks/use-today';
import { useWeekBlocks, type InsertionPoint, type WeekRow } from '../hooks/use-week-blocks';
import { addDays, localDateKey, WEEKDAYS } from '../utils/week';
import { editBlock, selectBlock, setCaret, usesNativeKeys, type Finish, type BlockFocus } from '../utils/block-focus';
import { BlockEditor } from './block-editor';
import { extractTags } from '../utils/tags';
import type { TagCatalog } from '../hooks/use-tags';
import type { useColumnWidths } from '../hooks/use-column-widths';
import { TimelineCalendar, calendarHours, isTimed } from './timeline-calendar';
import { TagSettings } from './tag-settings';
import { NO_TAG_FILTER, TagFilters } from './tag-filters';
import styles from './week-view.module.css';

const MIN_CALENDAR_HEIGHT = 80;
const ARROWS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

function syncTimeChipWidth(grid: HTMLElement | null) {
  if (!grid) return;
  grid.style.setProperty('--time-chip-width', '0px');
  const widths = [...grid.querySelectorAll('.' + styles.timeChip)].map(chip => chip.getBoundingClientRect().width);
  grid.style.setProperty('--time-chip-width', Math.ceil(Math.max(0, ...widths)) + 'px');
}

interface Props {
  monday: Date;
  day: string | null;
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

export function WeekBoard({ monday, day, onDay, habits, catalog, navigation, actions, calendar, readOnly, columns, selected, setSelected }: Props) {
  const dates = WEEKDAYS.map((_, index) => localDateKey(addDays(monday, index)));
  const week = useWeekBlocks(dates[0], dates[dates.length - 1]);
  const today = useToday();
  const records = useDays(dates);
  const sections = day ? SECTION_TYPES.filter(type => type !== 'memo') : SECTION_TYPES;
  const calendarOn = calendar || day !== null;

  const [calendarHeights, setCalendarHeights] = useState<Record<string, number>>({});
  const resizeListeners = useRef<AbortController | null>(null);
  useEffect(() => () => resizeListeners.current?.abort(), []);
  const [, refreshFontMetrics] = useReducer((revision: number) => revision + 1, 0);
  const [focus, setFocus] = useState<BlockFocus | null>(null);
  const [settings, setSettings] = useState<SettingsTarget | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const deferFocus = useRef(false);
  const ready = week.rows !== null && catalog.ready;
  const tagById = new Map(catalog.tags.map(tag => [tag.id, tag]));
  const previousTags = useRef(catalog.tags);
  const [tagMenu, setTagMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  const menuTag = tagMenu ? tagById.get(tagMenu.id) : undefined;
  const hasTagged = week.rows?.some(row => (!day || (row.block.date === day && row.block.type !== 'memo')) && row.motion !== 'leave' && row.block.tags.some(id => tagById.has(id))) ?? false;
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
    setFocus(null);
    setSettings(null);
    setTagMenu(null);
  }, [readOnly]);

  const displayed = new Map<string, Record<SectionType, WeekRow[]>>(dates.map(date => [
    date, { event: [], checklist: [], timeline: [], memo: [] },
  ]));
  for (const row of week.rows ?? []) {
    const tags = row.block.tags.filter(id => tagById.has(id));
    if (active.length && !(tags.length ? tags.some(id => active.includes(id)) : active.includes(NO_TAG_FILTER))) continue;
    displayed.get(row.block.date)?.[row.block.type].push(row);
  }
  for (const groups of displayed.values()) {
    groups.timeline.sort((a, b) => compareInSection(a.block, b.block));
  }

  const dayCalendars = dates.map(date => {
    const timed = displayed.get(date)!.timeline
      .filter(row => inCalendar(row.block) && row.motion !== 'leave').map(row => row.block);
    const fitKey = date + '|' + timed.map(block => block.id + block.start + block.end).join(',');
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
    event.preventDefault();
    const pointer = event.pointerId;
    const startHeight = panel.getBoundingClientRect().height;
    const startY = event.clientY;
    handle.setPointerCapture(pointer);
    resizeListeners.current?.abort();
    const controller = new AbortController();
    resizeListeners.current = controller;
    const options = { signal: controller.signal };
    function move(e: PointerEvent) {
      if (e.pointerId !== pointer) return;
      const height = Math.max(MIN_CALENDAR_HEIGHT, Math.round(startHeight + e.clientY - startY));
      setCalendarHeights(current => current[fitKey] === height ? current : { ...current, [fitKey]: height });
    }
    function stop(e: PointerEvent) {
      if (e.pointerId !== pointer) return;
      controller.abort();
      resizeListeners.current = null;
    }
    handle.addEventListener('pointermove', move, options);
    handle.addEventListener('pointerup', stop, options);
    handle.addEventListener('pointercancel', stop, options);
    handle.addEventListener('lostpointercapture', stop, options);
  }

  function liveBlocks(date: string, section: SectionType) {
    return displayed.get(date)![section].filter(row => row.motion !== 'leave' && !inCalendar(row.block)).map(row => row.block);
  }

  function vertical(position: BlockFocus, step: number, updated?: Block) {
    const places = sections.flatMap(section => {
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
    deferFocus.current = afterBlur;
    setFocus(next);
  }

  useLayoutEffect(() => { setFocus(null); }, [day]);

  const focusVisible = !focus?.blockId || liveBlocks(focus.date, focus.section).some(block => block.id === focus.blockId);
  useLayoutEffect(() => {
    if (!focusVisible) setFocus(null);
  }, [focusVisible]);

  useLayoutEffect(() => {
    if (readOnly || settings || tagMenu || !focus || focus.caret === 'native') return;
    const target = focus.blockId === null
      ? grid.current?.querySelector<HTMLElement>(`[data-add-date="${focus.date}"][data-add-section="${focus.section}"]`)
      : grid.current?.querySelector<HTMLElement>(`[data-block-id="${CSS.escape(focus.blockId)}"]`);
    if (!target) return;
    const caret = focus.caret;
    function activate() {
      target!.focus();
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

  function add(date: string, section: SectionType, anchor?: InsertionPoint) {
    if (!ready || readOnly) return;
    choose(editBlock(week.insert(date, section, active.filter(id => id !== NO_TAG_FILTER), anchor), 'end'));
  }

  function finish(block: Block, text: string, action: Finish) {
    const rows = liveBlocks(block.date, block.type);
    const index = rows.findIndex(row => row.id === block.id);
    const parsed = extractTags(text);
    const isDraft = week.drafts.current.has(block.id);
    const remove = action === 'cancel' ? isDraft : !text.trim()
      && (isDraft || Boolean(block.text) || !block.tags.some(id => tagById.has(id)));
    const updated = savedContent(block, parsed.text);
    if (remove) week.remove(block);
    else if (action !== 'cancel') {
      const { ids, created } = catalog.resolve(parsed.names);
      const tags = [...new Set([...block.tags.filter(id => tagById.has(id)), ...ids])];
      if (tags.length !== block.tags.length || tags.some((id, i) => id !== block.tags[i])) updated.tags = tags;
      week.save(block, updated, created);
    }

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
    choose(remove ? selectBlock(block.date, block.type, rows[index + 1] ?? rows[index - 1]) : position,
      action === 'blur');
  }

  useLayoutEffect(() => {
    function keyDown(event: KeyboardEvent) {
      if (document.querySelector('dialog[open]') || settings || event.defaultPrevented || usesNativeKeys(event)) return;
      if (day && event.key === 'Escape' && focus?.mode !== 'edit') {
        event.preventDefault();
        onDay(null);
        return;
      }
      if (readOnly || !ready || focus?.mode === 'edit') return;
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
        const date = day ?? (displayed.has(today) ? today : dates[0]);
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
          if (block) {
            week.remove(block);
            choose(selectBlock(focus.date, focus.section, rows[index + 1] ?? rows[index - 1]));
          }
          break;
        default: return;
      }
      event.preventDefault();
    }
    window.addEventListener('keydown', keyDown);
    return () => window.removeEventListener('keydown', keyDown);
  });

  return (
    <>
      <nav className={styles.toolbar} aria-label="주 이동 및 태그 필터">
        {navigation}
        <TagFilters tags={catalog.tags} active={active} onToggle={toggleFilter} showUntagged={hasTagged}
          onSettings={readOnly ? undefined : (tag, x, y) => setTagMenu({ id: tag.id, x, y })} />
        {actions}
      </nav>
      <div className={styles.viewport}>
        {(week.error || catalog.error) && <p role="alert">{week.error || catalog.error}</p>}
        <div className={styles.week} ref={grid} aria-busy={!ready} data-read-only={readOnly || undefined}
          data-day={Boolean(day) || undefined} data-resized={!day && Boolean(columns.widths) || undefined} style={!day && columns.widths
            ? { gridTemplateColumns: columns.widths.map(w => w + 'px').join(' ') } : undefined}>
          {WEEKDAYS.map((weekday, index) => {
            const date = dates[index];
            if (day && date !== day) return null;
            const dayStyle = { '--day-color': `var(--${weekday.toLowerCase()})` } as CSSProperties;
            return (
              <section key={date} aria-labelledby={date} style={dayStyle}
                onClick={event => { if (!day && event.target === event.currentTarget) add(date, 'memo'); }}>
                <DayHeader date={date} weekday={weekday} today={today} record={records.get(date)} habits={habits}
                  readOnly={readOnly} large={Boolean(day)} onOpen={() => onDay(day ? null : date)} />
                {sections.map(section => {
                  const group = displayed.get(date)![section];
                  const rows = group.filter(row => !inCalendar(row.block));
                  const { timed, fitKey } = dayCalendars[index];
                  const showCalendar = section === 'timeline' && calendarOn;
                  const empty = (!showCalendar || !timed.length) && rows.every(row => row.motion === 'leave');
                  return (
                    <div key={section} role="group" aria-label={SECTION_LABELS[section]}
                      data-section={section} data-calendar={showCalendar || undefined} className={styles.group}>
                      {showCalendar && <TimelineCalendar key={(day ? 'day|' : 'week|') + fitKey} fill={Boolean(day)} blocks={timed} tags={tagById}
                        hours={calendarHours(timed)} readOnly={readOnly} isToday={date === today}
                        viewHeight={calendarHeights[fitKey] ?? null}
                        onOpen={(block, x, y) => openSettings(block, displayText(block), x, y)} />}
                      {rows.map(({ block, motion }) => (
                        <Fragment key={block.id}>
                          {motion !== 'leave' && section !== 'timeline' && (
                            <InsertButton date={date} section={section} before={block.id}
                              onInsert={() => add(date, section, { id: block.id, side: 'before' })} />
                          )}
                          <div className={styles.motion} data-motion={motion} inert={motion === 'leave'}
                            onAnimationEnd={event => {
                              if (motion && event.target === event.currentTarget
                                && event.animationName === getComputedStyle(event.currentTarget).animationName) {
                                week.finishMotion(block.id, motion);
                              }
                            }}>
                            <div className={styles.clip}>
                              <BlockEditor block={block} exiting={motion === 'leave'} readOnly={readOnly}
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
                      ))}
                      <InsertButton date={date} section={section} empty={empty} disabled={!ready || readOnly}
                        onInsert={() => add(date, section)}
                        selected={focus?.date === date && focus.section === section && focus.blockId === null} />
                      {showCalendar && !day && <div className={styles.calendarResizer} aria-hidden="true" title="끌어서 캘린더 높이 조절"
                        onPointerDown={event => startCalendarResize(event, fitKey)} />}
                    </div>
                  );
                })}
                {day ? <div className={styles.dayNote}><DayNote key={date} date={date} note={records.get(date)?.note}
                  readOnly={readOnly} /></div> : <div className={styles.resizer} title="요일 너비 조절" onPointerDown={e => columns.start(e, index)}
                  onPointerMove={columns.move} onPointerUp={columns.end} onPointerCancel={columns.cancel}
                  onLostPointerCapture={columns.cancel} />}
              </section>
            );
          })}
        </div>
      </div>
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
