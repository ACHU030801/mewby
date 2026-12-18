import { useMemo, useState } from 'react';

// A curated set: enough to label pages and decorate notes without a heavy dependency.
const GROUPS: { name: string; items: [string, string][] }[] = [
  {
    name: 'Work',
    items: [
      ['📄', 'page document'], ['📝', 'memo note write'], ['📓', 'notebook journal'], ['📔', 'notebook diary'], ['📒', 'ledger'],
      ['📚', 'books library'], ['📖', 'book read'], ['🗂️', 'dividers index folders'], ['📁', 'folder'], ['🗃️', 'card file box'],
      ['📌', 'pin pushpin'], ['📎', 'paperclip attach'], ['✏️', 'pencil edit'], ['🖊️', 'pen'], ['📐', 'ruler design'],
      ['📊', 'chart bar stats'], ['📈', 'chart up growth'], ['📉', 'chart down'], ['🗓️', 'calendar schedule'], ['⏰', 'alarm clock time'],
      ['✅', 'check done tick'], ['☑️', 'checkbox'], ['🎯', 'target goal'], ['🚀', 'rocket launch ship'], ['💼', 'briefcase work'],
      ['🧭', 'compass direction'], ['🔑', 'key access'], ['🔒', 'lock private'], ['🧪', 'test experiment'], ['🛠️', 'tools build'],
      ['⚙️', 'gear settings'], ['💻', 'laptop computer code'], ['🖥️', 'desktop'], ['📱', 'phone mobile'], ['🧩', 'puzzle piece'],
      ['🐛', 'bug'], ['📦', 'package box release'], ['🔗', 'link chain'], ['📣', 'announce megaphone'], ['💬', 'chat comment'],
    ],
  },
  {
    name: 'Ideas',
    items: [
      ['💡', 'idea bulb'], ['✨', 'sparkles new'], ['⭐', 'star favourite'], ['🌟', 'glowing star'], ['🔥', 'fire hot'],
      ['⚡', 'lightning fast'], ['🧠', 'brain think'], ['🔭', 'telescope explore'], ['🔍', 'search magnify'], ['🎨', 'palette art design'],
      ['🎵', 'music'], ['🎬', 'film movie'], ['📷', 'camera photo'], ['🎁', 'gift'], ['🏆', 'trophy win'],
      ['❤️', 'heart love'], ['💜', 'purple heart'], ['💚', 'green heart'], ['💙', 'blue heart'], ['🧡', 'orange heart'],
    ],
  },
  {
    name: 'People',
    items: [
      ['👋', 'wave hello'], ['🙂', 'smile'], ['😄', 'grin happy'], ['😎', 'cool'], ['🤔', 'thinking'],
      ['😅', 'sweat'], ['🥳', 'party celebrate'], ['😴', 'sleep'], ['🙌', 'raised hands'], ['👏', 'clap'],
      ['👍', 'thumbs up yes'], ['👎', 'thumbs down no'], ['🤝', 'handshake deal'], ['💪', 'strong muscle'], ['🙏', 'thanks please'],
      ['👀', 'eyes look'], ['🧑‍💻', 'developer coder'], ['👩‍🍳', 'cook chef'], ['🧘', 'calm meditate'], ['🏃', 'run exercise'],
    ],
  },
  {
    name: 'Nature',
    items: [
      ['🌱', 'seedling grow'], ['🌿', 'herb leaf'], ['🍀', 'clover luck'], ['🌸', 'blossom flower'], ['🌻', 'sunflower'],
      ['🌳', 'tree'], ['🌊', 'wave ocean'], ['⛰️', 'mountain'], ['🌙', 'moon night'], ['☀️', 'sun day'],
      ['🌈', 'rainbow'], ['❄️', 'snow winter'], ['🍂', 'autumn leaves'], ['🐝', 'bee'], ['🦋', 'butterfly'],
    ],
  },
  {
    name: 'Life',
    items: [
      ['🏠', 'home house'], ['✈️', 'travel plane'], ['🗺️', 'map trip'], ['🏖️', 'beach holiday'], ['🚲', 'bike'],
      ['☕', 'coffee'], ['🍵', 'tea'], ['🍳', 'cooking breakfast'], ['🥗', 'salad food'], ['🍰', 'cake'],
      ['🛒', 'shopping cart'], ['💰', 'money budget'], ['💳', 'card payment'], ['🏥', 'health hospital'], ['💊', 'medicine'],
      ['🎓', 'study graduate'], ['🎮', 'game'], ['🧳', 'luggage'], ['🪴', 'plant'], ['🐶', 'dog pet'],
    ],
  },
  {
    name: 'Symbols',
    items: [
      ['❗', 'important exclamation'], ['❓', 'question'], ['⚠️', 'warning'], ['🚫', 'no forbidden'], ['🔴', 'red circle'],
      ['🟠', 'orange circle'], ['🟡', 'yellow circle'], ['🟢', 'green circle'], ['🔵', 'blue circle'], ['🟣', 'purple circle'],
      ['➡️', 'arrow right'], ['🔁', 'repeat loop'], ['➕', 'plus add'], ['✖️', 'cross'], ['💯', 'hundred'],
    ],
  },
];

interface Props {
  onPick: (emoji: string) => void;
  onRemove?: () => void;
}

export function EmojiPicker({ onPick, onRemove }: Props) {
  const [query, setQuery] = useState('');
  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return GROUPS;
    const items = GROUPS.flatMap((g) => g.items).filter(([, k]) => k.includes(q));
    return [{ name: items.length ? 'Results' : 'No matches', items }];
  }, [query]);

  return (
    <div className="emoji-picker">
      <div className="emoji-search-row">
        <input
          data-autofocus
          className="field"
          placeholder="Search emoji"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && groups[0]?.items[0]) onPick(groups[0].items[0][0]);
          }}
          aria-label="Search emoji"
        />
        {onRemove && (
          <button type="button" className="btn btn-quiet btn-small" onClick={onRemove}>
            Remove
          </button>
        )}
      </div>
      <div className="emoji-scroll">
        {groups.map((g) => (
          <section key={g.name}>
            <h4 className="emoji-group">{g.name}</h4>
            {g.items.length === 0 ? (
              <p className="emoji-empty">Try a word like “star”, “book” or “done”.</p>
            ) : (
              <div className="emoji-grid">
                {g.items.map(([e, k]) => (
                  <button key={e + k} type="button" className="emoji-cell" title={k.split(' ')[0]} aria-label={k.split(' ')[0]} onClick={() => onPick(e)}>
                    {e}
                  </button>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}

export const RANDOM_ICONS = ['📄', '📝', '💡', '📌', '🗂️', '🎯', '🌱', '✨', '📚', '🧭'];
