# Classwick

Classwick is a free study app that runs in your browser. It has courses built in, lets you add your own
classes, and can hook up an AI tutor if you want one. You don't need an account, there's no server
behind it, and your work never leaves your computer unless you send it somewhere yourself.

**Use it here:** _(link goes here once GitHub Pages is on)_

The first time you open it, a start page explains how it works and lets you pick a subject. Type your first name if you like, and it greets you when you come back. That's all saved in your browser too.

![The start page](docs/images/start.png)

![The main screen](docs/images/home.png)

## What you can do with it

- **Take a course.** Math from the basics up to Calculus 1, Python, algorithms, machine learning and SQL.
  Each course is split into short lessons with worked examples.
- **Practice.** Every lesson has practice questions. Anything you get wrong goes into a review pile
  that comes back on a schedule (spaced repetition), so the hard stuff keeps showing up until it sticks.
- **Write and run real code.** Python and SQL exercises run right in the page, with an editor,
  tests and hints.
- **Take a practice exam.** Pick how many questions and how long. When you finish, you get a score
  and a list of the topics you should go back to.
- **Plan your studying.** Put in your test date and how much time you have, and it lays out a day-by-day plan.
- **Play with graphs.** Type a function, drag a point along it, and watch the slope and the tangent line change.
- **Print a cheat sheet** for any class, with your own weak spots at the top.
- **Add any class.** Upload your notes or slides (PDF, photos, text) and build lessons from them.

![A lesson on the chalkboard, with practice and the tutor underneath](docs/images/lesson.png)

![The Code lab running real Python](docs/images/codelab.png)

![The graph tool: drag the dot to see the slope and tangent line](docs/images/graph.png)

![A cheat sheet](docs/images/cheatsheet.png)

## The tutor (optional)

Everything above works without AI. If you want a tutor to answer questions, make lessons out of your
notes, or check your homework step by step, you pick where it comes from:

| Option | Cost | Where your questions go |
|---|---|---|
| **Free tutor on your computer** | Free | Nowhere. The AI model downloads once (about 1 GB) and runs on your own graphics chip. |
| **Your own Claude key** (Anthropic, 18+) | You pay Anthropic for what you use | Straight from your browser to Anthropic |
| **Your own OpenAI key** (18+, or with a parent's permission) | You pay OpenAI for what you use | Straight from your browser to OpenAI |

The tutor is an AI, not a person, and it gets things wrong sometimes. Check its answers, and follow your
school's rules about AI.

![Tutor settings](docs/images/tutor-settings.png)

## How it fits together

There's no backend. GitHub Pages hands your browser a set of plain files, and from then on everything
happens on your machine. The only time anything goes out is when you ask the tutor something (and only if
you connected a cloud AI), when you run Python (the Python engine is fetched from jsDelivr), or when the
free tutor downloads its model the first time.

```mermaid
flowchart LR
    subgraph You["Your browser"]
        UI["index.html + app.js<br/>(the app)"]
        T["tutor.js<br/>(tutor connector)"]
        LS[("localStorage<br/>your classes, progress,<br/>notes, key")]
        W1["Python worker<br/>(Pyodide)"]
        W2["SQL worker<br/>(sql.js)"]
        LLM["Free tutor<br/>(WebLLM on your GPU)"]
    end
    GH["GitHub Pages<br/>(serves the files)"] -->|page loads| UI
    UI <--> LS
    UI -->|ask the tutor| T
    T -->|your own key| A["Anthropic API"]
    T -->|your own key| O["OpenAI API"]
    T -->|no key| LLM
    HF["Hugging Face"] -.->|model download, once| LLM
    UI -->|run Python| W1
    JD["jsDelivr"] -.->|Python engine, once| W1
    UI -->|run SQL| W2
    UI -->|Download backup| F["a .json file<br/>on your computer"]
```

## How the code works

The whole app is a handful of files. No build step, no framework, no npm install.

| File | What it does |
|---|---|
| `index.html` | The page layout, all the styles, and the built-in content: lessons, slides, practice questions and cheat sheets live in `<template>` tags at the bottom. |
| `app.js` | The app itself: navigation, lessons, practice, the review pile, exams, the study plan, the graph tool, the code runner and saving. |
| `welcome.js` | The start page, plus the on-device "sign-in": your first name is kept in your browser, and **Sign out** erases everything Classwick saved on that device (handy on shared computers). |
| `tutor.js` | The tutor connector. It gives `app.js` one small interface (`sample()` to ask a question, `sample.json()` to get structured answers back) and sends the request to whichever AI you picked. |
| `public.css` | A few extra styles for the tutor button and dialogs. |
| `vendor/` | Libraries, copied in so the site doesn't depend on other servers: KaTeX (math), CodeMirror (code editor), sql.js (SQL), PDF.js (reading PDFs), the Anthropic SDK, WebLLM, and the fonts. |

A few things worth knowing if you read through `app.js`:

- **State.** Everything you do lives in one object, `S`. It's saved to `localStorage` after each change.
  When it loads, every part of it goes through a "clean" function that checks types and lengths and
  throws out anything that doesn't fit. A broken or tampered save can't crash the app or inject anything.
- **Backups.** "Download backup" writes `S` to a JSON file. Loading a backup merges it in through the same
  clean functions, and it only fills gaps, so an old file can't overwrite newer work.
- **Rendering.** Built-in lessons are trusted HTML from the templates. Anything that came from an AI or a
  file gets put on the page as plain text, and only the math in it is rendered, through KaTeX with
  `trust: false`. AI output can never add HTML or scripts to the page.
- **Review pile.** It's a simple Leitner box system. A missed question comes back tomorrow. Each time you
  get it right, it moves up a box and the wait before it comes back gets longer (the `GAPS` list). Get it
  right in the last box and it's mastered and leaves the pile. Miss it at any point and it drops back
  to the start.
- **Code runner.** Python runs in a Web Worker using Pyodide, and SQL runs in a Web Worker using sql.js.
  Workers keep your code away from the page, and if you write an endless loop, the worker just gets
  stopped and a fresh one is started.
- **Graph tool.** The function you type goes through a small parser written for this app. It never
  uses `eval`. It takes derivatives symbolically (product, quotient and chain rules) and checks them
  against a numeric slope.
- **The tutor.** `tutor.js` sets up `window.claude.use('sample')`, which returns a function that talks to
  the AI you chose. For Claude it uses the official Anthropic SDK. For OpenAI it's a plain `fetch` to the
  chat API with streaming. For the free tutor it runs WebLLM on your GPU. Each one gets the same short
  instructions: keep it school-appropriate, say so when unsure, and teach instead of doing someone's
  homework for them.

![Practice exam results](docs/images/exam.png)

## Privacy and safety

- No server, no accounts, no analytics, no cookies, no ads. The people who run this site can't see
  anything you do in it.
- Your API key is kept in your browser only, and is never put in a backup file. If you untick
  "Remember my key", it's gone when you close the browser.
- A strict Content Security Policy only lets the page talk to the AI companies, jsDelivr (Python),
  Hugging Face (the free model) and GitHub. Nothing else can load or send data.

Full details: [PRIVACY.md](PRIVACY.md). By using Classwick you accept the [terms of use](TERMS.md):
it's provided as is, and you use it at your own risk.

## Run it yourself

It's just static files. Serve the folder with any static web server, or fork this repository and turn on
GitHub Pages. Opening `index.html` straight from disk won't work, because browsers block some
features on `file://` pages.

## Reporting a security problem

Please open a private security advisory on this repository (Security tab → "Report a vulnerability")
instead of a public issue.

## License

Classwick's own code is under the MIT license ([LICENSE](LICENSE)). The libraries, fonts and AI models it
uses keep their own licenses: see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and the `licenses/` folder.

Not affiliated with or endorsed by Anthropic, OpenAI, Google, Microsoft, Alibaba, GitHub, Hugging Face or any school.
