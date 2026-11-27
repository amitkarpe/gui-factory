window.STORY = {
  "storyFormat": "1.0",
  "id": "ops-change",
  "title": "Give the demo web service more memory in DEV",
  "goal": "Raise the memory safely, with a person's yes and a way back",
  "duration": 40,
  "focus": "web",
  "startedAt": "2026-11-27T10:00:00+08:00",
  "subject": {
    "kind": "change",
    "ref": "CHG-0001",
    "label": "Memory change",
    "severity": "low"
  },
  "actors": {
    "agent": {
      "name": "Ops agent",
      "role": "Checks, plans and applies",
      "kind": "agent",
      "place": "console",
      "color": "#2563eb",
      "about": "An agent that may change the development account only."
    },
    "approver": {
      "name": "Ops engineer",
      "role": "Says yes or no",
      "kind": "person",
      "place": "chat",
      "color": "#16a34a"
    },
    "service": {
      "name": "demo-web",
      "role": "The service being changed",
      "kind": "system",
      "place": "web",
      "color": "#9333ea"
    }
  },
  "places": {
    "tools": {
      "kind": "area",
      "name": "Team tools"
    },
    "dev": {
      "kind": "network",
      "name": "DEV account",
      "cidr": "10.20.0.0/16",
      "about": "The development account. Nothing here is production."
    },
    "chat": {
      "kind": "node",
      "name": "Team chat",
      "in": "tools"
    },
    "console": {
      "kind": "node",
      "name": "Ops console",
      "in": "tools"
    },
    "web": {
      "kind": "node",
      "name": "demo-web",
      "in": "dev",
      "ip": "10.20.1.15",
      "port": 8080,
      "service": "web service",
      "about": "A small demo service with two tasks."
    },
    "task": {
      "kind": "part",
      "name": "Task definition",
      "in": "web",
      "hit": "entry",
      "about": "The setting that says how much memory each task gets."
    }
  },
  "links": [
    {
      "a": "console",
      "b": "chat",
      "label": "asks for approval"
    },
    {
      "a": "console",
      "b": "web",
      "label": "read and update, DEV only"
    }
  ],
  "stages": [
    {
      "id": "check",
      "name": "Check",
      "t": 0,
      "what": "Look first, then plan."
    },
    {
      "id": "approve",
      "name": "Approve",
      "t": 10,
      "what": "A person says yes or no."
    },
    {
      "id": "change",
      "name": "Change",
      "t": 20,
      "what": "Apply the new value."
    },
    {
      "id": "verify",
      "name": "Verify",
      "t": 30,
      "what": "Read back and report."
    }
  ],
  "beats": [
    {
      "id": "b1",
      "t": 0,
      "time": "2026-11-27T02:00:00Z",
      "type": "look",
      "stage": "check",
      "actor": "agent",
      "from": "agent",
      "to": "service",
      "place": "task",
      "result": "ok",
      "title": "Reads the current setting",
      "plain": "The agent reads how much memory the service has now.",
      "why": "Know the starting point, so you can go back."
    },
    {
      "id": "b2",
      "t": 6,
      "time": "2026-11-27T02:00:06Z",
      "type": "plan",
      "stage": "check",
      "actor": "agent",
      "from": "agent",
      "to": "agent",
      "title": "Plans the change",
      "plain": "The agent writes the old value, the new value and the way back.",
      "why": "A plan with a way back makes the change safe to try."
    },
    {
      "id": "b3",
      "t": 10,
      "time": "2026-11-27T02:00:10Z",
      "type": "handoff",
      "stage": "approve",
      "actor": "agent",
      "from": "agent",
      "to": "approver",
      "place": "chat",
      "result": "wait",
      "title": "Asks for a yes",
      "plain": "The agent shows the plan to the engineer in the team chat.",
      "why": "A person decides before anything changes."
    },
    {
      "id": "b4",
      "t": 15,
      "time": "2026-11-27T02:00:15Z",
      "type": "scope",
      "stage": "approve",
      "actor": "approver",
      "from": "approver",
      "to": "agent",
      "place": "chat",
      "result": "ok",
      "banner": "Approved by a person",
      "title": "Approved for DEV only",
      "plain": "The engineer says yes, for the development account only.",
      "why": "The yes sets the limit of the change."
    },
    {
      "id": "b5",
      "t": 20,
      "time": "2026-11-27T02:00:20Z",
      "dur": 8,
      "type": "try",
      "stage": "change",
      "actor": "agent",
      "from": "agent",
      "to": "service",
      "place": "task",
      "result": "ok",
      "title": "Applies the change",
      "plain": "The agent sets the new memory value. Tasks restart one at a time.",
      "why": "A rolling restart keeps the service up.",
      "evidence": [
        {
          "label": "Change record",
          "href": "evidence/chg-0001.md"
        }
      ],
      "moment": {
        "type": "climax",
        "actor": "agent",
        "target": "task",
        "path": [
          "console",
          "web",
          "task"
        ],
        "effect": "new memory value",
        "title": "Memory raised",
        "aftermath": "The agent raised the memory with a yes from a person, and kept a way back."
      }
    },
    {
      "id": "b6",
      "t": 30,
      "time": "2026-11-27T02:00:30Z",
      "type": "review",
      "stage": "verify",
      "actor": "agent",
      "from": "agent",
      "to": "service",
      "place": "web",
      "result": "ok",
      "title": "Reads back the health",
      "plain": "All tasks run with the new value and answer their health check.",
      "why": "Done means a real readback, not a hope."
    },
    {
      "id": "b7",
      "t": 35,
      "time": "2026-11-27T02:00:35Z",
      "type": "record",
      "stage": "verify",
      "actor": "agent",
      "from": "agent",
      "to": "approver",
      "place": "chat",
      "result": "ok",
      "title": "Reports the result",
      "plain": "The agent tells the engineer what changed and how to undo it.",
      "why": "The person who said yes hears how it ended."
    }
  ],
  "impact": {
    "entry": "The task definition",
    "path": [
      "task"
    ],
    "reach": [
      "demo-web in DEV"
    ],
    "limit": "No other service and nothing in production.",
    "undo": "Apply the previous task definition again."
  },
  "outcome": {
    "headline": "Change applied and healthy",
    "result": "ok",
    "next": "Watch the memory graph for one day."
  }
};
