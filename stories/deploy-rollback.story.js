window.STORY = {
  "storyFormat": "1.0",
  "id": "deploy-rollback",
  "title": "A release fails its health checks and is rolled back",
  "goal": "Ship release 2.4, notice it is unhealthy, and put the service right again",
  "duration": 90,
  "focus": "web",
  "actors": {
    "dev": {
      "name": "Developer",
      "role": "Ships the release",
      "kind": "person",
      "place": "chat",
      "color": "#16a34a"
    },
    "pipeline": {
      "name": "Release pipeline",
      "role": "Builds, tests and deploys",
      "kind": "system",
      "place": "ci",
      "color": "#2563eb"
    },
    "monitor": {
      "name": "Health monitor",
      "role": "Asks every server: are you healthy?",
      "kind": "system",
      "place": "watch",
      "color": "#d97706"
    },
    "agent": {
      "name": "Ops agent",
      "role": "Finds the cause and rolls back",
      "kind": "agent",
      "place": "console",
      "color": "#9333ea",
      "about": "An agent that may roll back one release. It may not change anything else."
    },
    "service": {
      "name": "shop-web",
      "role": "The service users call",
      "kind": "system",
      "place": "web",
      "color": "#0891b2"
    }
  },
  "places": {
    "team": {
      "kind": "area",
      "name": "Team tools"
    },
    "cluster": {
      "kind": "network",
      "name": "Live cluster",
      "cidr": "10.30.0.0/16",
      "about": "The servers that real users reach."
    },
    "chat": {
      "kind": "node",
      "name": "Team chat",
      "in": "team"
    },
    "ci": {
      "kind": "node",
      "name": "Release pipeline",
      "in": "team"
    },
    "console": {
      "kind": "node",
      "name": "Ops console",
      "in": "team"
    },
    "watch": {
      "kind": "node",
      "name": "Health monitor",
      "in": "cluster"
    },
    "web": {
      "kind": "node",
      "name": "shop-web",
      "in": "cluster",
      "ip": "10.30.1.10",
      "port": 8080,
      "service": "web service",
      "about": "The shop service. Ten servers run it behind one address."
    },
    "rel-new": {
      "kind": "part",
      "name": "Release 2.4",
      "in": "web",
      "about": "The new version, with one wrong database setting."
    },
    "rel-old": {
      "kind": "part",
      "name": "Release 2.3",
      "in": "web",
      "about": "The last version that worked."
    }
  },
  "links": [
    {
      "a": "ci",
      "b": "web",
      "label": "deploys a release"
    },
    {
      "a": "watch",
      "b": "web",
      "label": "health checks"
    },
    {
      "a": "console",
      "b": "web",
      "label": "reads logs, rolls back"
    },
    {
      "a": "console",
      "b": "chat",
      "label": "tells the team"
    }
  ],
  "stages": [
    {
      "id": "ship",
      "name": "Ship",
      "t": 0,
      "what": "Build, test and deploy release 2.4."
    },
    {
      "id": "watch",
      "name": "Watch",
      "t": 12,
      "what": "Health checks look at the new servers."
    },
    {
      "id": "rescue",
      "name": "Rescue",
      "t": 31,
      "what": "An agent finds the cause and chooses the way back."
    },
    {
      "id": "recover",
      "name": "Recover",
      "t": 66,
      "what": "Check, report and learn."
    }
  ],
  "beats": [
    {
      "id": "b01",
      "t": 0,
      "type": "start",
      "stage": "ship",
      "actor": "dev",
      "from": "dev",
      "to": "pipeline",
      "title": "Release 2.4 starts",
      "plain": "The developer starts the release of shop-web 2.4.",
      "why": "Every release starts with a person saying go.",
      "place": "ci"
    },
    {
      "id": "b02",
      "t": 2.5,
      "type": "prepare",
      "stage": "ship",
      "actor": "pipeline",
      "from": "pipeline",
      "to": "pipeline",
      "title": "Builds and tests",
      "plain": "The pipeline builds the new version and runs the tests. All of them pass.",
      "why": "Tests catch many bugs, but not every setting.",
      "place": "ci"
    },
    {
      "id": "b03",
      "t": 5,
      "type": "handoff",
      "stage": "ship",
      "actor": "pipeline",
      "from": "pipeline",
      "to": "service",
      "title": "Deploys to the cluster",
      "plain": "The pipeline replaces 2.3 with 2.4, one server at a time.",
      "why": "A slow rollout limits how many users see a bad release.",
      "place": "rel-new",
      "result": "ok"
    },
    {
      "id": "b04",
      "t": 12,
      "type": "look",
      "stage": "watch",
      "actor": "monitor",
      "from": "monitor",
      "to": "service",
      "title": "Health checks start",
      "plain": "The monitor asks each new server: are you healthy? Some answers come back slow.",
      "why": "Health checks are the smoke alarm of a release.",
      "place": "web",
      "result": "ok"
    },
    {
      "id": "b05",
      "t": 19,
      "type": "look",
      "stage": "watch",
      "actor": "monitor",
      "from": "monitor",
      "to": "service",
      "title": "Errors jump to 40 percent",
      "plain": "More servers switch to 2.4, and now four of ten servers fail their health checks.",
      "why": "A fast, clear signal is what makes a quick rescue possible.",
      "place": "web",
      "result": "fail",
      "severity": "high",
      "moment": {
        "type": "climax",
        "actor": "monitor",
        "target": "rel-new",
        "path": [
          "watch",
          "web",
          "rel-new"
        ],
        "effect": "health checks fail",
        "title": "Release 2.4 breaks",
        "cause": "Release 2.4 reached more servers, and the health checks on them began to fail.",
        "aftermath": "Release 2.4 broke, and real users saw errors.",
        "items": {
          "total": 10,
          "failing": 4,
          "label": "servers"
        }
      }
    },
    {
      "id": "b06",
      "t": 26,
      "type": "handoff",
      "stage": "watch",
      "actor": "monitor",
      "from": "monitor",
      "to": "agent",
      "title": "Pages the ops agent",
      "plain": "The monitor sends an alert: too many failed checks on shop-web.",
      "why": "An alert turns a quiet problem into a person or agent at work."
    },
    {
      "id": "b07",
      "t": 31,
      "type": "look",
      "stage": "rescue",
      "actor": "agent",
      "from": "agent",
      "to": "service",
      "title": "Reads the logs",
      "plain": "The agent reads the logs. Every new server shows the same database error.",
      "why": "The same error everywhere points to the release, not to one bad server.",
      "place": "web"
    },
    {
      "id": "b08",
      "t": 38,
      "type": "think",
      "stage": "rescue",
      "actor": "agent",
      "from": "agent",
      "to": "agent",
      "title": "Cause found",
      "plain": "The new version cannot reach its database. A wrong setting shipped with 2.4.",
      "why": "Knowing the cause tells you whether to fix or to roll back.",
      "place": "rel-new",
      "moment": {
        "type": "found",
        "actor": "agent",
        "target": "rel-new",
        "title": "Cause found",
        "aftermath": "Release 2.4 has a wrong database setting."
      }
    },
    {
      "id": "b09",
      "t": 45,
      "type": "plan",
      "stage": "rescue",
      "actor": "agent",
      "from": "agent",
      "to": "agent",
      "title": "Chooses to roll back",
      "plain": "A fix needs a new build and tests. The safe way back is faster: put 2.3 back.",
      "why": "When users are hurt, restore first and fix later.",
      "place": "rel-old"
    },
    {
      "id": "b10",
      "t": 51,
      "type": "handoff",
      "stage": "rescue",
      "actor": "agent",
      "from": "agent",
      "to": "dev",
      "title": "Tells the team",
      "plain": "The agent tells the developer in chat that it will roll back one release.",
      "why": "A rollback is allowed in advance, so the agent can act at once, and the team still knows.",
      "place": "chat"
    },
    {
      "id": "b11",
      "t": 55,
      "type": "prepare",
      "stage": "rescue",
      "actor": "agent",
      "from": "agent",
      "to": "service",
      "title": "Starts the rollback",
      "plain": "The Ops agent sees errors at 40% and starts the rollback.",
      "why": "Say who acts: the agent, inside the one thing it may do.",
      "place": "console"
    },
    {
      "id": "b12",
      "t": 58,
      "type": "try",
      "stage": "rescue",
      "actor": "agent",
      "from": "agent",
      "to": "service",
      "title": "Rolls back to 2.3",
      "plain": "The agent switches the servers back to version 2.3, one at a time.",
      "why": "The old release worked. Going back is a small, safe step.",
      "place": "rel-old",
      "result": "ok",
      "moment": {
        "type": "rescue",
        "actor": "agent",
        "target": "rel-old",
        "path": [
          "console",
          "web",
          "rel-old"
        ],
        "effect": "service healthy",
        "title": "Rollback saves service",
        "cause": "The agent switched every server back to release 2.3, the last version that worked.",
        "aftermath": "Rollback to 2.3: errors back to zero.",
        "items": {
          "total": 10,
          "failing": 4,
          "label": "servers"
        }
      }
    },
    {
      "id": "b13",
      "t": 66,
      "type": "look",
      "stage": "recover",
      "actor": "monitor",
      "from": "monitor",
      "to": "service",
      "title": "Health checks pass",
      "plain": "Every server answers healthy. The error rate falls to zero.",
      "why": "Check that the fix worked. Do not just assume it did.",
      "place": "web",
      "result": "ok"
    },
    {
      "id": "b14",
      "t": 73,
      "type": "record",
      "stage": "recover",
      "actor": "agent",
      "from": "agent",
      "to": "dev",
      "title": "Writes the report",
      "plain": "The agent writes down what happened, the cause and the fix to make next.",
      "why": "A short report means the same mistake is not repeated.",
      "place": "chat"
    },
    {
      "id": "b15",
      "t": 79,
      "type": "review",
      "stage": "recover",
      "actor": "dev",
      "from": "dev",
      "to": "agent",
      "title": "Reviews the rollback",
      "plain": "The developer reads the report and agrees with the rollback.",
      "why": "A person stays in charge of what happened to the service.",
      "place": "chat"
    },
    {
      "id": "b16",
      "t": 85,
      "type": "done",
      "stage": "recover",
      "actor": "dev",
      "from": "dev",
      "to": "dev",
      "title": "Service is healthy",
      "plain": "The shop runs 2.3 again. Release 2.5 will carry the fix and the missing test.",
      "why": "Done means the service is well, and the next step is known.",
      "place": "web"
    }
  ],
  "outcome": {
    "headline": "Service back to normal in about one minute",
    "result": "ok",
    "next": "Fix the database setting and add a test for it before release 2.5."
  }
};
