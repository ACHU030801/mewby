# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React + Vite + TipTap (ProseMirror) on the front end, with a small local Node backend that stores notes in SQLite on disk. The user chose this stack.

The Mac app, Mewby.app, is built with Electron. It runs the binder's server itself, and the binder is still used as a website in the browser. Its floating quick-note window renders the same web design language (same tokens, fonts and editor content format) in a transparent, always-on-top window, so the platform stays `web`. On a Mac, the notes live in ~/Library/Application Support/Mewby/Binder, shared by the app and the project's own server.

## Users

One person keeping their own knowledge base (meeting notes, ideas, working docs, reference pages). They use it on their own machine, many times a day, often for long writing sessions.

## Product Purpose

A personal assistant for one person, starting with notes; the user plans to add more features beyond notes later. The notes part writes like Confluence. A sidebar holds a folder and page tree, and the right side is a full rich-text page editor. Success means writing and organising feels as capable as Confluence's editor, without Confluence's weight, and nothing is ever lost.

## Positioning

Confluence-grade editing (slash commands, panels, tables, task lists, status lozenges, expands, code blocks, floating format toolbar) for one person's private notes, stored locally on disk instead of in a team wiki.

## Operating Context

- Desktop browser, long sessions, keyboard-heavy (slash menu, markdown shortcuts, Cmd+K style search).
- Notes are organised in nested folders and pages: a page tree.
- Data lives in a local SQLite file served by a small Node process. There are no accounts and no multi-user features.
- Quick capture from any app: a floating bubble sits over everything on the Mac (Control-Option-N or a click). Each note is filed into a folder chosen per note. When the binder's server is not running, notes wait on the Mac and file themselves once it is back. The user opens the Mewby app themselves; it runs the binder and the bubble together, lives in the menu bar (no Dock icon), and nothing launches at login.

## Capabilities and Constraints

- Brief-pinned: "exact Confluence-type editor". The editing model, block vocabulary and interactions follow Confluence's editor.
- Brief-pinned: "folder menu like sidebar" on the left, with notes on the right.
- Single user. No auth, sharing, comments or real-time collaboration (undecided for later; not built now).
- Brief-pinned: the quick-note mode floats "over everything on my laptop" like "a floating chat box", and the destination is chosen "each time". It is a desktop window, not a browser extension.
- Must not use Atlassian's or Confluence's name, logo or branding. The app has its own identity.

## Brand Commitments

The user asked for "visually beautiful and elegant". The product is called Mewby (said MEW-bee), after its cat. The user chose it in December 2026, replacing the working name Tabs, because they wanted something cute and cat-like rather than a plain notes name.

The binder (the web app) follows a standard, Confluence-like workspace look at the user's request ("more beautiful and standard", with a white sidebar): a white sidebar and full-width white pages, one blue for selection and primary actions. Folders keep their colours as a section marker. Mewby, the floating window's cat, is the app's logo. Treat this as the standing direction for the binder: refine it, don't trade it for a distinctive costume.

## Evidence on Hand

None. A fresh install seeds four empty folders (Getting started, Projects, Journal, Ideas) and no pages; the app ships no sample or welcome content.

## Product Principles

1. Writing comes first: the editor is the product, and chrome stays out of the way of the page.
2. Never lose a keystroke: autosave continuously and show save state honestly.
3. Structure without friction: creating, nesting, moving and finding pages takes one action.
4. Keyboard-complete: every block and every navigation step is reachable without the mouse.
