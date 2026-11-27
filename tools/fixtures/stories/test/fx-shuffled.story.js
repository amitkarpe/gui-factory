window.STORY = {
  "storyFormat": "1.0", "id": "fx-shuffled", "title": "Mirror run: a sign-in page check",
  "goal": "Mirror run: a shifted copy with other names and times",
  "duration": 105, "focus": "svc",
  "subject": {"kind": "check", "ref": "LAB-0002", "severity": "high"},
  "actors": {
    "boss":  {"name": "Mirror planner", "role": "Mirror: plans", "kind": "agent", "place": "bench", "color": "#1f5fd6"},
    "hand":  {"name": "Mirror doer", "role": "Mirror: acts", "kind": "agent", "place": "bench", "color": "#0f766e"},
    "svc":   {"name": "Mirror app", "role": "Mirror: under test", "kind": "system", "place": "svc", "color": "#9333ea"},
    "watch": {"name": "Mirror observer", "role": "Mirror: watches", "kind": "person", "place": "bench", "color": "#b45309"}
  },
  "places": {
    "net":   {"kind": "network", "name": "Mirror network", "cidr": "10.30.0.0/24"},
    "bench": {"kind": "node", "name": "Mirror bench", "in": "net"},
    "svc":   {"kind": "node", "name": "Mirror service", "in": "net"},
    "gate1": {"kind": "part", "name": "Mirror entry box", "in": "svc", "hit": "entry"}
  },
  "links": [{"a": "bench", "b": "svc", "label": "Mirror: lab traffic"}],
  "stages": [
    {"id": "s1", "name": "Mirror limits", "t": 0, "what": "Mirror: write the limits."},
    {"id": "s2", "name": "Mirror survey", "t": 15, "what": "Mirror: read the surface."},
    {"id": "s3", "name": "Mirror attempt", "t": 37.5, "what": "Mirror: one careful step."},
    {"id": "s4", "name": "Mirror evidence", "t": 60, "what": "Mirror: show it."},
    {"id": "s5", "name": "Mirror tidy", "t": 82.5, "what": "Mirror: leave it clean."},
    {"id": "s6", "name": "Mirror report", "t": 96, "what": "Mirror: tell the observer."}
  ],
  "beats": [
    {"id": "m1", "t": 0, "type": "scope", "stage": "s1", "actor": "boss", "from": "boss", "to": "boss", "title": "Mirror limits set", "plain": "Mirror: the planner writes the single allowed target.", "why": "Mirror: limits come first."},
    {"id": "m2", "t": 6, "type": "plan", "stage": "s1", "actor": "boss", "from": "boss", "to": "hand", "title": "Mirror plan", "plain": "Mirror: the planner hands over three steps.", "why": "Mirror: small steps."},
    {"id": "m3", "t": 15, "type": "look", "stage": "s2", "actor": "hand", "from": "hand", "to": "svc", "place": "svc", "title": "Mirror read", "plain": "Mirror: the doer reads the public page.", "why": "Mirror: versions matter."},
    {"id": "m4", "t": 24, "type": "probe", "stage": "s2", "actor": "hand", "from": "hand", "to": "svc", "place": "gate1", "title": "Mirror entry found", "plain": "Mirror: the doer finds the entry box.", "why": "Mirror: input enters here."},
    {"id": "m5", "t": 37.5, "type": "think", "stage": "s3", "actor": "boss", "from": "boss", "to": "boss", "title": "Mirror idea", "plain": "Mirror: the planner picks one idea.", "why": "Mirror: one idea at a time."},
    {"id": "m6", "t": 45, "type": "try", "stage": "s3", "actor": "hand", "from": "hand", "to": "svc", "place": "gate1", "title": "Mirror try", "plain": "Mirror: the doer sends one harmless value.", "why": "Mirror: harmless by design."},
    {"id": "m7", "t": 60, "type": "proof", "stage": "s4", "actor": "hand", "from": "hand", "to": "svc", "place": "gate1", "finding": true, "severity": "high", "title": "Mirror proof", "plain": "Mirror: the service takes a value it should refuse.", "why": "Mirror: proof makes it a fact."},
    {"id": "m8", "t": 72, "type": "record", "stage": "s4", "actor": "boss", "from": "boss", "to": "boss", "title": "Mirror note", "plain": "Mirror: the planner keeps a short note.", "why": "Mirror: a fix needs a record."},
    {"id": "m9", "t": 82.5, "type": "cleanup", "stage": "s5", "actor": "hand", "from": "hand", "to": "svc", "title": "Mirror tidy", "plain": "Mirror: the doer removes the test value.", "why": "Mirror: leave no trace."},
    {"id": "m10", "t": 96, "type": "handoff", "stage": "s6", "actor": "boss", "from": "boss", "to": "watch", "title": "Mirror told", "plain": "Mirror: the planner tells the observer.", "why": "Mirror: a person hears the result."},
    {"id": "m11", "t": 99, "type": "done", "stage": "s6", "actor": "boss", "from": "boss", "to": "boss", "title": "Mirror end", "plain": "Mirror: the planner ends the run.", "why": "Mirror: the record is complete."}
  ],
  "outcome": {"headline": "Mirror: one weak spot", "result": "ok"}
};
