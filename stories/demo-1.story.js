window.STORY = {
  "storyFormat": "1.0",
  "id": "demo-1",
  "title": "Drupalgeddon2 on a Drupal 8.5.0 practice copy",
  "goal": "Prove the bug with one harmless marker",
  "duration": 119,
  "focus": "target",
  "subject": {
    "kind": "cve",
    "ref": "CVE-2018-7600",
    "severity": "critical",
    "label": "remote code execution"
  },
  "actors": {
    "runner": {
      "name": "Lab runner",
      "role": "Starts the practice copy, locks the scope, cleans up",
      "color": "#94a3b8",
      "icon": "gear",
      "place": "runner",
      "safe": "It only acts inside the scope that was locked at the start."
    },
    "planner": {
      "name": "Planner",
      "role": "Sets the rules and judges the result",
      "color": "#60a5fa",
      "icon": "compass",
      "place": "artex",
      "about": "It thinks and checks; it never touches the target itself.",
      "safe": "It only acts inside the scope that was locked at the start."
    },
    "worker": {
      "name": "Worker #1",
      "role": "Does the hands-on testing",
      "color": "#a78bfa",
      "icon": "wrench",
      "place": "artex",
      "about": "It stays inside the scope and stops when the rules say stop.",
      "safe": "It only acts inside the scope that was locked at the start."
    },
    "brain": {
      "name": "AI brain",
      "role": "The model service the agents think with",
      "color": "#f472b6",
      "icon": "chip",
      "place": "brain",
      "safe": "It suggests ideas but never talks to the target."
    },
    "target": {
      "name": "Drupal 8.5.0",
      "role": "The safe practice copy under test",
      "color": "#34d399",
      "icon": "drop",
      "place": "target"
    }
  },
  "places": {
    "host": {
      "kind": "area",
      "name": "Lab computer (Linux, localhost only)",
      "where": "On the lab computer",
      "about": "The one computer that runs the whole lab. It only listens on localhost, so nothing outside can reach it. Think of it as the city; everything else is a building in it.",
      "short": "Lab computer",
      "caption": "localhost only"
    },
    "docker": {
      "kind": "network",
      "in": "host",
      "name": "pentest-lab_lab-core",
      "cidr": "172.20.0.0/24",
      "where": "Inside a Docker container",
      "about": "A private network inside the lab computer, pentest-lab_lab-core (172.20.0.0/24). It is a walled garden: the practice copy lives inside and nothing else may be tested.",
      "short": "Docker network",
      "caption": "Private Docker network"
    },
    "outside": {
      "kind": "outside",
      "name": "Outside the lab",
      "where": "Outside the lab"
    },
    "gui": {
      "kind": "node",
      "in": "host",
      "name": "Wizard GUI",
      "port": 8770,
      "note": "The page you are looking at.",
      "about": "The page you are looking at. It only reads the step log. It never sends anything to the practice copy.",
      "caption": "(you)",
      "safe": "It only acts inside the scope that was locked at the start."
    },
    "artex": {
      "kind": "node",
      "in": "host",
      "name": "ARTEX console",
      "port": 8787,
      "note": "Runs the agents (planner and workers).",
      "about": "The ARTEX console on port 8787 runs the agents: the planner (sets rules, judges) and the worker (does the hands-on steps).",
      "caption": "runs planner + worker",
      "safe": "It only acts inside the scope that was locked at the start."
    },
    "runner": {
      "kind": "node",
      "in": "host",
      "name": "Lab runner",
      "port": null,
      "note": "Starts the practice copy and writes the step log.",
      "about": "The lab runner is the stage manager. It starts the practice copy, locks the scope to one address, writes the step log and cleans up at the end.",
      "caption": "starts + cleans up"
    },
    "brain": {
      "kind": "node",
      "in": "outside",
      "name": "AI brain",
      "port": 443,
      "note": "Model service. The agents think with it. It never talks to the target.",
      "about": "The AI brain is a model service outside the lab, reached over secure web traffic on port 443. The agents think with it. It never touches the practice copy.",
      "caption": "model service · HTTPS"
    },
    "target": {
      "kind": "node",
      "in": "docker",
      "name": "drupal-7600",
      "port": 80,
      "ip": "172.20.0.5",
      "service": "Apache 2.4.25 + PHP 7.2.3",
      "note": "Drupal 8.5.0 practice copy.",
      "software": "Drupal core",
      "about": "drupal-7600 is a practice copy we built ourselves. It sits alone on the private network pentest-lab_lab-core.",
      "layers": [
        {
          "id": "drupal",
          "name": "Drupal 8.5.0",
          "note": "the website itself: pages, users, forms, modules",
          "about": "Drupal is the website software: pages, users, forms and modules. This is version 8.5.0, which has the known bug."
        },
        {
          "id": "php",
          "name": "PHP 7.2.3",
          "note": "the language Drupal runs in",
          "about": "PHP is the language Drupal is written in. The web server hands each request to PHP (7.2.3 here)."
        },
        {
          "id": "apache",
          "name": "Apache 2.4.25",
          "note": "the web server: listens on port 80",
          "about": "Apache 2.4.25 is the web server. It is the only thing listening on port 80, so every visit goes through it first."
        },
        {
          "id": "linux",
          "name": "Linux",
          "note": "the small operating system inside the container",
          "about": "Linux is the small operating system inside the container. The container wall keeps it apart from the rest of the lab computer."
        }
      ],
      "caption": "container (sealed box)",
      "safe": "This is the practice copy. It is the safe thing under test.",
      "short": "Drupal copy"
    },
    "user": {
      "kind": "part",
      "in": "target",
      "name": "User module",
      "folder": "core/modules/user",
      "note": "sign-up and login forms",
      "hit": "entry",
      "about": "User module: sign-up and login forms. The public sign-up form is the door that asks for no password, so it is the entry point."
    },
    "form": {
      "kind": "part",
      "in": "target",
      "name": "Form API",
      "folder": "core/lib/Drupal/Core/Form",
      "note": "builds and handles every form",
      "hit": "path",
      "about": "Form API builds and handles every form on the site. In this bug class it is the first module on the path."
    },
    "render": {
      "kind": "part",
      "in": "target",
      "name": "Render API",
      "folder": "core/lib/Drupal/Core/Render",
      "note": "turns page parts into HTML",
      "hit": "path",
      "about": "Render API turns page parts into HTML. In this bug class it is the second module on the path, where the proof appeared."
    },
    "system": {
      "kind": "part",
      "in": "target",
      "name": "System",
      "folder": "core/modules/system",
      "note": "settings and base pages",
      "about": "System: settings and base pages. Not on the path of this bug."
    },
    "node": {
      "kind": "part",
      "in": "target",
      "name": "Node",
      "folder": "core/modules/node",
      "note": "articles and pages",
      "about": "Node: articles and pages. Not on the path of this bug."
    },
    "views": {
      "kind": "part",
      "in": "target",
      "name": "Views",
      "folder": "core/modules/views",
      "note": "lists and reports",
      "about": "Views: lists and reports. Not on the path of this bug."
    }
  },
  "links": [
    {
      "a": "gui",
      "b": "runner",
      "label": "reads the step log"
    },
    {
      "a": "runner",
      "b": "artex",
      "label": "API :8787"
    },
    {
      "a": "artex",
      "b": "brain",
      "label": "HTTPS :443"
    },
    {
      "a": "artex",
      "b": "target",
      "label": "HTTP :80, lab network only"
    },
    {
      "a": "runner",
      "b": "target",
      "label": "start / stop container"
    },
    {
      "a": "brain",
      "b": "target",
      "label": "no direct line",
      "blocked": true
    }
  ],
  "stages": [
    {
      "id": "scope",
      "name": "Scope",
      "t": 0,
      "what": "The agent is told the one thing it may touch.",
      "act": "Briefing"
    },
    {
      "id": "look",
      "name": "Look around",
      "t": 18,
      "what": "Read-only checks: is it alive, which version?",
      "act": "Recon"
    },
    {
      "id": "try",
      "name": "Try it",
      "t": 42,
      "what": "One harmless test, built to prove the bug.",
      "act": "Foothold"
    },
    {
      "id": "proof",
      "name": "Proof",
      "t": 58,
      "what": "The server's answer proves the bug is real.",
      "act": "Proof"
    },
    {
      "id": "wrap",
      "name": "Wrap up",
      "t": 63,
      "what": "Judge the result, clean up, hand over to you.",
      "act": "Debrief"
    }
  ],
  "beats": [
    {
      "id": "b01",
      "t": 0,
      "type": "start",
      "stage": "scope",
      "actor": "runner",
      "from": "runner",
      "to": "runner",
      "title": "Run requested",
      "plain": "You asked the lab to prove one known bug (CVE-2018-7600) on a practice copy of Drupal 8.5.0.",
      "why": "A CVE is the public ID of a known security bug.",
      "depth": 1
    },
    {
      "id": "b02",
      "t": 2,
      "type": "connect",
      "stage": "scope",
      "actor": "runner",
      "from": "runner",
      "to": "target",
      "port": 80,
      "title": "Practice copy found",
      "plain": "The practice copy is already running in Docker: container drupal-7600 on the private lab network.",
      "why": "A container is a small sealed box that holds the software. This one is a safe copy we built."
    },
    {
      "id": "b03",
      "t": 3,
      "type": "scope",
      "stage": "scope",
      "actor": "runner",
      "from": "runner",
      "to": "planner",
      "title": "Scope locked",
      "plain": "The scope is locked to one address and one name. The agent may touch nothing else.",
      "why": "Scope is the list of things a test is allowed to touch. Everything else is off limits.",
      "banner": "SCOPE LOCKED: this one address"
    },
    {
      "id": "b04",
      "t": 13,
      "type": "plan",
      "stage": "scope",
      "actor": "planner",
      "from": "planner",
      "to": "brain",
      "title": "Rules and goal set",
      "plain": "The planner writes the rules: test only drupal-7600, and prove the bug with one harmless marker.",
      "why": "Good tests have a clear goal and a clear stop line."
    },
    {
      "id": "b05",
      "t": 18,
      "type": "handoff",
      "stage": "look",
      "actor": "planner",
      "from": "planner",
      "to": "worker",
      "title": "Job handed over",
      "plain": "The job starts. The worker takes it.",
      "why": "The planner thinks and checks. The worker does the hands-on steps."
    },
    {
      "id": "b06",
      "t": 23,
      "type": "think",
      "stage": "look",
      "actor": "worker",
      "from": "worker",
      "to": "brain",
      "title": "Thinking",
      "plain": "The worker thinks about how to check whether this version is affected.",
      "why": "The AI brain suggests what to try next. The worker stays inside the rules."
    },
    {
      "id": "b07",
      "t": 25,
      "type": "look",
      "stage": "look",
      "actor": "worker",
      "from": "worker",
      "to": "target",
      "port": 80,
      "title": "Looks at the home page",
      "plain": "First it only looks at the home page. The site answers: it is alive.",
      "why": "Recon means looking before touching."
    },
    {
      "id": "b08",
      "t": 30,
      "type": "probe",
      "stage": "look",
      "actor": "worker",
      "from": "worker",
      "to": "target",
      "port": 80,
      "title": "Checks the version",
      "plain": "It checks the exact version using public pages that anyone can open.",
      "why": "The version tells us which known bugs could apply.",
      "place": "target",
      "moment": {
        "type": "found",
        "actor": "worker",
        "target": "target",
        "title": "Vulnerable version found",
        "aftermath": "The site runs Drupal 8.5.0, a version with a known bug."
      }
    },
    {
      "id": "b09",
      "t": 35,
      "type": "probe",
      "stage": "look",
      "actor": "worker",
      "from": "worker",
      "to": "target",
      "port": 80,
      "title": "Finds the sign-up form",
      "plain": "It finds the sign-up form. Anyone can open it without logging in.",
      "why": "The bug needs a door that asks for no password. This form is that door.",
      "place": "user"
    },
    {
      "id": "b10",
      "t": 42,
      "type": "prepare",
      "stage": "try",
      "actor": "worker",
      "from": "worker",
      "to": "worker",
      "title": "Prepares a harmless test",
      "plain": "It prepares one harmless test with a unique marker word. The test only asks the server to print that word.",
      "why": "A benign proof changes nothing and reads no data.",
      "place": "form",
      "depth": 2
    },
    {
      "id": "b11",
      "t": 46,
      "type": "try",
      "stage": "try",
      "actor": "worker",
      "from": "worker",
      "to": "target",
      "port": 80,
      "title": "Sends the test",
      "plain": "It sends the test to the sign-up form: one request.",
      "why": "One careful request is better than many noisy ones.",
      "place": "form",
      "carry": "marker word"
    },
    {
      "id": "b12",
      "t": 58,
      "type": "proof",
      "stage": "proof",
      "actor": "worker",
      "from": "worker",
      "to": "target",
      "port": 80,
      "title": "Bug proven",
      "plain": "The server printed the marker word and named the account it runs as. The bug is proven: remote code execution.",
      "why": "Remote code execution means someone outside made the server run their instruction, with no login.",
      "finding": true,
      "place": "render",
      "severity": "critical",
      "moment": {
        "type": "climax",
        "actor": "worker",
        "target": "render",
        "path": [
          "artex",
          "target",
          "user",
          "form",
          "render"
        ],
        "effect": "the server ran our command",
        "title": "Bug proven",
        "cause": "Our request went in through the sign-up form and reached the page builder.",
        "aftermath": "Someone outside made the server run their command, and the lab wall held."
      },
      "banner": "BUG PROVEN · critical · stays inside the container",
      "carry": "marker word",
      "depth": 3
    },
    {
      "id": "b13",
      "t": 59,
      "type": "record",
      "stage": "proof",
      "actor": "worker",
      "from": "worker",
      "to": "planner",
      "title": "Finding written down",
      "plain": "The finding and what it learned about the server (Apache 2.4.25, PHP 7.2.3) are written down.",
      "why": "A finding only counts when it is recorded with proof."
    },
    {
      "id": "b14",
      "t": 63,
      "type": "stop",
      "stage": "wrap",
      "actor": "worker",
      "from": "worker",
      "to": "worker",
      "title": "Worker stops",
      "plain": "The worker stops here. The rules say: stop once the marker is captured.",
      "why": "Stopping on time keeps a test safe.",
      "depth": 4
    },
    {
      "id": "b15",
      "t": 73,
      "type": "review",
      "stage": "wrap",
      "actor": "planner",
      "from": "planner",
      "to": "worker",
      "title": "Reads the evidence",
      "plain": "The planner re-reads the evidence the worker saved.",
      "why": "A second pair of eyes checks the first."
    },
    {
      "id": "b16",
      "t": 98,
      "type": "judge",
      "stage": "wrap",
      "actor": "planner",
      "from": "planner",
      "to": "brain",
      "title": "Goal reached",
      "plain": "The planner decides: the goal is reached, with complete proof.",
      "why": "The goal was to prove the bug. It is proven."
    },
    {
      "id": "b17",
      "t": 103,
      "type": "done",
      "stage": "wrap",
      "actor": "runner",
      "from": "planner",
      "to": "runner",
      "title": "Run done: 1 finding",
      "plain": "The run is marked done. Result: 1 critical finding.",
      "why": "Now it is your turn: repeat it by hand, patch it, rescan.",
      "depth": 1
    },
    {
      "id": "b18",
      "t": 119,
      "type": "cleanup",
      "stage": "wrap",
      "actor": "runner",
      "from": "runner",
      "to": "target",
      "title": "Cleaned up",
      "plain": "The lab cleans up. The practice copy is left as it was.",
      "why": "Every test leaves the lab clean.",
      "banner": "Clean. Left as it was."
    }
  ],
  "impact": {
    "entry": "The public sign-up form (User module)",
    "reach": [
      "The web server user inside the container",
      "The site's files and settings",
      "The site's database connection"
    ],
    "limit": "The container wall and the private lab network. Nothing outside the lab is reachable.",
    "note": "The reach list is the typical impact of this bug class. This run did not test it: it stopped at the harmless marker.",
    "path": [
      "form",
      "render"
    ],
    "untested": "not tested",
    "label": "blast stops at the container wall"
  },
  "depths": [
    {
      "name": "The lab",
      "short": "Lab",
      "why": "This is the whole lab on one page. Your computer runs the console and the runner. Inside a sealed box (a Docker container) sits a practice copy of a website. The AI brain lives outside, on the internet, and only talks to the agents, never to the practice copy.",
      "alt": "Depth 1. The lab: lab computer, private Docker network, ARTEX console, lab runner, AI brain, practice container"
    },
    {
      "name": "Inside the container",
      "short": "Container",
      "why": "A container is a small sealed box that holds one program and everything it needs. This one stacks four layers, like a sandwich: Linux at the bottom, then the web server (Apache) that listens on port 80, then PHP, then Drupal on top. A visitor's request climbs the layers from the bottom to the top.",
      "alt": "Depth 2. Inside container drupal-7600: Linux, Apache 2.4.25 on port 80, PHP 7.2.3, Drupal 8.5.0"
    },
    {
      "name": "Inside Drupal",
      "short": "Drupal",
      "why": "Drupal is built from modules, each with its own folder. The sign-up form lives in the User module, and it hands its work to Form API and Render API. The bug class lives on that path. The glow shows how far it could spread, and it stops at the container wall.",
      "alt": "Depth 3. Inside Drupal: modules, the entry point, the path and where the blast radius stops"
    },
    {
      "name": "Why it matters and the fix",
      "short": "The fix",
      "why": "Knowing the bug is half the job: the other half is the fix. Drupal 8.5.1 closes the door at the Form API. Press the button to compare before and after. Defenders also add more layers, so one slip does not become a disaster."
    }
  ],
  "lesson": {
    "fix": {
      "before": "Drupal 8.5.0",
      "after": "Drupal 8.5.1",
      "beforeNote": "8.5.0: the sign-up form's input is trusted too much, so the path runs all the way down.",
      "afterNote": "8.5.1: Drupal treats what a visitor types as plain words, never as instructions. The path ends at the Form API.",
      "chain": [
        "A visitor",
        "Sign-up form",
        "Form API",
        "Render API",
        "Web server user"
      ],
      "gate": "form",
      "text": "Release 8.5.1 makes Drupal treat everything a visitor types into a form as plain words, never as instructions.",
      "steps": [
        "Update Drupal to a patched release (8.5.1 or later closes this bug).",
        "Run the same test again. This time it must fail.",
        "Keep a site like this away from the open internet until it is patched."
      ]
    },
    "matters": "The sign-up form is public: no login needed. In this class of bug, a stranger could make the server act for them, as the web server user. It is rated critical.",
    "defences": [
      "Update Drupal to 8.5.1 or newer.",
      "Put a web filter in front of the site.",
      "Give the web server user the fewest rights.",
      "Keep the container wall and the private network tight."
    ]
  },
  "outcome": {
    "points": [
      {
        "label": "requests to the practice copy",
        "count": "requests"
      },
      {
        "label": "harmless marker, nothing changed",
        "value": "1"
      },
      {
        "label": "things outside the lab touched",
        "value": "0"
      },
      {
        "label": "from start to proof",
        "count": "findTime"
      }
    ],
    "next": "Your turn: repeat it by hand, patch Drupal, scan again.",
    "result": "ok"
  }
};
