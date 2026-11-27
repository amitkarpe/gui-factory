window.STORY = {
  "storyFormat": "1.0", "id": "fx-ops", "title": "Give the demo web service more memory in DEV",
  "goal": "Raise the memory safely, with a person's yes and a way back",
  "duration": 40, "startedAt": "2026-11-27T10:00:00+08:00", "focus": "web",
  "subject": {"kind": "change", "ref": "CHG-0001", "severity": "low"},
  "actors": {
    "agent":    {"name": "Ops agent", "role": "Checks, plans and applies", "kind": "agent", "place": "console"},
    "approver": {"name": "Ops engineer", "role": "Says yes or no", "kind": "person", "place": "chat"},
    "service":  {"name": "demo-web", "role": "The service being changed", "kind": "system", "place": "web"}
  },
  "places": {
    "tools":   {"kind": "area", "name": "Team tools"},
    "dev":     {"kind": "network", "name": "DEV account"},
    "chat":    {"kind": "node", "name": "Team chat", "in": "tools"},
    "console": {"kind": "node", "name": "Ops console", "in": "tools"},
    "web":     {"kind": "node", "name": "demo-web", "in": "dev"},
    "task":    {"kind": "part", "name": "Task definition", "in": "web", "hit": "entry"}
  },
  "links": [{"a": "console", "b": "chat", "label": "asks for approval"}, {"a": "console", "b": "web", "label": "read and update, DEV only"}],
  "stages": [
    {"id": "check", "name": "Check", "t": 0, "what": "Look first, then plan."},
    {"id": "approve", "name": "Approve", "t": 10, "what": "A person says yes or no."},
    {"id": "change", "name": "Change", "t": 20, "what": "Apply, then prove it worked."}
  ],
  "beats": [
    {"id": "b1", "t": 0, "type": "look", "stage": "check", "actor": "agent", "from": "agent", "to": "service", "place": "task", "title": "Reads the current setting", "plain": "The agent reads how much memory the service has now.", "why": "Know the starting point, so you can go back."},
    {"id": "b2", "t": 10, "type": "handoff", "stage": "approve", "actor": "agent", "from": "agent", "to": "approver", "result": "wait", "title": "Asks for a yes", "plain": "The agent shows the old value, the new value and the way back.", "why": "A person decides before anything changes."},
    {"id": "b3", "t": 15, "type": "scope", "stage": "approve", "actor": "approver", "from": "approver", "to": "agent", "result": "ok", "title": "Approved", "plain": "The engineer says yes for DEV only.", "why": "The yes sets the limit of the change."},
    {"id": "b4", "t": 20, "type": "try", "stage": "change", "actor": "agent", "from": "agent", "to": "service", "place": "task", "result": "ok", "title": "Applies the change", "plain": "The agent sets the new memory value. Tasks restart one at a time.", "why": "A rolling restart keeps the service up."},
    {"id": "b5", "t": 30, "type": "proof", "stage": "change", "actor": "agent", "from": "agent", "to": "service", "result": "ok", "title": "Healthy", "plain": "All tasks are healthy with the new value.", "why": "Done means a real readback."}
  ],
  "impact": {"entry": "The task definition", "path": ["task"], "reach": ["demo-web in DEV"], "limit": "No other service and nothing in PROD.", "undo": "Apply the previous task definition again."},
  "outcome": {"headline": "Change applied and healthy", "result": "ok"}
};
