# StudyFlow

A desktop study planner: classes on a repeating weekly timetable, unlimited assignments,
exams, a priority to-do list, and a focus timer that tracks how long you study each subject.

Everything runs offline from this folder and saves to your own computer. No account, no install,
no internet needed.

## Open it

Double-click **`Open StudyFlow.bat`** — it starts a tiny local server (so browsers allow real
notifications) and opens the app in its own small window (Edge or Chrome, whichever you have;
otherwise your default browser).

Want it on your desktop or taskbar? Right-click `Open StudyFlow.bat` → *Show more options* →
*Send to* → *Desktop (create shortcut)*. Then you have one click to open, and closing that window
is one click to close. Bookmark the page (Ctrl+D) if you prefer keeping it in a browser tab.

**If an update ever seems to have no effect**, the browser is showing you a cached copy of the
page. Close the StudyFlow window completely and open it again, or press `Ctrl`+`F5`. Every script
and style is loaded with a `?v=` stamp (see the bottom of `index.html`) precisely so a stale copy
is easy to spot and bust.

## First five minutes

1. **Settings → Terms & semesters → Add term** (e.g. "Fall Term", with its start and end dates).
   Pick the term in the top-right of the window.
2. **Classes → Add class.** Give it a name, colour, teacher and room, then turn on the days it
   repeats (Mon/Wed/Fri…), its times, and how long it repeats. It now appears on the Timetable
   every week for exactly that range.
3. **Activities → Add activity.** Clubs, sport, music lessons, tutoring, a part-time job,
   volunteering — academic or non-academic. Most are **just once, on one date** (a single club
   meeting, an appointment, a concert); switch the repeat option if it happens every week. They sit
   on the same timetable as your classes, in a dashed style so you can tell them apart at a glance.
4. **Work → New** (or press `N`). Assignments, homework, projects and revision all live here,
   colour-coded by class. Filters, search and grouping are along the top.
5. **To-dos** — a short action list, not a second homework tracker. Every item carries a priority
   P1 (urgent) → P4 (someday); click the badge to change it, or drag items between the priority
   groups. The chips across the top scope the list to **Today / This week / This month / Later /
   No date / All**, and hovering a row gives you *Today · +1d · +1w · ✕* to reschedule in one click.
6. **Focus timer** — pick the subject you are studying, press Start. Stopping saves the minutes,
   and the Today/This week totals and per-subject charts update.

Press **N** anywhere to add something. That's the fastest way in.

## What's inside

| Screen | What it does |
| --- | --- |
| **Today** | Your day at a glance: classes *and* activities, what is due, top priorities, study totals, exam countdown |
| **Calendar** | A month of everything — classes, activities, homework, exams, to-dos — with filter chips to show or hide each kind |
| **Work** | Unlimited assignments / homework / study items with due dates, progress and checklists |
| **Activities** | Academic and non-academic commitments: clubs, sport, music, tutoring, work — **one-off or repeating**. Filter chips for the two categories |
| **Exams** | Quizzes, tests, midterms and finals with countdowns and revision checklists |
| **To-dos** | What you need to *do next*: single actions with priorities, Today/This week/This month horizons, one-click rescheduling, drag to reorder |
| **Focus timer** | Pomodoro-style timer, study time by subject, 7-day chart, manual time logging |
| **Timetable** | The weekly grid of classes and activities; click empty space to add something at that time |
| **Classes** | Class details, the days/times they repeat, and their date range |
| **Settings** | Colours, dark themes, goals, terms, backup and restore |

Press `1`…`9` or `0` to jump straight to a screen in that order.

## How long a class repeats

Repeats are always bounded by dates — nothing runs forever by accident.

- **Terms** (Settings → Terms) carry a start and end date, e.g. *2026 Autumn Term · 1 Sep – 30 Nov*.
  Pick the term in the top-right of the window and only that term's classes and work are shown.
- **Every class time** then has a repeat range of its own:
  - *Repeats for the whole term* — follows the term's dates (the default)
  - *Repeats only between dates* — your own from/to dates, for classes that start late, finish early,
    run for a few weeks, or only happen in one half of the term

Set this in **Classes → the class → Add another day/time**, or on the Timetable via
**+ Class time**. Each class card shows its range, and once a range has passed the class is marked
*ended* and drops off the Timetable. If classes are being hidden by their dates, the Timetable says
so at the top with a link straight to Classes.

If a term has no end date, the class editor warns you, because that class would repeat indefinitely.

**Activities** get the same choice plus a third one: *Just once, on one date* — the default, since
most one-off things (a single club meeting, an appointment, a concert) happen once. A one-off shows
on the timetable, in the calendar and on the Today screen only on that date, is labelled
*one-time*, and if you later switch it to repeat, the weekday is already filled in from its date.

## Closing it, and what it costs

StudyFlow is a page in your browser — there is no background service, no tray icon, nothing added
to startup, and no internet access.

- **Close it** with the *Close StudyFlow* button (bottom of the menu), `Ctrl+W`, or by closing the
  window the launcher opened. The app stops; the small local server stays in the background (one
  idle process) so the next open is instant. Run `Stop StudyFlow server.bat` if you want that
  process gone too — the next launch restarts it automatically.
- **It goes quiet while it is open but unused.** With no focus timer running there is no clock
  ticking and no network traffic; with reminders on, it does one light check every five minutes.
  While a timer runs in a hidden or minimised window it only wakes a few times a minute to keep the
  count accurate. Your data is saved the moment you change something, so closing is always safe.

## Open automatically when you sign in to Windows

Windows starts apps from its Startup folder, which a web page can't change itself, so the folder
has two small scripts:

- **Enable start with Windows.vbs** — double-click once. StudyFlow is added to your Startup folder
  and opens in its own window each time you sign in.
- **Disable start with Windows.vbs** — double-click to remove it. Your data and the app are
  untouched.

The startup shortcut runs **StudyFlow Startup.vbs**, which starts the launcher silently (no console
window flash).

## Deadline reminders

Settings → **Deadline reminders** watches assignments, exams and to-dos with a deadline and warns
you **48 hours ahead** by default — change it to anything from 1 hour to 30 days.

1. Turn reminders on (they are on by default).
2. Click **Enable notifications** once and allow them in the browser. The settings row shows the
   browser's real state (`granted`, `default` or `denied`) — it only says "enabled" when the
   browser actually holds the permission.
3. Click **Send test** to see how it looks. If the browser won't grant system notifications (common
   for pages opened from a local file), the test shows the in-app pop-up instead, and **later
   reminders use that pop-up automatically** — a window listing the deadlines, plus a `⏰ N` badge in
   the title bar. No dead ends either way.

When something crosses the window you get one notification listing the items and how long is left,
for example *"3 deadlines in the next 48 hours — Lab report, due tomorrow 11:59 PM · Calculus
midterm, due in 2 days…"*. It is sent once per item, and forgotten when the due date changes.
Exams that have already taken place are never counted; overdue homework and to-dos still are,
because they are still work you owe.

Notifications appear while StudyFlow is open — combine this with the Startup option so it is
running during the day. Whenever you open the app, the same list also appears as an alert strip at
the top of **Today**, so nothing is missed even if the browser blocks notifications on a local file.

### Why notifications now work (and the one-time move)

Browsers only allow system notifications for **http(s) pages**, not for ones opened from a local
file. So `Open StudyFlow.bat` now starts a tiny server on your own computer
(`http://127.0.0.1:47873`) and opens the app from there — it binds to loopback only, serves just
this folder, and needs nothing installed. From the browser's point of view it's a normal site, so
**Enable notifications** gives you real Windows notifications in the bottom-right corner.

That address has its own browser storage, so the first time you use it you need to move your data
across once (the app shows this on screen too):

1. Open **`Open StudyFlow (local file).bat`** — the old version, which still has your data.
2. Settings → Your data → **Export backup**.
3. Open **`Open StudyFlow.bat`** (the new, notification-ready one).
4. Press **Import backup** on the Today screen (or Settings → Import backup) and pick that file.
5. In Settings → Deadline reminders, press **Enable notifications** once.

From then on use `Open StudyFlow.bat`; the Windows startup shortcut already points at it. If you
keep your data in a JSON file, use **Open an existing one…** in Settings → Your data instead of
export/import — it loads the file and keeps saving to it.

Other launchers:

- **`Stop StudyFlow server.bat`** — stops the background server (the app page keeps working until
  reloaded).

## Your data

Nothing is uploaded anywhere — everything stays on this computer. By default it lives in your
browser's storage for this page, which survives closing the window but **is lost if you clear
browsing data, use a different browser, or a new browser profile**. Three layers protect you:

1. **Keep my data in a file** (Settings → Your data → *Keep my data in a file…*) — pick a
   `studyflow-data.json` once and StudyFlow writes to it automatically after every change, and
   reads it back next time you open the app. This is the durable option and the one to use.
   Requires Edge, Chrome or another Chromium browser.
2. **Automatic snapshots** — a copy of your data is kept every 30 seconds (the last 5), plus one
   before anything destructive (loading the sample term, importing, erasing). If the app ever
   starts with no data you get a one-click **Restore** offer, and you can pick any snapshot from
   Settings → Your data → *Restore a snapshot…*.
3. **Export backup (.json)** (or `Ctrl+S`) — a file you keep wherever you like; **Import backup**
   restores it, even on another computer.

Settings → Your data shows where the data is kept, when it was last saved, how many snapshots
exist, and whether the data file is connected.

## What to do next — and asking an AI for a plan

**Do this first** sits at the top of the Today screen. It ranks every unfinished assignment, exam
and to-do from data you already have — deadline pressure, P1–P4 priority, how much work is left
against the free time you actually have today, plus a nudge for work that has been sitting
untouched — and shows the top three with the reason for each ("1 day overdue · P1 urgent · 60% done
· about 16m left"). It also tells you how much free time is left today after your classes and
activities. Hover the rank number to see the score. All of this is plain arithmetic on your own
data: no AI, no internet, and the same answer every time you look.

**Copy my week for an AI** (button beside it, and in Settings → Your data) copies a short brief you
can paste into any AI chat — or hand to a tutor — and ask for a plan. The brief contains:

- today's date, your term and its dates, your study goals, the free time left today, and your totals
- the week's fixed commitments: classes and activities day by day, with times
- unfinished work in buckets — overdue, due today, next 7 days, next 31 days, no deadline — each
  with class, type, exact deadline plus "in N days", progress, estimate, time logged, steps left and notes
- exams with days remaining, revision %, and the topics still unticked
- to-dos by horizon and priority, and a list of anything going stale
- study time this week by subject, and a short request telling the AI exactly what to do with it

There is a box for extra context ("I have a match Thursday evening") which is added to the brief.
This is the only feature in the app that shares your data, and only when you paste it somewhere —
everything else stays on this computer.

## Comfort and colours

Settings → Appearance has seven low-glare palettes (warm sand, soft sage, morning mist, dusk
lavender, dusty rose) plus two dark modes, a compact layout, three text sizes, and an
animations-off switch.

## Keyboard

| Key | Action |
| --- | --- |
| `N` | Add an assignment, to-do, exam, class or study time |
| `Ctrl+B` | Hide / show the menu (focus mode) |
| `1` … `9` | Jump between screens |
| `Esc` | Close the open window |
| `Ctrl+S` | Export a backup |

## Files

```
index.html            the app (open this)
Open StudyFlow.bat    one-click launcher
css/styles.css        themes and layout
js/                   application code
  util.js store.js ui.js charts.js app.js
  views/  dashboard, schedule, assignments, exams, tasks, timer, calendar, classes, settings
```

It is plain HTML, CSS and JavaScript with no build step, so it keeps working years from now.
The mobile layout is intentionally not finished yet — open an issue with your phone size when
you want it, and the breakpoints in `css/styles.css` are the place to start.
