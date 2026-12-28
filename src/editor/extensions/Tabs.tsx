import { Node, mergeAttributes, type Editor } from '@tiptap/core';
import type { Node as PMNode } from '@tiptap/pm/model';
import { NodeSelection, Plugin, PluginKey, TextSelection, type EditorState, type Selection } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from '@tiptap/react';
import { ArrowLeft, ArrowRight, ChevronDown, Pencil, Plus, Shapes, Sheet, Trash2, Type } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { MenuItem, MenuSeparator, Popover } from '../../components/Popover';
import { boardKindOf, isEmptyTab, makeBoard, type BoardKind } from './Boards';

/*
 * Tabs in a page: a bar of named tabs (Activities, Tasks…) over their content, one tab showing at a time. A `tabs`
 * block holds `tab` blocks, each a title and any blocks. Which tab is showing belongs to the view, not the page: it
 * isn't saved and isn't an edit to undo; it starts on the first, and the caret going into another tab (arrows,
 * search, an undo) brings that one forward, so it's never lost in a hidden one. Titles, the order and adding or
 * deleting a tab are edits, saved and undone like any other. A tab holds words, or a canvas or a workbook on its own
 * (Boards.tsx): + adds either kind, and an empty tab can be turned into the other.
 */

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    tabs: {
      /** Tabs where the cursor is: two of them, the first's title ready to type. */
      insertTabs: () => ReturnType;
    };
  }
}

type TabsUi = {
  /** Which tab is showing, by where its tabs block starts. */
  active: Map<number, number>;
  /** A tab whose title is being named just after it was made. */
  rename: { pos: number; index: number } | null;
};
type TabsMeta = { show?: { pos: number; index: number }; rename?: { pos: number; index: number } | null };

export const tabsKey = new PluginKey<TabsUi>('tabs');

const childStart = (tabs: PMNode, pos: number, index: number) => {
  let at = pos + 1;
  for (let i = 0; i < index; i++) at += tabs.child(i).nodeSize;
  return at;
};

/** Where the keyboard goes in the tab starting at `start`: the start of its words, or its canvas or workbook, whole. */
function selectionIn(doc: PMNode, start: number): Selection {
  if (boardKindOf(doc.nodeAt(start)?.firstChild)) return NodeSelection.create(doc, start + 1);
  return TextSelection.near(doc.resolve(start + 1), 1);
}

/** Shows a tab and puts the caret at the start of what's in it. */
function showTab(editor: Editor, pos: number, index: number, focus = true) {
  const { state } = editor;
  const tabs = state.doc.nodeAt(pos);
  if (!tabs || tabs.type.name !== 'tabs') return;
  const i = Math.max(0, Math.min(index, tabs.childCount - 1));
  const start = childStart(tabs, pos, i);
  const tr = state.tr.setMeta(tabsKey, { show: { pos, index: i } } satisfies TabsMeta).setMeta('addToHistory', false);
  tr.setSelection(selectionIn(tr.doc, start));
  editor.view.dispatch(tr);
  if (focus && editor.isEditable) editor.view.focus();
}

export const Tab = Node.create({
  name: 'tab',
  // Words, or one canvas or workbook. Words first, so a tab made empty is filled with a line, never a board.
  content: 'block+ | tabBoard',
  defining: true,
  isolating: true,

  addAttributes() {
    return {
      title: {
        default: 'Tab',
        parseHTML: (el: HTMLElement) => el.getAttribute('data-title') || 'Tab',
        renderHTML: (attrs: { title: string }) => ({ 'data-title': attrs.title }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-tab]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-tab': '', class: 'tab-panel', role: 'tabpanel' }), 0];
  },
});

export const Tabs = Node.create({
  name: 'tabs',
  group: 'block',
  content: 'tab+',
  defining: true,
  isolating: true,
  draggable: false,

  parseHTML() {
    return [{ tag: 'div[data-tabs]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-tabs': '', class: 'tabs' }), 0];
  },

  addNodeView() {
    // Which tab is showing comes in a decoration, and TipTap leaves the view alone when only those change.
    return ReactNodeViewRenderer(TabsView, {
      update: ({ oldNode, newNode, updateProps }) => {
        if (newNode.type !== oldNode.type) return false;
        updateProps();
        return true;
      },
    });
  },

  addCommands() {
    return {
      insertTabs:
        () =>
        ({ state, tr, dispatch }) => {
          const { tabs, tab, paragraph } = state.schema.nodes;
          const node = tabs.create(null, [tab.create({ title: 'Tab 1' }, paragraph.create()), tab.create({ title: 'Tab 2' }, paragraph.create())]);
          const { $from } = tr.selection;
          // In place of an empty line of the page's own, or after the block the cursor is in.
          const empty = $from.parent.isTextblock && $from.parent.content.size === 0 && $from.depth === 1;
          const at = empty ? $from.before() : $from.depth > 0 ? $from.after(1) : $from.pos;
          if (!dispatch) return true;
          if (empty) tr.replaceWith(at, $from.after(), node);
          else tr.insert(at, node);
          // A line after it to go on writing, when nothing follows.
          const after = at + node.nodeSize;
          const $after = tr.doc.resolve(after);
          if ($after.index() >= $after.parent.childCount) tr.insert(after, paragraph.create());
          tr.setSelection(TextSelection.near(tr.doc.resolve(at + 2), 1));
          tr.setMeta(tabsKey, { show: { pos: at, index: 0 }, rename: { pos: at, index: 0 } } satisfies TabsMeta);
          dispatch(tr.scrollIntoView());
          return true;
        },
    };
  },

  addProseMirrorPlugins() {
    return [
      new Plugin<TabsUi>({
        key: tabsKey,
        state: {
          init: () => ({ active: new Map(), rename: null }),
          apply(tr, ui, _old, state: EditorState) {
            let { active, rename } = ui;
            if (tr.docChanged) {
              const moved = new Map<number, number>();
              active.forEach((i, pos) => {
                const at = tr.mapping.map(pos, 1);
                if (state.doc.nodeAt(at)?.type.name === 'tabs') moved.set(at, i);
              });
              active = moved;
              if (rename) {
                const at = tr.mapping.map(rename.pos, 1);
                rename = state.doc.nodeAt(at)?.type.name === 'tabs' ? { ...rename, pos: at } : null;
              }
            }
            const meta = tr.getMeta(tabsKey) as TabsMeta | undefined;
            if (meta?.show) {
              active = new Map(active);
              active.set(meta.show.pos, meta.show.index);
            } else if (tr.selectionSet || tr.docChanged) {
              // The caret in a tab that isn't showing brings it forward (each level, where tabs hold tabs).
              const $head = state.selection.$head;
              for (let d = $head.depth; d > 1; d--) {
                if ($head.node(d).type.name !== 'tab' || $head.node(d - 1).type.name !== 'tabs') continue;
                const pos = $head.before(d - 1);
                const index = $head.index(d - 1);
                if ((active.get(pos) ?? 0) !== index) {
                  if (active === ui.active) active = new Map(active);
                  active.set(pos, index);
                }
              }
            }
            if (meta && 'rename' in meta) rename = meta.rename ?? null;
            return active === ui.active && rename === ui.rename ? ui : { active, rename };
          },
        },
        props: {
          decorations(state) {
            const ui = tabsKey.getState(state);
            if (!ui) return null;
            const decos: Decoration[] = [];
            state.doc.descendants((node, pos) => {
              if (node.type.name !== 'tabs') return node.isBlock && !node.isTextblock;
              const showing = Math.min(ui.active.get(pos) ?? 0, node.childCount - 1);
              const renaming = ui.rename?.pos === pos ? ui.rename.index : null;
              decos.push(Decoration.node(pos, pos + node.nodeSize, {}, { tabsShowing: showing, tabsRename: renaming }));
              node.forEach((child, offset, i) => {
                if (i !== showing) decos.push(Decoration.node(pos + 1 + offset, pos + 1 + offset + child.nodeSize, { class: 'is-hidden' }));
              });
              return true;
            });
            return decos.length ? DecorationSet.create(state.doc, decos) : null;
          },
        },
      }),
    ];
  },
});

/* ---------------- the bar ---------------- */

function TabsView({ node, editor, getPos, decorations }: ReactNodeViewProps) {
  const spec = decorations.find((d) => 'tabsShowing' in (d.spec ?? {}))?.spec as { tabsShowing: number; tabsRename: number | null } | undefined;
  const showing = spec?.tabsShowing ?? 0;
  const titles: string[] = [];
  const kinds: (BoardKind | null)[] = [];
  const empty: boolean[] = [];
  node.forEach((child) => {
    titles.push(String(child.attrs.title ?? 'Tab'));
    kinds.push(boardKindOf(child.firstChild));
    empty.push(isEmptyTab(child));
  });
  const editable = editor.isEditable;

  const [renaming, setRenaming] = useState<number | null>(null);
  // The same, for the field's blur: Esc or Enter has already finished it by the time the field goes.
  const renamingNow = useRef<number | null>(null);
  const [name, setName] = useState('');
  const [menuFor, setMenuFor] = useState<HTMLElement | null>(null);
  const [addFor, setAddFor] = useState<HTMLElement | null>(null);
  const bar = useRef<HTMLDivElement>(null);

  const here = () => {
    const pos = typeof getPos === 'function' ? getPos() : undefined;
    return typeof pos === 'number' ? pos : null;
  };

  const startRename = (i: number) => {
    if (!editable) return;
    setMenuFor(null);
    setName(titles[i] ?? '');
    renamingNow.current = i;
    setRenaming(i);
  };

  // Just made (from / or the + menu): the first tab's title is ready to type.
  useEffect(() => {
    if (spec?.tabsRename == null) return;
    startRename(spec.tabsRename);
    editor.view.dispatch(editor.state.tr.setMeta(tabsKey, { rename: null } satisfies TabsMeta).setMeta('addToHistory', false));
  }, [spec?.tabsRename]);

  // The tab showing stays in view in a bar that scrolls.
  useEffect(() => {
    bar.current?.querySelector<HTMLElement>('.tabs-tab.is-active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [showing, titles.length]);

  const finishRename = (keep: boolean) => {
    const i = renamingNow.current;
    if (i == null) return;
    renamingNow.current = null;
    setRenaming(null);
    const pos = here();
    if (i == null || pos == null) return;
    const tabs = editor.state.doc.nodeAt(pos);
    const title = name.trim().slice(0, 60);
    if (keep && tabs && i < tabs.childCount && title && title !== tabs.child(i).attrs.title) {
      editor.view.dispatch(editor.state.tr.setNodeAttribute(childStart(tabs, pos, i), 'title', title));
    }
    showTab(editor, pos, i);
  };

  /** A new tab at the end, of words or with a canvas or a workbook in it, its name ready to type. */
  const add = (kind: BoardKind | null) => {
    setAddFor(null);
    const pos = here();
    const tabs = pos == null ? null : editor.state.doc.nodeAt(pos);
    if (pos == null || !tabs) return;
    const { tab, paragraph } = editor.schema.nodes;
    const at = pos + tabs.nodeSize - 1;
    const title = kind === 'canvas' ? 'Canvas' : kind === 'workbook' ? 'Workbook' : `Tab ${tabs.childCount + 1}`;
    const tr = editor.state.tr.insert(at, tab.create({ title }, kind ? makeBoard(editor.schema, kind) : paragraph.create()));
    tr.setMeta(tabsKey, { show: { pos, index: tabs.childCount } } satisfies TabsMeta);
    tr.setSelection(selectionIn(tr.doc, at));
    editor.view.dispatch(tr);
    setName(title);
    renamingNow.current = tabs.childCount;
    setRenaming(tabs.childCount);
  };

  /** An empty tab made into words, a canvas or a workbook. An edit, so Undo puts it back. */
  const turn = (i: number, kind: BoardKind | null) => {
    setMenuFor(null);
    const pos = here();
    const tabs = pos == null ? null : editor.state.doc.nodeAt(pos);
    if (pos == null || !tabs || i >= tabs.childCount || !isEmptyTab(tabs.child(i))) return;
    const start = childStart(tabs, pos, i);
    const content = kind ? makeBoard(editor.schema, kind) : editor.schema.nodes.paragraph.create();
    const tr = editor.state.tr.replaceWith(start + 1, start + tabs.child(i).nodeSize - 1, content);
    tr.setMeta(tabsKey, { show: { pos, index: i } } satisfies TabsMeta);
    tr.setSelection(selectionIn(tr.doc, start));
    editor.view.dispatch(tr);
    editor.view.focus();
  };

  const move = (i: number, by: -1 | 1) => {
    setMenuFor(null);
    const pos = here();
    const tabs = pos == null ? null : editor.state.doc.nodeAt(pos);
    const j = i + by;
    if (pos == null || !tabs || j < 0 || j >= tabs.childCount) return;
    const children: PMNode[] = [];
    tabs.forEach((c) => children.push(c));
    [children[i], children[j]] = [children[j], children[i]];
    const tr = editor.state.tr.replaceWith(pos + 1, pos + tabs.nodeSize - 1, children);
    tr.setMeta(tabsKey, { show: { pos, index: j } } satisfies TabsMeta);
    tr.setSelection(selectionIn(tr.doc, childStart(tr.doc.nodeAt(pos)!, pos, j)));
    editor.view.dispatch(tr);
    editor.view.focus();
  };

  const remove = (i: number | 'all') => {
    setMenuFor(null);
    const pos = here();
    const tabs = pos == null ? null : editor.state.doc.nodeAt(pos);
    if (pos == null || !tabs) return;
    const tr = editor.state.tr;
    if (i === 'all' || tabs.childCount === 1) {
      tr.delete(pos, pos + tabs.nodeSize);
      tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(pos, tr.doc.content.size)), -1));
    } else {
      const start = childStart(tabs, pos, i);
      tr.delete(start, start + tabs.child(i).nodeSize);
      const next = Math.max(0, i - 1);
      tr.setMeta(tabsKey, { show: { pos, index: next } } satisfies TabsMeta);
      tr.setSelection(selectionIn(tr.doc, childStart(tr.doc.nodeAt(pos)!, pos, next)));
    }
    editor.view.dispatch(tr);
    editor.view.focus();
  };

  return (
    <NodeViewWrapper className="tabs-block">
      <div className="tabs-bar" ref={bar} role="tablist" contentEditable={false}>
        {titles.map((title, i) =>
          renaming === i ? (
            <input
              key={`rename-${i}`}
              className="tabs-rename"
              aria-label="Tab name"
              value={name}
              size={Math.max(4, name.length + 1)}
              maxLength={60}
              ref={(el) => {
                if (el && !el.dataset.placed) {
                  el.dataset.placed = '1';
                  el.focus();
                  el.select();
                }
              }}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => finishRename(true)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  finishRename(true);
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  e.stopPropagation();
                  finishRename(false);
                }
              }}
            />
          ) : (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={i === showing}
              className={`tabs-tab${i === showing ? ' is-active' : ''}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                const pos = here();
                if (pos == null) return;
                if (i === showing && editable) setMenuFor(menuFor ? null : e.currentTarget);
                else showTab(editor, pos, i);
              }}
              onDoubleClick={() => startRename(i)}
              onContextMenu={(e) => {
                if (!editable) return;
                e.preventDefault();
                const pos = here();
                if (pos != null && i !== showing) showTab(editor, pos, i, false);
                setMenuFor(e.currentTarget);
              }}
              title={editable ? (i === showing ? 'Click for options · double-click to rename' : 'Double-click to rename') : undefined}
            >
              {kinds[i] === 'canvas' && <Shapes className="tabs-kind" size={14} strokeWidth={2} aria-label="Canvas:" />}
              {kinds[i] === 'workbook' && <Sheet className="tabs-kind" size={14} strokeWidth={2} aria-label="Workbook:" />}
              <span>{title}</span>
              {editable && i === showing && <ChevronDown className="tabs-more" size={13} strokeWidth={2.2} aria-hidden />}
            </button>
          ),
        )}
        {editable && (
          <button
            type="button"
            className={`tabs-add${addFor ? ' is-open' : ''}`}
            aria-label="Add a tab"
            aria-haspopup="menu"
            aria-expanded={Boolean(addFor)}
            data-tip={addFor ? undefined : 'Add a tab'}
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => setAddFor(addFor ? null : e.currentTarget)}
          >
            <Plus size={15} strokeWidth={2.2} />
          </button>
        )}
      </div>
      <Popover anchor={menuFor} open={Boolean(menuFor)} onClose={() => setMenuFor(null)} menu className="menu" label="Tab" placement="bottom-start">
        <MenuItem icon={<Pencil size={15} />} onSelect={() => startRename(showing)}>
          Rename
        </MenuItem>
        {empty[showing] && kinds[showing] !== 'canvas' && (
          <MenuItem icon={<Shapes size={15} />} onSelect={() => turn(showing, 'canvas')}>
            Turn into a canvas
          </MenuItem>
        )}
        {empty[showing] && kinds[showing] !== 'workbook' && (
          <MenuItem icon={<Sheet size={15} />} onSelect={() => turn(showing, 'workbook')}>
            Turn into a workbook
          </MenuItem>
        )}
        {empty[showing] && kinds[showing] && (
          <MenuItem icon={<Type size={15} />} onSelect={() => turn(showing, null)}>
            Turn into text
          </MenuItem>
        )}
        <MenuSeparator />
        <MenuItem icon={<ArrowLeft size={15} />} disabled={showing === 0} onSelect={() => move(showing, -1)}>
          Move left
        </MenuItem>
        <MenuItem icon={<ArrowRight size={15} />} disabled={showing >= titles.length - 1} onSelect={() => move(showing, 1)}>
          Move right
        </MenuItem>
        <MenuSeparator />
        <MenuItem icon={<Trash2 size={15} />} danger onSelect={() => remove(showing)}>
          {titles.length === 1 ? 'Delete tabs' : 'Delete tab'}
        </MenuItem>
        {titles.length > 1 && (
          <MenuItem icon={<Trash2 size={15} />} danger onSelect={() => remove('all')}>
            Delete all tabs
          </MenuItem>
        )}
      </Popover>
      <Popover anchor={addFor} open={Boolean(addFor)} onClose={() => setAddFor(null)} menu className="menu" label="Add a tab" placement="bottom-start">
        <MenuItem icon={<Type size={15} />} onSelect={() => add(null)}>
          Text
        </MenuItem>
        <MenuItem icon={<Shapes size={15} />} onSelect={() => add('canvas')}>
          Canvas
        </MenuItem>
        <MenuItem icon={<Sheet size={15} />} onSelect={() => add('workbook')}>
          Workbook
        </MenuItem>
      </Popover>
      <NodeViewContent className="tabs-panels" />
    </NodeViewWrapper>
  );
}
