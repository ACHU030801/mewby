// Exposes a small, fixed API to the floating window. The window gets no Node, no network and no file access.
const { contextBridge, ipcRenderer } = require('electron');

const subscribe = (channel) => (callback) => {
  const handler = (_event, value) => callback(value);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
};

const askRequest = (request) => ({
  prompt: String(request?.prompt ?? ''),
  context: typeof request?.context === 'string' ? request.context : '',
  task: ['tidy', 'chat', 'diagram', 'mewby'].includes(request?.task) ? request.task : undefined,
});

contextBridge.exposeInMainWorld('tabsFloat', {
  status: (refresh) => ipcRenderer.invoke('float:status', Boolean(refresh)),
  layout: () => ipcRenderer.invoke('float:layout'),
  save: (note) => ipcRenderer.invoke('float:save', note),
  addImage: (image, options) =>
    ipcRenderer.invoke('float:image', { type: String(image?.type ?? ''), data: image?.data ?? null }, { toBinder: options?.toBinder === true }),
  openPage: (id) => ipcRenderer.invoke('float:page-open', String(id)),
  savePage: (id, patch) => ipcRenderer.invoke('float:page-save', String(id), patch ?? null),
  pageVersion: (id) => ipcRenderer.invoke('float:page-version', String(id)),
  newPage: (parentId) => ipcRenderer.invoke('float:page-new', typeof parentId === 'string' ? parentId : null),
  renameNode: (id, title) => ipcRenderer.invoke('float:node-rename', String(id), String(title ?? '')),
  moveNode: (id, to) => {
    const where =
      to && typeof to === 'object'
        ? 'into' in to
          ? { into: typeof to.into === 'string' ? to.into : null }
          : 'before' in to
            ? { before: String(to.before) }
            : { after: String(to.after) }
        : null;
    return ipcRenderer.invoke('float:node-move', String(id), where);
  },
  trashNode: (id) => ipcRenderer.invoke('float:node-trash', String(id)),
  restoreNode: (id) => ipcRenderer.invoke('float:node-restore', String(id)),
  openCanvas: (id) => ipcRenderer.invoke('float:canvas-open', String(id)),
  saveCanvas: (id, patch) => ipcRenderer.invoke('float:canvas-save', String(id), patch ?? null),
  newCanvas: (folderId, title) =>
    ipcRenderer.invoke('float:canvas-new', typeof folderId === 'string' ? folderId : null, typeof title === 'string' ? title : ''),
  canvasImage: (src) => ipcRenderer.invoke('float:canvas-image', String(src)),
  openWorkbook: (id) => ipcRenderer.invoke('float:workbook-open', String(id)),
  saveWorkbook: (id, patch) => ipcRenderer.invoke('float:workbook-save', String(id), patch ?? null),
  newWorkbook: (folderId) => ipcRenderer.invoke('float:workbook-new', typeof folderId === 'string' ? folderId : null),
  setMode: (mode) => ipcRenderer.send('float:mode', mode === 'canvas' || mode === 'workbook' ? mode : 'note'),
  sidebar: (width) => ipcRenderer.send('float:sidebar', Number(width) || 0),
  chooseTarget: (id) => ipcRenderer.send('float:target', String(id)),
  speech: () => ipcRenderer.invoke('float:speech'),
  transcribe: (wav, draft) => ipcRenderer.invoke('float:transcribe', wav ?? null, draft === true),
  ai: () => ipcRenderer.invoke('float:ai'),
  ask: (id, request) => ipcRenderer.invoke('float:ask', String(id), askRequest(request)),
  // The answer's pieces go to onText as Claude writes them; the promise brings the whole answer at the end.
  askStream: (id, request, onText) => {
    const name = String(id);
    const heard = (_event, from, text) => {
      if (from === name && typeof text === 'string' && typeof onText === 'function') onText(text);
    };
    ipcRenderer.on('float:ask-text', heard);
    return ipcRenderer.invoke('float:ask-stream', name, askRequest(request)).finally(() => ipcRenderer.removeListener('float:ask-text', heard));
  },
  stopAsk: (id) => ipcRenderer.send('float:ask-stop', String(id)),
  tidyImages: (keep) => ipcRenderer.send('float:tidy-images', Array.isArray(keep) ? keep.filter((k) => typeof k === 'string') : []),
  setOpen: (open) => ipcRenderer.send('float:open', Boolean(open)),
  takeFocus: () => ipcRenderer.send('float:take-focus'),
  drag: (phase) => ipcRenderer.send('float:drag', String(phase)),
  passthrough: (ignore) => ipcRenderer.send('float:passthrough', Boolean(ignore)),
  diag: (line) => ipcRenderer.send('float:diag', String(line).slice(0, 200)),
  bubble: (size) => ipcRenderer.send('float:bubble', Number(size)),
  resize: (phase, size) =>
    ipcRenderer.send('float:resize', String(phase), size ? { width: Number(size.width), height: Number(size.height) } : null),
  openBinder: (id, kind) => ipcRenderer.send('float:binder', typeof id === 'string' ? id : null, kind === 'canvas' || kind === 'workbook' ? kind : 'page'),
  menu: (id, kind) => ipcRenderer.send('float:menu', typeof id === 'string' ? id : null, kind === 'canvas' || kind === 'workbook' ? kind : 'page'),
  // Reminders: the list for the chips, a change from a chip, and the chips in the notes being written.
  reminders: () => ipcRenderer.invoke('float:reminders-list'),
  remindersPulse: () => ipcRenderer.invoke('float:reminders-pulse'),
  updateReminder: (id, patch) => ipcRenderer.invoke('float:reminder-update', String(id), patch && typeof patch === 'object' ? { ...patch } : null),
  deleteReminder: (id) => ipcRenderer.invoke('float:reminder-delete', String(id)),
  syncReminderNotes: (notes) => ipcRenderer.invoke('float:reminders-notes', Array.isArray(notes) ? notes : []),
  openReminders: () => ipcRenderer.send('float:reminders-open'),
  onReminders: subscribe('float:reminders'),
  onRevealReminder: subscribe('float:reveal-reminder'),
  // Habits: the one waiting on you (the companion holds it up), answering it, and the Habits page.
  habitCurrent: () => ipcRenderer.invoke('float:habit-current'),
  answerHabit: (id, answer) => ipcRenderer.invoke('float:habit-answer', String(id), String(answer)),
  openHabits: () => ipcRenderer.send('float:habits-open'),
  onHabit: subscribe('float:habit'),
  sulkCurrent: () => ipcRenderer.invoke('float:sulk-current'),
  onSulk: subscribe('float:sulk'),
  // A lively companion's strolls: the window walks a little way from its spot and back.
  stroll: (to) => ipcRenderer.invoke('float:stroll', ['away', 'go', 'home', 'hurry', 'stop'].includes(to) ? to : 'stop'),
  onWalk: subscribe('float:walk'),
  // The menu's Actions (something to do now), and whether it's napping, for the menu to offer to wake it.
  onAct: subscribe('float:act'),
  napping: (asleep) => ipcRenderer.send('float:life', Boolean(asleep)),
  // A chat with the companion: the menu asking for it, and what it knows about itself and your day.
  onMewbyChat: subscribe('float:mewby-chat'),
  onNameCompanion: subscribe('float:name-companion'),
  nameCompanion: (name) => ipcRenderer.invoke('float:companion-name', String(name ?? '')),
  mewbyFacts: () => ipcRenderer.invoke('float:mewby-facts'),
  // Saved chats about a binder page (a page tab's chat): the page's list, one chat, saving one, deleting one.
  chats: (pageId) => ipcRenderer.invoke('float:chats', String(pageId)),
  chat: (id) => ipcRenderer.invoke('float:chat', String(id)),
  saveChat: (id, pageId, turns) => ipcRenderer.invoke('float:chat-save', String(id), String(pageId), Array.isArray(turns) ? turns : []),
  deleteChat: (id) => ipcRenderer.invoke('float:chat-delete', String(id)),
  onLayout: subscribe('float:layout'),
  onStatus: subscribe('float:status'),
  onFocus: subscribe('float:focus'),
  onQuitting: subscribe('float:quitting'),
  readyToQuit: () => ipcRenderer.send('float:quit-ready'),
});
