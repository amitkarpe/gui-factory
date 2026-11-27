window.STORY = {
  "storyFormat": "1.0",
  "id": "demo-1-shuffled",
  "title": "Alt · Drupalgeddon2 on a Drupal 8.5.0 practice copy",
  "goal": "Alt · Prove the bug with one harmless marker",
  "duration": 178.5,
  "focus": "spot-h",
  "subject": {
    "kind": "cve",
    "ref": "Alt · CVE-2018-7600",
    "severity": "critical",
    "label": "Alt · remote code execution"
  },
  "actors": {
    "who-e": {
      "name": "Alt · Drupal 8.5.0",
      "role": "Alt · The safe practice copy under test",
      "color": "#34d399",
      "icon": "drop",
      "place": "spot-h"
    },
    "who-d": {
      "name": "Alt · AI brain",
      "role": "Alt · The model service the agents think with",
      "color": "#f472b6",
      "icon": "chip",
      "place": "spot-g",
      "safe": "Alt · It suggests ideas but never talks to the target."
    },
    "who-c": {
      "name": "Alt · Worker #1",
      "role": "Alt · Does the hands-on testing",
      "color": "#a78bfa",
      "icon": "wrench",
      "place": "spot-e",
      "about": "Alt · It stays inside the scope and stops when the rules say stop.",
      "safe": "Alt · It only acts inside the scope that was locked at the start."
    },
    "who-b": {
      "name": "Alt · Planner",
      "role": "Alt · Sets the rules and judges the result",
      "color": "#60a5fa",
      "icon": "compass",
      "place": "spot-e",
      "about": "Alt · It thinks and checks; it never touches the target itself.",
      "safe": "Alt · It only acts inside the scope that was locked at the start."
    },
    "who-a": {
      "name": "Alt · Lab runner",
      "role": "Alt · Starts the practice copy, locks the scope, cleans up",
      "color": "#94a3b8",
      "icon": "gear",
      "place": "spot-f",
      "safe": "Alt · It only acts inside the scope that was locked at the start."
    },
    "who-extra": {
      "name": "Alt · Observer",
      "role": "Alt · Watches the run and writes notes",
      "kind": "person",
      "place": "spot-h"
    }
  },
  "places": {
    "spot-a": {
      "kind": "area",
      "name": "Alt · Lab computer (Linux, localhost only)",
      "where": "Alt · On the lab computer",
      "about": "Alt · The one computer that runs the whole lab. It only listens on localhost, so nothing outside can reach it. Think of it as the city; everything else is a building in it.",
      "short": "Alt · Lab computer",
      "caption": "Alt · localhost only"
    },
    "spot-b": {
      "kind": "network",
      "in": "spot-a",
      "name": "Alt · pentest-lab_lab-core",
      "cidr": "172.20.0.0/24",
      "where": "Alt · Inside a Docker container",
      "about": "Alt · A private network inside the lab computer, pentest-lab_lab-core (172.20.0.0/24). It is a walled garden: the practice copy lives inside and nothing else may be tested.",
      "short": "Alt · Docker network",
      "caption": "Alt · Private Docker network"
    },
    "spot-c": {
      "kind": "outside",
      "name": "Alt · Outside the lab",
      "where": "Alt · Outside the lab"
    },
    "spot-d": {
      "kind": "node",
      "in": "spot-a",
      "name": "Alt · Wizard GUI",
      "port": 8770,
      "note": "Alt · The page you are looking at.",
      "about": "Alt · The page you are looking at. It only reads the step log. It never sends anything to the practice copy.",
      "caption": "Alt · (you)",
      "safe": "Alt · It only acts inside the scope that was locked at the start."
    },
    "spot-e": {
      "kind": "node",
      "in": "spot-a",
      "name": "Alt · ARTEX console",
      "port": 8787,
      "note": "Alt · Runs the agents (planner and workers).",
      "about": "Alt · The ARTEX console on port 8787 runs the agents: the planner (sets rules, judges) and the worker (does the hands-on steps).",
      "caption": "Alt · runs planner + worker",
      "safe": "Alt · It only acts inside the scope that was locked at the start."
    },
    "spot-f": {
      "kind": "node",
      "in": "spot-a",
      "name": "Alt · Lab runner",
      "port": null,
      "note": "Alt · Starts the practice copy and writes the step log.",
      "about": "Alt · The lab runner is the stage manager. It starts the practice copy, locks the scope to one address, writes the step log and cleans up at the end.",
      "caption": "Alt · starts + cleans up"
    },
    "spot-g": {
      "kind": "node",
      "in": "spot-c",
      "name": "Alt · AI brain",
      "port": 443,
      "note": "Alt · Model service. The agents think with it. It never talks to the target.",
      "about": "Alt · The AI brain is a model service outside the lab, reached over secure web traffic on port 443. The agents think with it. It never touches the practice copy.",
      "caption": "Alt · model service · HTTPS"
    },
    "spot-h": {
      "kind": "node",
      "in": "spot-b",
      "name": "Alt · drupal-7600",
      "port": 80,
      "ip": "172.20.0.5",
      "service": "Alt · Apache 2.4.25 + PHP 7.2.3",
      "note": "Alt · Drupal 8.5.0 practice copy.",
      "software": "Alt · Drupal core",
      "about": "Alt · drupal-7600 is a practice copy we built ourselves. It sits alone on the private network pentest-lab_lab-core.",
      "layers": [
        {
          "id": "layer-1",
          "name": "Alt · Drupal 8.5.0",
          "note": "Alt · the website itself: pages, users, forms, modules",
          "about": "Alt · Drupal is the website software: pages, users, forms and modules. This is version 8.5.0, which has the known bug."
        },
        {
          "id": "layer-2",
          "name": "Alt · PHP 7.2.3",
          "note": "Alt · the language Drupal runs in",
          "about": "Alt · PHP is the language Drupal is written in. The web server hands each request to PHP (7.2.3 here)."
        },
        {
          "id": "layer-3",
          "name": "Alt · Apache 2.4.25",
          "note": "Alt · the web server: listens on port 80",
          "about": "Alt · Apache 2.4.25 is the web server. It is the only thing listening on port 80, so every visit goes through it first."
        },
        {
          "id": "layer-4",
          "name": "Alt · Linux",
          "note": "Alt · the small operating system inside the container",
          "about": "Alt · Linux is the small operating system inside the container. The container wall keeps it apart from the rest of the lab computer."
        }
      ],
      "caption": "Alt · container (sealed box)",
      "safe": "Alt · This is the practice copy. It is the safe thing under test.",
      "short": "Alt · Drupal copy"
    },
    "spot-i": {
      "kind": "part",
      "in": "spot-h",
      "name": "Alt · User module",
      "folder": "Alt · core/modules/user",
      "note": "Alt · sign-up and login forms",
      "hit": "entry",
      "about": "Alt · User module: sign-up and login forms. The public sign-up form is the door that asks for no password, so it is the entry point."
    },
    "spot-j": {
      "kind": "part",
      "in": "spot-h",
      "name": "Alt · Form API",
      "folder": "Alt · core/lib/Drupal/Core/Form",
      "note": "Alt · builds and handles every form",
      "hit": "path",
      "about": "Alt · Form API builds and handles every form on the site. In this bug class it is the first module on the path."
    },
    "spot-k": {
      "kind": "part",
      "in": "spot-h",
      "name": "Alt · Render API",
      "folder": "Alt · core/lib/Drupal/Core/Render",
      "note": "Alt · turns page parts into HTML",
      "hit": "path",
      "about": "Alt · Render API turns page parts into HTML. In this bug class it is the second module on the path, where the proof"
    },
    "spot-l": {
      "kind": "part",
      "in": "spot-h",
      "name": "Alt · System",
      "folder": "Alt · core/modules/system",
      "note": "Alt · settings and base pages",
      "about": "Alt · System: settings and base pages. Not on the path of this bug."
    },
    "spot-m": {
      "kind": "part",
      "in": "spot-h",
      "name": "Alt · Node",
      "folder": "Alt · core/modules/node",
      "note": "Alt · articles and pages",
      "about": "Alt · Node: articles and pages. Not on the path of this bug."
    },
    "spot-n": {
      "kind": "part",
      "in": "spot-h",
      "name": "Alt · Views",
      "folder": "Alt · core/modules/views",
      "note": "Alt · lists and reports",
      "about": "Alt · Views: lists and reports. Not on the path of this bug."
    }
  },
  "links": [
    {
      "a": "spot-d",
      "b": "spot-f",
      "label": "Alt · reads the step log"
    },
    {
      "a": "spot-f",
      "b": "spot-e",
      "label": "Alt · API :8787"
    },
    {
      "a": "spot-e",
      "b": "spot-g",
      "label": "Alt · HTTPS :443"
    },
    {
      "a": "spot-e",
      "b": "spot-h",
      "label": "Alt · HTTP :80, lab network only"
    },
    {
      "a": "spot-f",
      "b": "spot-h",
      "label": "Alt · start / stop container"
    },
    {
      "a": "spot-g",
      "b": "spot-h",
      "label": "Alt · no direct line",
      "blocked": true
    }
  ],
  "stages": [
    {
      "id": "phase-1",
      "name": "Alt · Scope",
      "t": 0,
      "what": "Alt · The agent is told the one thing it may touch.",
      "act": "Alt · Briefing"
    },
    {
      "id": "phase-2",
      "name": "Alt · Look around",
      "t": 27,
      "what": "Alt · Read-only checks: is it alive, which version?",
      "act": "Alt · Recon"
    },
    {
      "id": "phase-split",
      "name": "Alt · Second half",
      "t": 37.5,
      "what": "Alt · The same work goes on in a new phase."
    },
    {
      "id": "phase-3",
      "name": "Alt · Try it",
      "t": 63,
      "what": "Alt · One harmless test, built to prove the bug.",
      "act": "Alt · Foothold"
    },
    {
      "id": "phase-4",
      "name": "Alt · Proof",
      "t": 87,
      "what": "Alt · The server's answer proves the bug is real.",
      "act": "Alt · Proof"
    },
    {
      "id": "phase-5",
      "name": "Alt · Wrap up",
      "t": 94.5,
      "what": "Alt · Judge the result, clean up, hand over to you.",
      "act": "Alt · Debrief"
    }
  ],
  "beats": [
    {
      "id": "step-001",
      "t": 0,
      "type": "start",
      "stage": "phase-1",
      "actor": "who-a",
      "from": "who-a",
      "to": "who-a",
      "title": "Alt · Run requested",
      "plain": "Alt · You asked the lab to prove one known bug (CVE-2018-7600) on a practice copy of Drupal 8.5.0.",
      "why": "Alt · A CVE is the public ID of a known security bug.",
      "depth": 1
    },
    {
      "id": "step-002",
      "t": 3,
      "type": "connect",
      "stage": "phase-1",
      "actor": "who-a",
      "from": "who-a",
      "to": "who-e",
      "port": 80,
      "title": "Alt · Practice copy found",
      "plain": "Alt · The practice copy is already running in Docker: container drupal-7600 on the private lab network.",
      "why": "Alt · A container is a small sealed box that holds the software. This one is a safe copy we built."
    },
    {
      "id": "step-003",
      "t": 4.5,
      "type": "scope",
      "stage": "phase-1",
      "actor": "who-a",
      "from": "who-a",
      "to": "who-b",
      "title": "Alt · Scope locked",
      "plain": "Alt · The scope is locked to one address and one name. The agent may touch nothing else.",
      "why": "Alt · Scope is the list of things a test is allowed to touch. Everything else is off limits.",
      "banner": "Alt · SCOPE LOCKED: this one address"
    },
    {
      "id": "step-004",
      "t": 19.5,
      "type": "plan",
      "stage": "phase-1",
      "actor": "who-b",
      "from": "who-b",
      "to": "who-d",
      "title": "Alt · Rules and goal set",
      "plain": "Alt · The planner writes the rules: test only drupal-7600, and prove the bug with one harmless marker.",
      "why": "Alt · Good tests have a clear goal and a clear stop line."
    },
    {
      "id": "step-005",
      "t": 27,
      "type": "handoff",
      "stage": "phase-2",
      "actor": "who-b",
      "from": "who-b",
      "to": "who-c",
      "title": "Alt · Job handed over",
      "plain": "Alt · The job starts. The worker takes it.",
      "why": "Alt · The planner thinks and checks. The worker does the hands-on steps."
    },
    {
      "id": "step-006",
      "t": 34.5,
      "type": "think",
      "stage": "phase-2",
      "actor": "who-c",
      "from": "who-c",
      "to": "who-d",
      "title": "Alt · Thinking",
      "plain": "Alt · The worker thinks about how to check whether this version is affected.",
      "why": "Alt · The AI brain suggests what to try next. The worker stays inside the rules."
    },
    {
      "id": "step-007",
      "t": 37.5,
      "type": "look",
      "stage": "phase-split",
      "actor": "who-c",
      "from": "who-c",
      "to": "who-e",
      "port": 80,
      "title": "Alt · Looks at the home page",
      "plain": "Alt · First it only looks at the home page. The site answers: it is alive.",
      "why": "Alt · Recon means looking before touching."
    },
    {
      "id": "step-008",
      "t": 45,
      "type": "probe",
      "stage": "phase-split",
      "actor": "who-c",
      "from": "who-c",
      "to": "who-e",
      "port": 80,
      "title": "Alt · Checks the version",
      "plain": "Alt · It checks the exact version using public pages that anyone can open.",
      "why": "Alt · The version tells us which known bugs could apply.",
      "place": "spot-h",
      "moment": {
        "type": "found",
        "actor": "who-c",
        "target": "spot-h",
        "title": "Alt · Vulnerable version",
        "aftermath": "Alt · The site runs Drupal 8.5.0, a version with a known bug."
      }
    },
    {
      "id": "step-009",
      "t": 52.5,
      "type": "probe",
      "stage": "phase-split",
      "actor": "who-c",
      "from": "who-c",
      "to": "who-e",
      "port": 80,
      "title": "Alt · Finds the sign-up form",
      "plain": "Alt · It finds the sign-up form. Anyone can open it without logging in.",
      "why": "Alt · The bug needs a door that asks for no password. This form is that door.",
      "place": "spot-i"
    },
    {
      "id": "step-010",
      "t": 63,
      "type": "prepare",
      "stage": "phase-3",
      "actor": "who-c",
      "from": "who-c",
      "to": "who-c",
      "title": "Alt · Prepares a harmless test",
      "plain": "Alt · It prepares one harmless test with a unique marker word. The test only asks the server to print that word.",
      "why": "Alt · A benign proof changes nothing and reads no data.",
      "place": "spot-j",
      "depth": 2
    },
    {
      "id": "step-011",
      "t": 69,
      "type": "try",
      "stage": "phase-3",
      "actor": "who-c",
      "from": "who-c",
      "to": "who-e",
      "port": 80,
      "title": "Alt · Sends the test",
      "plain": "Alt · It sends the test to the sign-up form: one request.",
      "why": "Alt · One careful request is better than many noisy ones.",
      "place": "spot-j",
      "carry": "Alt · marker word"
    },
    {
      "id": "step-012",
      "t": 87,
      "type": "proof",
      "stage": "phase-4",
      "actor": "who-c",
      "from": "who-c",
      "to": "who-e",
      "port": 80,
      "title": "Alt · Bug proven",
      "plain": "Alt · The server printed the marker word and named the account it runs as. The bug is proven: remote code execution.",
      "why": "Alt · Remote code execution means someone outside made the server run their instruction, with no login.",
      "finding": true,
      "place": "spot-k",
      "severity": "critical",
      "moment": {
        "type": "climax",
        "actor": "who-c",
        "target": "spot-k",
        "path": [
          "spot-e",
          "spot-h",
          "spot-i",
          "spot-j",
          "spot-k"
        ],
        "effect": "Alt · the server ran our command",
        "title": "Alt · Bug proven",
        "cause": "Alt · Our request went in through the sign-up form and reached the page builder.",
        "aftermath": "Alt · Someone outside made the server run their command, and the lab wall held."
      },
      "banner": "Alt · BUG PROVEN · critical · stays inside the container",
      "carry": "Alt · marker word",
      "depth": 3
    },
    {
      "id": "step-013",
      "t": 88.5,
      "type": "record",
      "stage": "phase-4",
      "actor": "who-c",
      "from": "who-c",
      "to": "who-b",
      "title": "Alt · Finding written down",
      "plain": "Alt · The finding and what it learned about the server (Apache 2.4.25, PHP 7.2.3) are written down.",
      "why": "Alt · A finding only counts when it is recorded with proof."
    },
    {
      "id": "step-014",
      "t": 94.5,
      "type": "stop",
      "stage": "phase-5",
      "actor": "who-c",
      "from": "who-c",
      "to": "who-c",
      "title": "Alt · Worker stops",
      "plain": "Alt · The worker stops here. The rules say: stop once the marker is captured.",
      "why": "Alt · Stopping on time keeps a test safe.",
      "depth": 4
    },
    {
      "id": "step-015",
      "t": 109.5,
      "type": "review",
      "stage": "phase-5",
      "actor": "who-b",
      "from": "who-b",
      "to": "who-c",
      "title": "Alt · Reads the evidence",
      "plain": "Alt · The planner re-reads the evidence the worker saved.",
      "why": "Alt · A second pair of eyes checks the first."
    },
    {
      "id": "step-016",
      "t": 147,
      "type": "judge",
      "stage": "phase-5",
      "actor": "who-b",
      "from": "who-b",
      "to": "who-d",
      "title": "Alt · Goal reached",
      "plain": "Alt · The planner decides: the goal is reached, with complete proof.",
      "why": "Alt · The goal was to prove the bug. It is proven."
    },
    {
      "id": "step-017",
      "t": 154.5,
      "type": "done",
      "stage": "phase-5",
      "actor": "who-a",
      "from": "who-b",
      "to": "who-a",
      "title": "Alt · Run done: 1 finding",
      "plain": "Alt · The run is marked done. Result: 1 critical finding.",
      "why": "Alt · Now it is your turn: repeat it by hand, patch it, rescan.",
      "depth": 1
    },
    {
      "id": "step-extra",
      "t": 166.5,
      "type": "review",
      "stage": "phase-5",
      "actor": "who-extra",
      "from": "who-extra",
      "to": "who-a",
      "title": "Alt · Observer checks the notes",
      "plain": "Alt · A new person reads the notes of the run.",
      "why": "Alt · A story may have more actors than the lens expects."
    },
    {
      "id": "step-018",
      "t": 178.5,
      "type": "cleanup",
      "stage": "phase-5",
      "actor": "who-a",
      "from": "who-a",
      "to": "who-e",
      "title": "Alt · Cleaned up",
      "plain": "Alt · The lab cleans up. The practice copy is left as it was.",
      "why": "Alt · Every test leaves the lab clean.",
      "banner": "Alt · Clean. Left as it was."
    }
  ],
  "impact": {
    "entry": "Alt · The public sign-up form (User module)",
    "reach": [
      "Alt · The web server user inside the container",
      "Alt · The site's files and settings",
      "Alt · The site's database connection"
    ],
    "limit": "Alt · The container wall and the private lab network. Nothing outside the lab is reachable.",
    "note": "Alt · The reach list is the typical impact of this bug class. This run did not test it: it stopped at the harmless",
    "path": [
      "spot-j",
      "spot-k"
    ],
    "untested": "Alt · not tested",
    "label": "Alt · blast stops at the container wall"
  },
  "depths": [
    {
      "name": "Alt · The lab",
      "short": "Alt · Lab",
      "why": "Alt · This is the whole lab on one page. Your computer runs the console and the runner. Inside a sealed box (a Docker container) sits a practice copy of a website. The AI brain lives outside, on the internet, and only talks to the agents, never to the practice copy.",
      "alt": "Alt · Depth 1. The lab: lab computer, private Docker network, ARTEX console, lab runner, AI brain, practice container"
    },
    {
      "name": "Alt · Inside the container",
      "short": "Alt · Container",
      "why": "Alt · A container is a small sealed box that holds one program and everything it needs. This one stacks four layers, like a sandwich: Linux at the bottom, then the web server (Apache) that listens on port 80, then PHP, then Drupal on top. A visitor's request climbs the layers from the bottom to the",
      "alt": "Alt · Depth 2. Inside container drupal-7600: Linux, Apache 2.4.25 on port 80, PHP 7.2.3, Drupal 8.5.0"
    },
    {
      "name": "Alt · Inside Drupal",
      "short": "Alt · Drupal",
      "why": "Alt · Drupal is built from modules, each with its own folder. The sign-up form lives in the User module, and it hands its work to Form API and Render API. The bug class lives on that path. The glow shows how far it could spread, and it stops at the container wall.",
      "alt": "Alt · Depth 3. Inside Drupal: modules, the entry point, the path and where the blast radius stops"
    },
    {
      "name": "Alt · Why it matters and the fix",
      "short": "Alt · The fix",
      "why": "Alt · Knowing the bug is half the job: the other half is the fix. Drupal 8.5.1 closes the door at the Form API. Press the button to compare before and after. Defenders also add more layers, so one slip does not become a disaster."
    }
  ],
  "lesson": {
    "fix": {
      "before": "Alt · Drupal 8.5.0",
      "after": "Alt · Drupal 8.5.1",
      "beforeNote": "Alt · 8.5.0: the sign-up form's input is trusted too much, so the path runs all the way down.",
      "afterNote": "Alt · 8.5.1: Drupal treats what a visitor types as plain words, never as instructions. The path ends at the Form API.",
      "chain": [
        "Alt · A visitor",
        "Alt · Sign-up form",
        "Alt · Form API",
        "Alt · Render API",
        "Alt · Web server user"
      ],
      "gate": "spot-j",
      "text": "Alt · Release 8.5.1 makes Drupal treat everything a visitor types into a form as plain words, never as instructions.",
      "steps": [
        "Alt · Update Drupal to a patched release (8.5.1 or later closes this bug).",
        "Alt · Run the same test again. This time it must fail.",
        "Alt · Keep a site like this away from the open internet until it is patched."
      ]
    },
    "matters": "Alt · The sign-up form is public: no login needed. In this class of bug, a stranger could make the server act for them, as the web server user. It is rated critical.",
    "defences": [
      "Alt · Update Drupal to 8.5.1 or newer.",
      "Alt · Put a web filter in front of the site.",
      "Alt · Give the web server user the fewest rights.",
      "Alt · Keep the container wall and the private network tight."
    ]
  },
  "outcome": {
    "points": [
      {
        "label": "Alt · requests to the practice copy",
        "count": "requests"
      },
      {
        "label": "Alt · harmless marker, nothing changed",
        "value": "Alt · 1"
      },
      {
        "label": "Alt · things outside the lab touched",
        "value": "Alt · 0"
      },
      {
        "label": "Alt · from start to proof",
        "count": "findTime"
      }
    ],
    "next": "Alt · Your turn: repeat it by hand, patch Drupal, scan again.",
    "result": "ok"
  }
};
