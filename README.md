# Mewby: personal notes

Mewby is a notes app that runs on your own machine. A folder tree sits on the left and a rich page editor on the right. Each folder has its own colour, and every page shows the folder it lives in, in that colour. Beside pages, a folder can hold canvases (whiteboards for flowcharts, architecture diagrams and sketches) and workbooks (spreadsheets with formulas).

## The Mac app

Mewby is also a Mac app. It runs the binder in the background and adds a floating note bubble that sits over every app.

```sh
npm install
npm run app:install   # builds Mewby.app and copies it into /Applications
```

`npm run app` builds it without installing (`release/Mewby-darwin-arm64/Mewby.app`). Then open **Mewby** from Applications, Launchpad or Spotlight:
- **Bubble:** it appears in the bottom-right corner. Click it, or press **⌃⌥N** from any app, to write a note (see Floating notes below).
- **Menu bar icon:** a small folder icon in the menu bar is where you make a new note, open the binder or its Reminders, show or hide the bubble, or quit. Mewby has no Dock icon.
- **The binder website:** while Mewby runs, the binder is at http://127.0.0.1:3001. Use **Open Binder** in the menu; it opens in your default browser. Use `127.0.0.1`, not `localhost`, in case another app holds `localhost:3001`.
- **Opening it again** while it runs brings up a new note.
- **Starting:** Mewby doesn't start at login; open it when you want it. Quitting it stops the binder too.

If the binder is already running from this project (`npm start` or `npm run dev`), Mewby uses that instead of starting its own. When that one stops, Mewby takes over within a few seconds. If Mewby is running first, `npm run dev` can't take port 3001; Vite then forwards to Mewby's server, so quit Mewby while you work on the server code.

The app is signed only for this Mac (an ad-hoc signature, no Apple developer ID). It opens normally here. Copied to another Mac, it would need right-click, then Open, the first time. `npm run app:icons` (`build/make-icons.mjs`) renders the app icon from Mewby, the quick-note cat (`floating/catArt.ts`), and the menu bar icon from the app mark (`public/favicon.svg`).

## Run it from the project

You need Node 24 or newer. The server uses Node's built-in SQLite and runs its TypeScript directly, so there is no build step for the API.

```sh
npm install
npm run dev
```

Open the address Vite prints, usually http://localhost:5173. The API runs on port 3001, and Vite forwards `/api` and `/uploads` to it.

To build and serve a single production copy on http://127.0.0.1:3001:

```sh
npm run build
npm start
```

The server only listens on 127.0.0.1, so nothing is exposed to your network. To use a different port, set `PORT` (for example `PORT=4000 npm start`); in development, set the same `PORT` for `npm run dev` and Vite will forward to it.

## Floating notes

A small bubble that floats over every app on your Mac. Click it, or press **⌃⌥N** (Control-Option-N) from anywhere, to jot a note without leaving what you're doing. It comes with the Mac app. To run it from the project instead:

```sh
npm run start:all   # builds everything, then starts the notes server and the floating bubble together
```

Or, if the server is already running, start just the bubble with `npm run float`.

- **Tabs:** the quick note has tabs along the top, like a browser. Each tab is a note you're writing, or a page, canvas or workbook from the binder, so you can keep a page open and still jot something new beside it.
  - **+** offers **New note** (or press ⌘T), **New canvas** and **New workbook**, each in a new tab. **×** (or ⌘W) closes one. Closing a note with writing in it shows **Undo** for a few seconds; ⌘⇧T also brings back the tab you closed last.
  - Click a tab, or use ⌃Tab and ⌃⇧Tab (or ⌘⇧] and ⌘⇧[), to move between them; ⌘1 to ⌘8 jump to a tab by place and ⌘9 to the last.
  - Each tab keeps its own place: the text, where the cursor was, and undo, which never reaches into another tab.
  - Your tabs, and the notes in them, are still there the next time Mewby starts.
- **Folder, page, canvas or workbook:** click the tab in front to choose what it holds:
  - **A folder:** the note in this tab files there when you press ⌘↵. The first time, notes go to a **Quick notes** folder, which is created on your first save. The line at the bottom says where the note will go.
  - **A page:** the page opens in a tab of its own, with the cursor at its end, so you carry on where it left off. If it's already open, its tab comes forward instead. A blank note gives its tab to the page. It saves as you type, title included, just like the binder; there is no Save button, only **New note**, which opens a new note tab.
  - **A canvas:** it opens in a tab of its own, and the card grows to fit it (800 × 720 at first; resize it and canvas tabs keep that size, apart from notes). Draw as you would in the binder. It saves as you draw, and so does its name, which you can change at the top of the card. Pictures you paste or drop go straight into the binder. Esc first lets go of the shape you selected (or finishes what you're drawing), then closes the card. **Open**, **Export** and **Save as image** are in the binder's ☰ menu, not here.
  - **New canvas** (under **+**) makes an empty canvas in the binder, in the folder this tab's note would go to (**Quick notes** the first time), so it needs Mewby running.
  - **A workbook:** it opens in a tab of its own, and the card grows to fit it (760 × 640 at first; resize it and workbook tabs keep that size, apart from notes and canvases). It works as in the binder: type in cells, write formulas, format, sort, freeze rows, add sheets, copy and paste. It saves as you type, and so does its name, which you can change at the top of the card. Esc first stops what you're typing in a cell (or closes a menu), then closes the card. **Import CSV** and **Download as CSV** are in the binder's ⋯ menu, not here.
  - **New workbook** (under **+**) makes an empty workbook in the binder, in the same folder a new canvas would go to, so it needs Mewby running too.
  - **A link to a canvas, workbook or page** (the one `/diagram` puts in, say) opens it in a tab here: click the link, then the address in the bar that appears under it. A page you can't open in the card opens in the binder.
  - A canvas or workbook is put away while the card is closed, to keep the quick note light, and opens fresh next time, with any changes made in the binder. If Mewby stops while you draw or type, keep it open: it saves once Mewby is back.
  - The list shows your folders and the pages, canvases and workbooks changed last; ones already in a tab say **open**. Type in the box at the top to find any of them.
  - **Open in the binder at the same time:** changes from one show up in the other, when you switch to it or within a few seconds if it's in view. A page in a tab behind catches up when you click its tab. If both change different paragraphs before either saves, both changes are kept; if both change the same paragraph, the one saved last wins.
  - Images you add to an open page go straight into the binder, so that needs Mewby running. If Mewby stops while a page is open, your changes wait in the note and are saved when it's back, even if you quit in between. A page tab that can't load because Mewby isn't running says so and opens once it is. If a page is deleted while open, what was on it becomes a note in its place so nothing is lost; a page sent to Trash closes its tab and says why.
- **Writing:** the title is optional; without one, the first line becomes the title. The note uses the binder's editor:
  - Type `/` for tables, code, panels, tabs, expand, status, date, emoji, links, quotes, dividers, headings and lists.
  - **Secret:** `/secret` adds a password, key or code that shows as dots on the page (always eight, so the length doesn't show). The eye shows it for 30 seconds; the copy button puts it on the clipboard without showing it. Click the dots to change it. Copied along with other text it comes out as dots (pasted back into Mewby it's still the secret), and it never turns up in search. It's hidden on screen only: the note is stored as written, on this Mac.
  - **Task table:** `/task table` (or `/tas` and pick it) adds a table with **Sl no**, **Title**, **Assignee** and **Status** columns, three rows ready to fill, each starting **To do**. Tab from a row's status goes to the next task's title, and Tab in the last cell adds a row, numbered and To do. The numbers close up when you delete a row; type your own in place of a number and it's kept. A note that starts with one and has no title is called **Tasks**.
  - Markdown shortcuts work as you type: `- ` for a list, `[] ` for a task, `#` for a heading, three backticks for code.
  - ⌘K adds a link.
  - **Comments:** select words and click **Comment** (or press ⌘⌥M), as in the binder; click commented words to reply, edit or resolve. See **Comments** under the binder's formatting.
  - The toolbar above the note has the rest. On a narrow note it folds some groups away, but everything is still in the **+** menu, the `/` menu or on the keyboard.
  - **Images:** paste a screenshot, drop a file onto the note, or use `/image`. They wait on your Mac with the note and are uploaded to the binder when it's filed, so this works even when the binder isn't running. Images can be PNG, JPEG, GIF, WebP, AVIF or SVG, up to 25 MB.
  - **Links to pages:** type `@` and part of a page's title. Clicking the link opens that page in the binder.
  - **Links to headings:** in a page tab, point at a heading and click the link button at its end. The link opens the page in the binder at that heading. A note you're still writing has no address yet, so its headings don't get one.
  - **Jump to a heading further down:** select some words (a task, say), press ⌘K and pick one of the note's headings, or type a few of its words and press Enter. Clicking those words then scrolls the card to that heading. This works in a note you're still writing too.
  - **Dictation:** click the mic and speak in any language; it's written down in English, with the words so far in grey as you speak (see Dictation below). The footer shows how long it has been listening; Esc throws the recording away without closing the note. It uses the binder's server, so unlike saving it needs Mewby running.
  - **Ask Claude:** type `/ask` to have Claude write, `/summarize` or `/action items` for the whole note, or select text and use the ✦ Claude button or ⌘J for writing help (see Ask Claude below). Like dictation, it needs Mewby running.
  - **Chat with Claude:** click the speech-bubble button in the note's header (or type `/chat`) and the note turns into a conversation about it, as in the binder (see Chat below). The ← arrow (or Esc) takes you back to the note just as you left it, and the chat stays as it was, even an answer still being written. **Insert in note** goes back to the note and puts the answer at your cursor. Each tab has its own chat.
- **Saving:** press ⌘↵ to save. The note is cleared, ready for the next one in the same tab, and **Open** shows the page in the binder.
- **Closing:** press Esc or click the bubble. Esc closes a menu or the chat first, if one is open.
- **Moving:** drag the bubble anywhere on the screen, including down beside the Dock (not under the menu bar). Near the top or left of the screen, the note opens downward or to the right.
- **Resizing:** drag the note's edges or corner on the side away from the cat (with the cat bottom-right: the top edge, the left edge or the top-left corner). The size is remembered; **Reset Note Size** in the cat's menu puts it back.
- **Sidebar:** click the panel button at the left end of the note's toolbar (or press ⌘\\) to open a sidebar of your binder's folders, pages, canvases and workbooks, in the same order as the binder, with **Quick notes** first. Click a folder to fold it open or shut, or the arrow beside a page that holds pages. Click a page, canvas or workbook to open it in a tab (its tab comes forward if it's already open). Point at a folder or page and click its **⋯** for **New page inside**, **New canvas inside** or **New workbook inside**, as in the binder's sidebar: it's made in the binder straight away (so Mewby needs to be running), listed under that folder or page, and opened in a new tab. A new page opens with its title ready to type; press Return to go on to its text. What the tab in front holds is highlighted, and the folders above it open so you can see it. The sidebar starts closed. Opening it makes the note 220px wider, so your writing keeps its width, and closing it puts the note back to its size; it stays open or closed while Mewby runs. At the note's default width, the toolbar's **Open in binder** button moves into the **More** menu to make room.
- **Companion size:** choose Small, Medium (the default), Large or Extra Large from **Companion Size** in the bubble's menu. For any size in between, pinch on the trackpad with the pointer over the companion: spread your fingers to make it bigger, pinch them together to make it smaller. It stays centred where it is, and the size is remembered.
- **Menu:** right-click the bubble (or use the menu bar icon) to open the binder, choose your companion and its size (and whether the whole panda strolls), have the whole panda do something from **Actions**, **Chat with Mewby**, move the bubble back to the corner, reset the note size, hide or show it, or quit.
- **Companion:** the bubble is Mewby, the cat, unless you choose someone else: a whole cat, Ginger (a blue-eyed ginger kitten), a rider (bearded, in his riding jacket), a dog, a princess, a snake, an owl, a fox, a bunny, a panda, a whole panda (sitting up, painted softly, with its legs, pink paw pads and a bamboo stalk), a penguin, a frog, a little dragon, a bear, a hamster, a unicorn or a robot. Choose from **Companion** in the bubble's menu, or click the cat at the top of the binder's sidebar. The binder and the bubble always show the same one, and each looks around, blinks and celebrates a saved note in its own way.
- **The whole panda's day:** in the bubble, the whole panda has a life of its own. It's never quite still: it breathes, and a breeze stirs its bamboo leaves.
  - **Strolls:** now and then it stands up, walks a little way along the screen, looks about and walks back to its spot. Point at it and it stops to look at you, then heads home once you've gone. Opening the note brings it home at once, and dragging it mid-stroll makes where you drop it its new spot. Untick **Whole Panda Strolls About** under **Companion** in the bubble's menu to keep it sitting.
  - **Carried:** drag the bubble and it gets up and walks along under the pointer, facing the way you carry it and hurrying when you move fast. Hold it still and it stands waiting; let go and it sits down where you left it, smiling. A napping panda wakes up to walk, and a cross one walks cross.
  - **Grins, waves, hops and jumps:** every half minute or so it does something: grins, hops, looks about, waves, tilts its head as if wondering, or sways humming a tune with notes rising. Point at it and it smiles for as long as the pointer stays, and on the way in it often waves, hops, tilts its head or hums for you; come back to it after a quiet spell and it waves hello. It jumps with a paw in the air when you save a note or press **Done** on a habit.
  - **Naps:** after a long quiet spell it lies down for a nap like a baby panda: on its tummy with its head on its paws, hugging its bamboo, a pink sole up behind it. A little bubble at its nose grows and shrinks as it breathes (and now and then pops), Zs rise, and a foot twitches as it dreams. It naps the same way while the binder isn't running. Point at it to wake it; it sits up, stretches and yawns.
  - **Cross:** a habit nudge left waiting 10 minutes makes it grumpy: it puts its bamboo away, folds its arms, and glares from under heavy brows with a frown and pink cheeks, stamping a foot and huffing now and then, with the habit's drawing beside it. **Done** or **Later** puts it right. Leave the nudge until it gives up (45 minutes) and it sulks for half an hour more, unless you do a habit; **Skip** gets a short huff.
  - **Actions:** to see any of this now, right-click it and choose from **Actions**: **Walk About** (even with strolls turned off), **Nap** (or **Wake Up**), **Hop**, **Jump**, **Happy Dance** (it gets up and dances to a beat, kicking its feet, a paw in the air and its bamboo swinging, then twirls and sits), **Grin**, **Wave**, **Tilt Head**, **Hum a Tune**, **Look About** or **Get Cross** (a few seconds' huff). Napped from the menu, it sleeps on while the pointer stays over it; move the pointer away and back to wake it. Actions is there while the note is closed.
- **Chat with Mewby:** right-click the bubble (or use the menu bar icon) and choose **Chat with Mewby** to ask it how it is, and why. The note card opens as a chat with your companion: its face, mood and all, heads it, with how it feels under its name ("Cross · Drink water is waiting", "Sulking until 10:35 AM", "Happy to see you"). It greets you by saying why straight away, from what the app actually knows: which habit it nudged you about and when, how long it has waited, when a sulk ends, how many habits you've done today. A habit waiting on you has **Done** and **Later** right under its greeting, the same as in the note (Done cheers it up at once); sulking, it offers **Open Habits**, since doing any habit ends a sulk. Then ask it anything ("Why are you cross?", "How am I doing today?", "What's coming up next?", "Cheer me up"): Claude answers as Mewby, in a line or three, from its mood and your habits as they are when you ask. It can't do things from the chat; it tells you where to. ← or Esc goes back to the note. The talk is kept on this Mac for a while (six hours), so opening the chat again shows it above a new greeting; **New chat** clears it.
  - With **Reduce motion** on (System Settings › Accessibility › Display), it doesn't stroll, hop, wave, hum, breathe, huff or stamp, and when carried it stands without walking; its faces (the smile for the pointer too), its folded arms and its nap lying down still show.
- **When the server isn't running:** notes are kept on your Mac and a badge on the bubble counts them. They are filed as soon as the server is back. Half-written notes are kept too. Pages can only be opened while it's running.
- **Settings:**
  - `TABS_SHORTCUT` changes the shortcut, for example `TABS_SHORTCUT="Control+Shift+Space" npm run float`.
  - `TABS_URL` points the bubble at a server on a different port.

The bubble's own files (position, size, note size, waiting notes and their images) live in `~/Library/Application Support/Mewby/Floating`.

## Dictation

Speak in any language and the note gets English text: French, German, Spanish, Japanese, Hindi and about 95 more are turned into English, and English stays as you said it. It runs entirely on your Mac with [Whisper](https://github.com/openai/whisper), through [whisper.cpp](https://github.com/ggml-org/whisper.cpp), so nothing you say leaves the machine and it works offline. A sentence takes about a second on Apple silicon.

It's set up once per Mac:

```sh
npm run speech:setup
```

That builds whisper.cpp into `vendor/whisper` (a private copy of cmake goes there too if you don't have one) and downloads two models, about 540 MB, into `~/Library/Application Support/Mewby/Whisper`. Run `npm run app:install` afterwards so the Mac app includes it. If you set dictation up before the live grey words came in, run `npm run speech:setup` once more: it adds whisper.cpp's server, which they need, and keeps the models you have.

- **Using it:** click the mic in the toolbar (in the binder and the quick note), speak, and click it again. The text goes in at the cursor. Esc while it's listening throws the recording away. Recordings stop on their own after 5 minutes.
- **Live words:** as you speak, what Whisper has understood so far shows in grey where the text will go, catching up about once a second, so you can see it's following you. It's a first guess and can change as you go on. When you click the mic again, the whole recording is written down properly and the real text takes the grey's place (it can differ a little, since Whisper then hears everything at once). The grey words are only on screen: they're never saved, and ⌘Z treats the dictation as one step. Esc clears them along with the recording.
- **Microphone access:** the first time, macOS asks whether Mewby may use the microphone; in the binder, Chrome asks for the page. If you said no, turn it on in System Settings › Privacy & Security › Microphone (or from the icon in Chrome's address bar). Each new build of the app is a new signature to macOS, so it may ask again after `npm run app:install`.
- **Tidy with Claude:** after each dictation, a small **Tidy with Claude** button appears under the words. It takes out the ums and false starts, keeps only what you meant when you correct yourself ("at 3, no wait, 4"), fixes punctuation, and lays out things you listed as a list. It keeps your words. **Undo** on the button (or ⌘Z) brings back exactly what you said. Ignore it and it goes away as soon as you write on, click elsewhere or press Esc. Dictation itself stays on your Mac; only when you press the button does the text Whisper wrote go to Claude (see Ask Claude below).
- **Good to know:** quality is best for widely spoken languages; less common ones can come out rougher. A clip cut off mid-sentence can come out oddly, since Whisper tends to finish the sentence itself. Silence and background noise are skipped rather than written down. For the live words, the model stays loaded while you dictate and for 5 minutes after (about 800 MB of memory), then lets go; the next dictation loads it again in about a second.
- **Settings:** `TABS_WHISPER_DIR` keeps the models somewhere else; `TABS_WHISPER_MODEL` points at a different Whisper model file, such as a larger one for harder languages.

## Ask Claude

Claude can write into a note: a checklist, a draft, a summary, a fixed sentence. Mewby asks through the Claude CLI (Claude Code) on your Mac, signed in as you, so there is no API key to set up.

- **Writing something new:** type `/ask` on any line (or press ⌘J with nothing selected) and say what you want. Enter sends; Shift+Enter starts a new line. The answer goes in where you asked, in place of an empty line or just after the line you were on. Lists, checklists, headings and code come in as the note's own blocks.
- **Summarize the whole note:** type `/summarize`, choose **Summarize with Claude** from the page's ⋯ menu, or press ⌘J and pick **Summarize this note** (offered once a note has a couple of sentences). Claude reads the whole note, tables, panels and the title included, and writes a line on what it's about plus the key points, decisions and tasks. As with writing help, it shows in the box first. **Add to top** (⌘↵) puts it in a **Summary** panel at the top of the note; summarizing again offers **Update summary**, which replaces that panel rather than adding another. **Insert here** puts it where your cursor is instead. Type what to change ("one sentence", "just the tasks") and press Enter to adjust it, and ⌘Z takes it out again.
- **Action items:** type `/action items`, choose **Find action items** from the page's ⋯ menu, or press ⌘J and pick it. Claude lists the to-dos the note records (not decisions or things already done) as a checklist, each with who has it and when it's due if the note says; a due date written as a date chip comes back as one. Look it over in the box, adjust it as above, then **Add to end** (⌘↵) puts it under an **Action items** heading at the end of the note, or **Insert here** puts it at your cursor. Running it again offers **Update action items**: your ticks and any items you added by hand are kept, and only what's missing is added. When the note has no tasks, the box says so and changes nothing.
- **Draw it as a diagram:** type `/diagram` in a page or in the quick note (or choose **Draw as a diagram** from a binder page's ⋯ menu). Press Enter and Claude picks the kind of diagram, or pick one: a flowchart, a sequence of who sends what to whom, the states something goes through, or the things it describes and how they relate. You can also type what it should show ("just the approval steps"). With text selected, Claude draws only that. Claude writes the diagram, Mewby puts it on a new canvas beside the note, adds a link to it where you typed `/diagram` (under the selection, if you made one) and opens the canvas. In the binder the canvas goes in the page's folder. In the quick note it goes in the folder the note will be filed in, or beside the page open in the tab, and it opens in a tab next to the note. It's made of ordinary shapes, arrows and text, so you can move, restyle and add to it, and ⌘Z on the canvas takes it away. If Claude's first try can't be drawn, Mewby asks it once more; if that fails too, the box says so and nothing is made. In the quick note, switching to another tab while Claude draws stops the request.
- **Help with text you've written:** select it and click the **✦ Claude** button that appears above it, or press ⌘J. Pick what you want: Improve writing, Fix spelling & grammar, Make shorter, Make longer, Use simpler words, Change tone (professional, friendly, confident, casual, direct), Continue writing, Summarize or Translate. Or type your own ("turn this into a checklist"). Typing also filters the list, and the arrow keys move through it.
- **Choosing what to keep:** Claude's version shows in the box first; the note doesn't change until you choose. **Replace** (⌘↵) puts it in place of your text, and **Insert below** keeps yours and adds it after (Continue writing and Summarize offer this one first). To adjust the result, type what to change ("less formal", "keep the second sentence") and press Enter. ↻ asks again, and **Discard** leaves the note as it was. A replacement is one undo step, so ⌘Z brings your text back.
- **What it keeps:** formatting, lists, links, status labels, dates, @ page links, images and tables in your selection come back as they were. A secret's value is never sent: Claude sees a stand-in, and the secret is put back afterwards. A summary or action list leaves secrets out altogether.
- **Stopping:** Stop, Esc or a click elsewhere cancels the request, and the note is left as it was.
- **Chat:** click the speech-bubble button at the top right of a binder page (or type `/chat`) to talk the page through with Claude in a panel beside it. In the quick note, the same button in the note's header turns the card into the chat, and ← goes back to the note. Ask anything ("what's still undecided?", "who owns the retry bug?", "turn the second section into an email") and follow up naturally: Claude remembers the conversation and reads the page as it is each time you ask, so edits you make mid-chat count. Answers appear as Claude writes them, so you can start reading straight away. **Insert in page** puts an answer where your cursor is (or at the end, if you haven't clicked into the page), as the page's own blocks; ⌘Z takes it out. Tables in an answer show as tables (a wide one scrolls sideways in the chat) and go into the page as real tables. Stop (or Esc) ends the answer where it is and keeps what Claude has written so far, marked Stopped; if Claude hasn't written anything yet, your question goes back into the box. In the binder, chats are saved with the page once Claude answers: **New chat** starts another, and the clock button beside it (**Earlier chats**) lists the page's chats, the latest first, so you can pick one up where you left it and carry on, Claude getting the conversation as it was. An empty chat also shows the latest three. Each one can be deleted from that list (it asks first), and deleting a page for good deletes its chats; a page in the Trash keeps them. A failed answer isn't saved. In the quick note, a page's tab shares that page's saved chats (the same clock button, the same list, so a chat started in the binder carries on in the card and the other way round); a note that isn't in the binder yet keeps its chat only while the window is open. Moving to another page or tab while Claude is answering stops it: what it had written stays, or the question waits with **Try again**. In the binder the panel stays open from page to page until you close it (×, or Esc in the empty box). Claude can't change the page itself in the chat; it writes, and you choose what goes in.
- **What it needs:** the Claude CLI installed and signed in. Run `claude` once in Terminal to sign in. Mewby looks for it in `~/.local/bin`, `~/.claude/local`, `/opt/homebrew/bin` and `/usr/local/bin`; `MEWBY_CLAUDE_BIN` names it outright.
- **Where your text goes:** unlike dictation, this is not offline. What you type in the box, any selected text, the whole note when you ask for a summary, its action items or a diagram, and the page or note with your conversation each time you chat (secret values aside) go to Anthropic under your Claude account and counts toward your usage. So does what Claude reads from the sources you attach to a chat. Chatting with Mewby sends what you say to it, the last few things said in that chat, Mewby's mood and why, and your habits (their names, schedules and today's progress), but no notes. Nothing else from the binder is sent.
- **What Claude can do here:** only write text. Mewby runs the CLI with every tool turned off (no files, no commands, no web; chatting with Mewby too) and none of your Claude Code hooks, plugins, MCP servers or CLAUDE.md files. The one exception is a chat you attach context to (see **Context** below): Claude then gets Mewby's own read-only tools for those sources, and nothing else. Only pages served by this Mac can ask, so a website open in your browser can't spend your usage.
- **Settings:** `TABS_AI_MODEL` picks the model (`sonnet`, `opus`, `haiku` or a full model name); otherwise it's whatever the Claude CLI uses by default.

## Canvases

A canvas is a whiteboard that lives in the binder beside your pages, for flowcharts, architecture diagrams and quick sketches. It is built on [Excalidraw](https://github.com/excalidraw/excalidraw) (MIT).

- **Making one:** **New canvas** in the sidebar (it goes in the folder you're in), a folder's ⋯ menu (**New canvas inside**), the **Canvas** button on a folder's page, **New canvas** on Home, or search for a name and pick **Create canvas**.
- **Starting:** an empty canvas offers **Start a flowchart** and **Start an architecture diagram**, which lay out a small example to edit, and **Write it as text (Mermaid)**, which turns Mermaid flowchart, sequence or class diagram text into shapes.
- **Drawing:** pick a tool from the toolbar or press its number or letter: R box, D diamond, O ellipse, A arrow, L line, T text, P pencil. Double-click a shape to label it. An arrow drawn from one shape to another sticks to both, so moving a box brings its arrows along. New canvases draw clean (no hand-drawn wobble) in a plain font with right-angled arrows; change any of these in the panel on the left while a shape is selected.
- **More:** paste or drop images; group, lock, align and layer shapes from the right-click menu; **Library** (top right) keeps shapes you reuse; ⌘F finds text on the canvas.
- **Exporting:** the ☰ menu has **Export image** (PNG or SVG, or copy to the clipboard) and **Save to…** for an `.excalidraw` file. **Open** loads one into the canvas, replacing what's there.
- **Saving:** a canvas saves itself like a page, with the same Saving…/Saved indicator. Its images go into `uploads/` with the pages' images. Where you scrolled and zoomed is remembered on each device. Open in two tabs, both tabs' shapes are kept.
- **Search:** the words on a canvas (shape labels, text, frame names) show up in search.
- **Rules:** a canvas sits in a folder or under a page, like a page, but holds nothing itself. Star, rename, duplicate, move and trash it as you would a page. Canvases open in the binder and in the quick note (see **Folder, page, canvas or workbook** above).
- **Fonts:** the canvas fonts come with the binder and the quick note, so canvases work offline. Chinese text uses a large font Excalidraw downloads from its CDN the first time it's needed.

## Workbooks

A workbook is a spreadsheet that lives in the binder beside your pages and canvases, for budgets, lists, trackers and anything you'd add up.

- **Making one:** **New workbook** in the sidebar (it goes in the folder you're in), a folder's ⋯ menu (**New workbook inside**), the **Workbook** button on a folder's page, **New workbook** on Home, or search for a name and pick **Create workbook**.
- **Typing:** click a cell and type; Enter goes down, Tab goes right, and Shift goes back the other way. Double-click a cell, or press F2 or Enter, to change what's in it, or type in the bar above the grid. Esc throws the change away. Numbers, dates (`2026-12-27`, or `27/12/2026` in your region's order), times, percentages (`15%`) and amounts with a currency sign (`$1,200`, `₹12,34,567`) are understood as you type them, and start with an apostrophe (`'0042`) to keep something as text.
- **Formulas:** start with `=`, like `=SUM(B2:B10)` or `=B2*1.18`. While you type one, click or drag over cells (or move with the arrows) to put their address in, each reference gets its own colour in the grid, and the box under the cell suggests functions and shows what each one takes. There are about 100: sums and averages, `SUMIF`/`COUNTIFS` and friends, `IF`, `IFS`, `IFERROR`, `VLOOKUP`, `XLOOKUP`, `INDEX`/`MATCH`, text (`LEFT`, `CONCAT`, `TEXTJOIN`, `TEXT`…), dates (`TODAY`, `EDATE`, `EOMONTH`…) and rounding. Another sheet is `Sheet2!A1` (or `'My sheet'!A1`). A loop shows `#CYCLE!`, and pointing at an error says what went wrong.
- **Formatting:** the toolbar has currency, percent, fewer or more decimals, the **123** menu (number, date, time, text and more), bold, italic, underline, strikethrough, text colour, fill colour and alignment. A formula that adds up prices shows as a price too.
- **Rows, columns and sheets:** right-click a cell or a row or column heading to insert, delete or clear, sort, fit a column to its contents or freeze the rows above. Drag a column heading's edge to resize it, or double-click the edge to fit. Formulas follow the cells they point at when rows, columns or sheets move. Sheets are the tabs along the bottom: **+** adds one, double-click renames it, and its menu duplicates, moves or deletes it.
- **Moving around:** arrows move (⌘ jumps to the edge of the data, Shift selects), the box at the left of the formula bar takes an address (`Q40`, `A1:C20`) to jump to, and the bar at the foot shows the sum, average and count of what's selected.
- **Copy and paste:** ⌘C and ⌘V keep formulas and formatting within Mewby, and ⌘X moves cells. Tables pasted from Excel, Numbers, Google Sheets or a web page come in as cells; what you copy goes out as a table other apps understand. ⇧⌘V pastes values only.
- **Filling:** drag the small square at the corner of the selection to carry on a series (1, 2, 3 or Item 1, Item 2) or copy a formula along, and ⌘D or ⌘R fills down or right. ⌘Enter puts what you typed in every selected cell. ⌘; puts in today's date.
- **Undo:** ⌘Z and ⇧⌘Z (or ⌘Y), up to 200 steps.
- **Importing and exporting:** the ⋯ menu has **Import CSV as a new sheet…** (CSV or TSV, up to 15 MB) and **Download this sheet as CSV**, which Excel opens with its accents intact.
- **Saving:** a workbook saves itself like a page, with the same Saving…/Saved indicator. Open in two tabs, changes to different cells from both are kept. It reopens on the sheet you had open.
- **Search:** sheet names and what you typed into cells (not formulas) show up in search.
- **Rules:** a workbook sits in a folder or under a page and holds nothing itself. Star, rename, duplicate, move and trash it as you would a page. Workbooks open in the binder and in the quick note (see **Folder, page, canvas or workbook** above).

## Page history

Mewby keeps earlier versions of a page as you write, so a paragraph you cut last week, or words that another window saved over, can be read again and put back.

- **Opening it:** the page's ⋯ menu, then **Page history**. A list of versions opens on the right of the page, in the chat's place (the chat steps aside until the list is closed). In a narrow window it comes over the page.
- **What's kept:** a version is the page as it was just before a save. Mewby keeps one:
  - when you come back to a page and start writing, and then every ten minutes while you write;
  - before a big cut: a page of 40 words or more that loses over 40% of them at once;
  - before a restore;
  - before a save that hadn't seen what it replaced: a page closed while another window had changed it, both windows changing the same paragraph, or a page replaced from outside the binder.
- **The list:** **The page now** first, then the versions under Today, Yesterday and earlier days, the latest first. Each shows its time and word count, with a note when it was kept for a reason ("Before a big cut", "Before a restore", "Before it was overwritten") and its title if the page was called something else then.
- **Reading one:** click a version, or move through the list with the arrow keys. It shows in the page's place under a blue band that says when it is from, and can't be changed; you can select and copy from it. The page you're writing stays as it is underneath. **Back to the page**, **The page now** or Esc returns to it.
- **Restoring:** **Restore this version** puts that version's words and title back. The page as it was just before is kept as a version too, and the message that follows has **Undo**.
- **How long:** every version from the last day; for a week, the last of each hour; after that, the last of each day. A page keeps 300 at most, and the oldest go first.
- **Where:** in `notes.db`, with the page, on this Mac. A page in Trash keeps its versions; deleting it for good deletes them too. A duplicated page starts with none.
- **Not in this version:** canvases and workbooks; the list in the quick note (a page changed there still gets its versions, which the binder shows); and seeing what changed between two versions.

## Reminders

Put a reminder on any line of a page or quick note, and Mewby nudges you about that line at the time you pick.

- **Setting one:** type `/remind` on the line. A bell chip goes in at the cursor and its picker opens. Type a time in your own words ("fri 5pm", "in 2 hours", "15 Jan 10:30", "tomorrow") and press Return, or pick **In an hour**, **This evening**, **Tomorrow** (9 AM) or **Next Monday**. If the line already says a time ("Call mom at 5pm"), that time is offered first and the chip starts there. A time with no hour given means 9 AM. Times are read on this Mac; nothing goes to Claude.
- **Repeating:** the picker's Repeat menu: every day, every weekday, every week, every month (a reminder on the 31st falls on the month's last day in shorter months) or every year.
- **The chip:** shows when it nudges ("Tomorrow, 9:00 AM"), with a repeat mark if it repeats. It turns red once overdue and is struck through once done. Click it to change the time, mark it done, or remove it.
- **Tasks:** a reminder in a task line goes with the task. Ticking the task does the reminder; unticking opens it again. Ticking a repeating one moves it to its next time and unticks the task, ready for next time. Done from a notification or the Reminders list ticks the task in the page or note.
- **Deleting:** delete the chip (or its line) and the reminder goes; Undo brings it back. A copied or pasted chip is a new reminder at the same time. A duplicated page gets reminders of its own.
- **Reminders panel:** **Reminders** in the sidebar (with a red count of overdue ones) opens a panel on the right of whatever you have open; the page makes room for it (in a narrow window it comes over the page). It stays open until you close it (×, Esc or the sidebar row again), even across visits. At its top your companion sits beside a box for a new reminder:
  - **What:** type it in the box. A time can be in the words ("Call mom tomorrow 5pm"): the companion picks it up, offers it as the first choice, and saves just "Call mom".
  - **When:** **In an hour**, **This evening**, **Tomorrow** (9 AM, the default) or **Next Monday**, or **Pick a day** for a month to choose from (arrow keys move the day, Page Up and Page Down the month) with a time to type ("7:30pm", "17:45", "noon") or pick (9 AM, 12 PM, 3 PM, 6 PM).
  - **Repeat:** the menu beside **Remind me**.
  - **The companion** reads along as you type (its eyes follow the cursor) and says back when it will remind you ("I'll remind you tomorrow at 5:00 PM, then every weekday."), or what's wrong ("That time has gone by"). It hops when you set one or tick one off, and answers with Undo. While nothing is being typed it says what's overdue or what's next.
  - **Below:** what's overdue, today's and what's coming, each with a round check to tick it off and, on hover or from the keyboard, Snooze, Change time and Delete. **See all reminders** opens the Reminders page.
- **Reminders page:** the panel's **Open the Reminders page** button (or **See all reminders**) opens the full list: the same companion and box at the top, then **Overdue**, **Today**, **Upcoming**, and **Done** (the last 30 days, folded away). Click a reminder's words to open its page scrolled to the line, lit up. Each row has Done, **Snooze** (10 minutes, an hour, tomorrow 9 AM), **Change time** and **Delete**, with Undo in the message that follows. The panel steps aside while this page is open.
- **Notifications:** while Mewby runs, a macOS notification shows the line, where it is and when, with **Done** and **Snooze 10 min**. Clicking it opens the page in the binder at that line, or brings the quick note forward at the line for one in a note. If several come due at once (after the Mac wakes, or when Mewby starts after being closed), they come as one notification ("3 reminders are due") that opens the list. The first time, macOS asks whether Mewby may show notifications; change it later in System Settings › Notifications › Mewby. Reminders only alert while Mewby is running; those missed alert when it next starts.
- **The companion:** when one comes due, the companion hops and a red bell with the overdue count sits on the bubble until they are dealt with. In the binder, the sidebar's companion hops too, the bell on Reminders rings, and the panel's companion wears the same red bell.
- **Quick notes:** a reminder in a note that isn't filed yet still alerts. Filing the note takes its reminders along to the new page. Closing the note's tab removes them (reopening it brings them back).
- **Not in this version:** Apple Reminders or Calendar, the iPhone, and places.

## Habits

Small things for a kinder day, such as water, eye breaks or a stretch. Claude suggests a few, you keep the ones you like, and your companion nudges you through the day.

- **The page:** **Habits** in the sidebar, under Reminders. Your companion stands at the top and talks: it says what's next, thinks while suggestions are on their way, and holds up a habit's drawing when one comes due.
- **Telling it about your day:** the first visit asks for your working hours, which days you work and, if you like, one line about your day ("I sit a lot, and skip lunch on busy days"). There's nothing to pick from a list: Claude chooses the kinds of habit (water, eye breaks, moving, posture, focus, meals, winding down) from what you say. Afterwards they show as a line at the top of the page: **Change** opens them again, and **Suggest more** asks for more with them.
- **Suggestions:** **Suggest habits** asks Claude, through your Claude login, for four to six habits that fit. Claude sees only those answers, the names of the habits you already keep and what you turned down; nothing from your notes goes. **Just Mewby's picks** skips Claude. If Claude isn't set up on this Mac or fails, Mewby offers its own picks and says why: water, eye breaks, moving and posture, with focus, meals and winding down standing in for any kind you already keep or turned down. Each suggestion comes as a card with a drawing, a name, when it would nudge you and a line on why. **Add** keeps it, **Adjust** changes it first, and **Not for me** puts it away; **Not now** puts them all away. Stop ends a suggestion still on its way.
- **Not for me:** is remembered. Mewby won't suggest that kind of habit again (for a habit of no particular kind, just that one), and neither will Claude. The companion says so, with Undo. **Change** lists what you turned down under **Not suggesting**; press one to have it suggested again.
- **When a habit nudges you:** each habit uses one of three timings:
  - **Every so often:** every 15 minutes to 4 hours, between two times ("Every hour, 9 AM – 6 PM, weekdays").
  - **After screen time:** after 15 minutes to 3 hours of using the Mac without a break ("After 20 min of screen time"). Five minutes away from the Mac, locking the screen or sleep starts the count again. Mewby reads how long the Mac has been idle from macOS. That needs no permission, and nothing else about what you do is read.
  - **Once a day** at a time ("Weekdays at 1 PM").
- **Your habits:** a list of what you keep. Each row has its drawing, when it nudges you, a dot for each nudge today (filled once done), a tick to mark it done, Edit, Delete (with Undo) and a switch to turn it off for a while. **Add your own** makes one from scratch: a name, a drawing, the timing, the days, and how it nudges you.
- **Nudges:** while Mewby.app runs, it checks every few seconds. A habit set to **Companion only** (the default for the first two timings) hops your companion on the bubble, holding up the habit's drawing; open the card for **Done**, **Later** (10 minutes) or **Skip**. The whole panda gets cross at a nudge left waiting (see **The whole panda's day** above). A habit set to **Notification too** (the default for once a day) also shows a macOS notification with **Done** and **Later**. A companion-only habit also uses a notification while the bubble is hidden. While you're away from the Mac, only the notification habits nudge. The Habits page shows a waiting nudge too, with the same three answers.
- **Missed nudges:** a nudge waits 45 minutes for an answer. One missed by more than 15 minutes (the Mac was asleep, or Mewby wasn't running) is let go; the habit carries on from its next time. Ticking a habit off between nudges counts it, and an "every so often" habit then skips a nudge due within half its gap (at most 30 minutes).
- **Not in this version:** streaks and history beyond today, and the iPhone.

## Context

Let Claude look things up beyond the page while you chat: your code, an AWS account, a MongoDB database. Claude only reads, and only the sources you attach to that chat.

- **Adding a source:** **Context** in the sidebar, under Habits. Pick one of three buttons:
  - **Folder or repository:** **On this Mac** takes a folder's path (type it, or **Choose…**), and lists the repositories Mewby finds in your Desktop, Documents and code folders, each with **Add**. **Clone a repository** takes the address you'd give `git clone` (`git@bitbucket.org:team/repo.git`, or the repository's web address on Bitbucket, GitHub or GitLab) and, if you like, a branch. Mewby clones just the latest commit, using your own SSH key or git sign-in, and **Update** fetches the latest. Your whole home folder, system folders and `~/Library` can't be added.
  - **AWS account:** a profile from `~/.aws/config`, or an access key and its secret. Mewby checks it with `aws sts get-caller-identity` and shows the account. If the profile isn't signed in, or its sign-in has run out, Mewby says what to run in Terminal (such as `aws login` or `aws sso login`), then **Check again**. Give each source its own key or role with only the read access Claude needs (the ReadOnlyAccess policy at most): that, not the hiding, is what keeps your secrets safe.
  - **MongoDB:** a connection string, and a database if the string doesn't name one. Mewby checks it by listing the collections. Give each source its own user that can only read, and only the databases Claude needs: that, not the hiding, is what keeps your secrets safe.
- **The list:** each source says whether it's ready, with its files, account or collections, or what's wrong, in red. Each has **Check again** (**Update** for a clone), **Edit** and **Remove**, which asks first. Removing a clone deletes Mewby's copy. A folder of yours is never touched.
- **Using it in a chat:** **Add context**, above the chat box, lists your sources. Tick the ones this chat may use (Space or Enter, from the keyboard). They show as chips, and × takes one out. A chat keeps its sources when you come back to it, and a new chat starts with the ones you used last.
- **Watching Claude look:** while Claude works, the chat shows what it's doing ("Searching payments for “retryPolicy”", "Orders: counting users"). Under the answer, **Looked 3 things up** folds that away.
- **What Claude can do with them:** only read.
  - **Folders:** list files, search them, and read one. Claude reads only the files in the folder's own list: in a repository, the files git tracks or would add (so nothing git ignores, and nothing in `.git`); elsewhere, everything but `node_modules` and the like. Files that usually hold secrets are left out too (`.env` and `prod.env`, `.envrc`, keys and certificates' private halves, `credentials`, `kubeconfig`, `.docker/config.json`, service-account JSON, `*.tfstate`, and anything in `.ssh` or `.aws`). A path or a link that leads outside the folder, or to a file not in its list, is refused.
  - **AWS:** the aws CLI's read calls only (list, describe, get and the like), in the source's account. Calls that hand out secrets (Secrets Manager, decrypted parameters, API keys, passwords, access details), write a file or reach a machine are refused, and S3 objects are listed, never read. Rekognition is refused (its requests can name a bucket to read). Each option is checked against the aws CLI's own description of the call, by its full name, and structured options (filters, keys, expression values) go as JSON; no option can name a file, another profile or another endpoint. Claude can only look at the source's own account: any account number in a request must be this account's (so public images and snapshots of other accounts can't be listed by owner), and a bucket, whether named outright, inside an option's JSON, by an S3 ARN or by an `s3://` address, must be one the account lists as its own. Filters that could test a value a piece at a time are refused: DynamoDB's `begins_with` and `contains` outside a key condition, ordering text with `<`, `>` or `BETWEEN`, a wildcard in any filter but a name (`Name`, `tag:Name`, `image-name`, `instance-type`), a CloudWatch Logs filter pattern that matches by a pattern, and attributes or tags named like a secret. Nor can Claude ask for a tag or field named like a secret by itself (`get-tag-values --key DB_PASSWORD`, Cost Explorer grouped by such a tag), since AWS would answer with its values without the name. Claude's `query` (a JMESPath expression) is run by Mewby on the answer after its secrets are hidden, not by the aws CLI, and only so far: a query that does too much is stopped, and an answer is cut at 40,000 characters.
  - **MongoDB:** list collections, find (up to 100 documents at a time), count and aggregate, in the same database. Mewby accepts only a small set of questions and refuses everything else:
    - **Filters** compare a field with a value: equal, `$eq`, `$ne`, `$in`, `$nin`, `$all`, `$exists`, `$type`, `$size`, `$elemMatch` and `$not`, joined by `$and`, `$or` and `$nor`. `$gt`, `$gte`, `$lt` and `$lte` take only a number or a date. There's no `$expr`, `$regex`, `$text`, `$where` or `$jsonSchema`, so nothing compares one field with another or tests text a piece at a time.
    - **Pipelines** use `$match`, `$group`, `$sort`, `$limit`, `$skip`, `$count`, `$unwind`, `$sortByCount`, `$sample`, `$project` and `$lookup`. `$group` groups by a field (or by none) and adds up, counts, or collects fields (`$sum`, `$avg`, `$count`, `$min`, `$max`, `$first`, `$last`, `$push`, `$addToSet`). `$project` shows fields, can show one under a new name and can leave out `_id`, but computes nothing. `$lookup` joins on one field of each collection (`from`, `localField`, `foreignField`, `as`).
    - **Off limits:** `system.` collections, other databases, and any field named like a secret (`password`, `apiKey`, `auth.token`…), which can't be filtered on, sorted by, grouped by or shown.
    - **{name, value} pairs**, such as a settings collection's `{key: "smtp_password", value: …}`: Mewby hides the value by its name, so the value field (and anything under it) can be shown, with its names alongside, but never filtered on, sorted by, grouped by, added up or renamed (the total of one document is its value).
- **Your keys:** keys and connection strings stay in Mewby on this Mac and go straight to the aws CLI and mongosh. Claude never sees them. What Claude reads has its secrets replaced with `[hidden]`:
  - values under a secret's name (`password`, `DB_PASS`, `apiKey`, `ClientSecret`, a name ending in key such as `JWT_KEY`, though not `SortKey` or `S3Key`…), and everything nested under one;
  - a secret's name however it's given its value: `DB_PASSWORD=x` in a command, a quote, `docker run -e` or a comma-separated list (`host:6380,password=x,ssl=True`); a subscript or a call (`app.config['SECRET_KEY'] = …`, `define('DB_PASSWORD', …)`); an `.npmrc` line; and a YAML block, tags and comments included (`db_password: !vault |`);
  - the value of a name/value pair whose name is a secret's, however it's written (a Kubernetes `env` list, an ECS task definition, CloudFormation parameters, `<add key=… value=…/>`);
  - a Kubernetes Secret's `data`, in YAML or JSON, wherever `kind: Secret` comes;
  - a password inside an address (`postgres://app:[hidden]@db`);
  - private keys;
  - tokens of a known shape (AWS access keys, GitHub, Slack, Bitbucket, JWTs and the like).

  JSON inside an answer is looked through as data, and so is a JSON file (comments allowed): a value its data would hide is hidden where it's written, however the number is written or the key repeated, along with the JSON or lines inside its texts. A hidden value keeps its lines, so line numbers hold. The same goes for error messages. Everything Claude is sent is looked over once more on its way out, in the background so nothing in it can hold up Mewby, and isn't sent at all if that can't be done in time. This is a careful filter, not a guarantee. A secret stored under an ordinary name, in no known shape, still gets through, and no filter can be airtight when a source lets Claude ask questions about values (does any match this exact one, how many are there): a persistent question-asker could learn something it isn't shown. So the real protection is what each source's sign-in can read: a read-only database user and an IAM role or key per source, limited to what Claude needs and kept away from production secrets.
- **What goes to Claude:** what Claude reads from an attached source goes to Anthropic with the chat, under your Claude account, as the page does.
- **What it needs:** `git` for repositories, the AWS CLI (`aws`) for AWS and `mongosh` for MongoDB, in `/opt/homebrew/bin`, `/usr/local/bin` or `/usr/bin`. `MEWBY_GIT_BIN`, `MEWBY_AWS_BIN` and `MEWBY_MONGOSH_BIN` name them outright. A chat with context runs with your Claude Code model and effort setting, and can take up to 8 minutes to answer.
- **Not in this version:** attaching context in the quick note's chat (a chat started in the binder keeps its sources there), other databases, and writing anything.

## Importing documents with Claude

The Mewby plugin for Claude Code (`plugins/mewby`) lets Claude put documents into the binder. Ask "import ~/work/payments/docs into Mewby under Projects/Payments", or "save this Confluence page to my notes", or run `/mewby:import-docs`.

- **What it reads:**
  - On disk: Markdown, Word (`.docx`, and on a Mac `.doc`, `.rtf`, `.odt`), HTML, plain text, and Excalidraw drawings (as canvases).
  - PDFs, web pages, Confluence, Google Docs and Notion: Claude reads them and passes them on as Markdown.
- **What you get:** pages with their headings, lists, tables, task lists, code, links and pictures. Callouts (`> [!NOTE]`, Confluence panels) become coloured panels, and collapsible sections stay collapsible. Pictures are copied into `uploads/`. A directory becomes a folder, and links between its documents point at the new pages.
- **Existing pages:** an import never changes an existing page unless you ask Claude to replace or update it. Then the page keeps its place and links, and the earlier version goes to Trash as "Name (before import)".
- **Install:** in Claude Code, `/plugin marketplace add` this folder, then `/plugin install mewby@mewby-local`, and restart. Mewby has to be running.
- **Privacy:** the plugin talks only to this binder. It goes online for one thing: copying a document's pictures from the web.
- **More:** Claude Desktop setup, file by file details, and how to change it are in `plugins/mewby/README.md`. The source is in `mcp/`, and `npm run mcp:build` rebuilds the plugin's server.

## Your data

On a Mac, the binder lives in `~/Library/Application Support/Mewby/Binder`. The Mac app, `npm start` and `npm run dev` all use the same binder:
- `notes.db`: a SQLite file with all folders, pages, canvases, workbooks and the trash, your reminders, your habits (with what you told the Habits page about your day, what you turned down, and a log of each nudge and tick), your chats with Claude about each page (with the sources each one uses), the earlier versions of your pages (see Page history above), your Context sources, and your settings (the companion you chose). A Context source's key or connection string is kept here too, on this Mac only, in plain text (not in the Keychain, yet), so use read-only credentials.
- `notes-before-canvases.db`: a copy of `notes.db` from just before canvases were added to it (once, the first start with canvases). Delete it once you're happy everything is there.
- `notes-before-workbooks.db`: the same kind of copy, from just before workbooks were added (once, the first start with workbooks).
- `uploads/`: pasted and dropped images.
- `context/repos/`: the repositories Mewby cloned for Context. Removing a source deletes its copy.

Mewby used to be called Tabs. The first time Mewby starts, it moves `~/Library/Application Support/Tabs` to `~/Library/Application Support/Mewby` in one piece, so your notes, the quick note's tabs and the dictation models all come along. `npm run app:install` also moves the old Tabs app to the Trash.

Dictation's models live beside it in `~/Library/Application Support/Mewby/Whisper`. They're downloads, not data: delete the folder to reclaim the space, and `npm run speech:setup` fetches them again.

To back up, copy that folder.

To start over, quit Mewby, stop the server and delete the `Binder` folder. The next start creates an empty binder with the four default folders (Getting started, Projects, Journal, Ideas). Set `NOTES_DATA_DIR` to keep the data somewhere else. On other systems the default is `./data`.

Earlier versions kept the binder in `./data` inside the project. The first start after the move copied it to the new place and left `./data` untouched, so you can delete `./data` once you've checked your notes.

## Editor

| Do this | How |
|---|---|
| Insert any block | Type `/` (headings, lists, tasks, task table, tables, panels, expand, code, quote, divider, status, date, reminder, secret, image, link to page, emoji) |
| Reminder on a line | Type `/remind`, then a time such as "fri 5pm". See Reminders above |
| Link to another page | Type `@` |
| Bold / italic / underline | ⌘B / ⌘I / ⌘U |
| Headings | ⌘⌥1 to ⌘⌥6, or `#`, `##`, … at the start of a line |
| Link | Select text, then ⌘K |
| Link to a heading | Point at the heading and click the link button at its end. The link opens the page scrolled to that heading, from anywhere on this Mac; paste it into another page, a chat or a doc |
| Jump to a heading on the same page | Select the words (a task, say), press ⌘K, and pick the heading from the list, or type part of it and press Enter. With nothing selected, `/link` does the same and puts in the heading's words. Clicking the words scrolls to the heading. Option-click puts the cursor in them instead, to edit |
| Search pages | ⌘K (with nothing selected) or ⌘P |
| Show or hide the sidebar | ⌘\ |
| Rename in the tree | Double-click the item, or press F2 |
| Move pages and folders | Drag them in the sidebar |
| New canvas (whiteboard) | **New canvas** in the sidebar; see Canvases above |
| New workbook (spreadsheet) | **New workbook** in the sidebar; see Workbooks above |
| Images | Paste or drop them into a page; drag a corner to resize |
| Dictate (any language, written in English) | Click the mic in the toolbar, or type `/dictate`. Click it again to finish; Esc throws the recording away. See Dictation below |
| Ask Claude | Type `/ask` or press ⌘J. With text selected, ⌘J offers writing help. `/summarize`, `/action items` and `/diagram` work on the whole note. See Ask Claude below |
| Chat with Claude about the page | The speech-bubble button at the top right (in the quick note, in the note's header), or type `/chat` |
| See or restore an earlier version of a page | The page's ⋯ menu, then **Page history**. See Page history above |

Text pasted from another app (a dark-themed editor, a web page) comes in the page's own black, without its text or background colours; bold, links and lists stay. Give it a colour afterwards like any other text. Text copied from a Mewby page keeps its colours.

Code blocks can be formatted too. Select words in the code and use the toolbar or the usual keys: **bold** (⌘B), *italic* (⌘I), underline (⌘U), strikethrough, and **Text colour** (the T with a colour bar under it) for a colour or a highlight. A colour you give shows over the code's own syntax colours. To colour the whole block, click the paint bucket in its bar, beside **Copy**, and pick a tint (the same soft tints as table cells), or **No colour** to go back to plain. **Copy** still copies just the code, and links and inline code stay out of code blocks.

**Format:** click **Format** in a code block's bar, or press ⇧⌥F with the cursor in the code, and the code is tidied: indents, line breaks and spacing, the way that language is usually written. It works for JSON, JavaScript, TypeScript, CSS, SCSS, HTML and XML, GraphQL, Markdown, YAML, PHP, SQL, Python, Go, Bash, C, C++, C#, Java and Kotlin, all on this Mac with no internet needed. Choose the block's language first; a plain-text block that holds JSON is spotted, formatted and made a JSON block. Colours, highlights and comments stay on their words, and ⌘Z takes the whole tidy back. If the code has a mistake in it, the bar says what and where (say, "line 2, column 7") and leaves the code as it was. Ruby, Rust, Swift and diffs can't be formatted yet.

**Comments:** select some words and click **Comment** in the bubble over them (beside ✦ Claude), or press ⌘⌥M. Type what you want to say and press Enter (Shift+Enter for a new line). The words get a soft marigold wash and underline. Click them to open the comment, where you can reply, edit or delete what's been said (point at an entry for its pencil and bin), or click the ✓ in its corner to resolve it once it's dealt with, which takes it away. Comments can overlap, and work in code blocks and on inline code too. They're kept in the page itself, so they save with it and show in the quick note as in the binder, and ⌘Z takes back adding, changing or resolving one. Copy commented words somewhere else and the comment comes along as a comment of its own. **Clear formatting** leaves comments alone. Claude doesn't see comments, and words that Claude rewrites lose theirs.

**Tabs:** type `/tabs` for a tab bar in the page, say **Activities**, **Tasks** and **Notes**, with each tab holding its own content and one showing at a time. It starts with two; type the first one's name and press Enter. Click a tab to show it, and **+** at the end of the bar to add one. Double-click a tab to rename it. Click the tab that's showing (or right-click any tab) for **Rename**, **Move left**, **Move right**, **Delete tab** and **Delete all tabs**. Anything can go in a tab: lists, tables, code, even more tabs. The page always opens on the first tab, and going to words in a hidden tab (with ⌘Z, say) shows that tab. Search finds words in every tab, and Claude reads them all.

Lists that touch are one list. Add to a numbered list however you like (type `1. ` on the line under it, paste items there, or use the toolbar) and the numbers carry on; bullet and checkbox lists join up the same way. To start a new list at 1, put a line of text between the two.

A heading's link keeps working when you rename the heading or move it within the page, because it uses a short id saved with the heading the first time it's linked, not its words. If the heading is deleted, the link opens the page at the top and says so. A link to a heading on the same page keeps working in a copy of the page, and in a quick note after it's filed. If that heading is deleted, clicking the link just puts the cursor there, and its toolbar says the heading has gone.

Tables have a floating toolbar for rows, columns, header rows, merging and cell colour. Panels come in info, note, success, warning and error. Status labels and dates are clickable to edit.

Pages save automatically. The indicator next to the star shows "Saving…", "Saved", or a retry if the server can't be reached. Deleted items go to Trash, where you can restore them.

## Layout

- `server/`: Express API and SQLite storage (`db.ts`), plus the default folders (`seed.ts`)
- `src/editor/`: TipTap setup, toolbar, floating menus, and custom blocks (panels, tabs, status, date, page mentions, slash menu)
- `src/components/`: sidebar tree, page view, canvas view (`CanvasView.tsx`, loaded only when a canvas opens, with its starter diagrams in `canvasTemplates.ts`), home/folder/trash views, search palette
- `src/canvas/`: the drawing itself and its saving (`CanvasBoard.tsx`), shared by the binder's canvas view and the quick note's canvas tab (`floating/CanvasPane.tsx`)
- `server/canvas.ts`: canvas text for search, and the one-time change that lets an older binder hold canvases and workbooks
- Workbooks: `src/components/WorkbookView.tsx` (loaded only when a workbook opens), `src/workbook/` (`WorkbookBoard.tsx`: the toolbar, keys, clipboard and saving; `Grid.tsx`: the grid; `formula.ts`: reading and working out formulas; `ops.ts`: inserting, sorting, filling and pasting), `src/lib/workbook.ts` (the saved shape, addresses, reading typed values, CSV, merging two tabs' changes) and `server/workbook.ts` (workbook text for search)
- Page history: `server/history.ts` (the table, when a version is kept and which are let go), `src/components/PageHistory.tsx` (the list and the version shown in the page's place), `src/lib/history.ts` (the days and the wording) and `src/styles/history.css`. A version is kept as a page is saved, in `PATCH /api/nodes/:id` (`server/index.ts`); the binder's side of saving and restoring is in `src/components/PageView.tsx`
- Reminders: `server/reminders.ts` (the table, reading chips from saved pages and quick notes, what is due), `src/editor/extensions/Reminder.tsx` (the chip), `src/components/RemindersView.tsx` (the page and the rows), `RemindersPanel.tsx`, `ReminderDesk.tsx` (the companion and the box for a new one), `MiniCalendar.tsx` and `WhenPicker.tsx`, and in `src/lib/`: `repeat.ts` and `reminderDoc.ts` (shared with the server), `when.ts` (reading typed times, with [chrono](https://github.com/wanasit/chrono), MIT) and `reminders.ts` (the list each window keeps). The Mac app asks for what is due every 3 seconds and shows the notifications (`desktop/main.mjs`)
- Habits: `server/habits.ts` (the tables, what is due, and the prompt for suggestions), `src/lib/habits.ts` (the schedules, their wording, and Mewby's own picks; shared with the server), `src/components/HabitsView.tsx` (the page), `HabitArt.tsx` (the drawings, animated by `src/styles/habit-art.css`) and `src/styles/habits.css`. The Mac app tells the server how long the Mac has been in use and nudges, and says when a nudge has waited long enough to make the companion cross (`desktop/main.mjs`); the bubble's nudge is in `floating/App.tsx`
- `src/styles/`: `tokens.css` (design tokens), `app.css`, `editor.css`, `canvas.css`, `workbook.css`
- `floating/`: the floating note window (React), and the companions shared with the binder's sidebar (`avatars.tsx`, animated by `src/styles/avatars.css`); `desktop/`: the Electron app that floats it over every app and, as Mewby.app, runs the binder's server (`desktop/server`, bundled by `vite.server.config.ts`)
- `build/`: the app icon sources and generator (`make-icons.mjs`), the packaging script (`package-app.mjs`), and `excalidrawFonts.ts`, which builds the canvas fonts into the binder and the quick note
- `DESIGN.md`: the visual system; read it before changing the look
