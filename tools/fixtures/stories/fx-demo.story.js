window.STORY = {
  "storyFormat": "1.0", "id": "fx-demo", "title": "Test lab: a sign-in page check",
  "goal": "Show that one weak spot in a test web app can be found and proven, safely",
  "duration": 70, "focus": "app",
  "subject": {"kind": "check", "ref": "LAB-0001", "severity": "high"},
  "actors": {
    "lead":   {"name": "Lead agent", "role": "Plans and decides", "kind": "agent", "place": "desk", "color": "#1f5fd6"},
    "helper": {"name": "Helper agent", "role": "Does each step", "kind": "agent", "place": "desk", "color": "#0f766e"},
    "app":    {"name": "Test app", "role": "The system under test", "kind": "system", "place": "app", "color": "#9333ea"}
  },
  "places": {
    "lab":   {"kind": "network", "name": "Lab network", "cidr": "10.20.0.0/24"},
    "desk":  {"kind": "node", "name": "Agent desk", "in": "lab", "ip": "10.20.0.5"},
    "app":   {"kind": "node", "name": "Test web app", "in": "lab", "ip": "10.20.0.9", "port": 8080},
    "login": {"kind": "part", "name": "Sign-in form", "in": "app", "hit": "entry"}
  },
  "links": [{"a": "desk", "b": "app", "label": "web requests, lab only"}],
  "stages": [
    {"id": "scope", "name": "Agree the limits", "t": 0, "what": "Write down what may be touched."},
    {"id": "look", "name": "Look around", "t": 10, "what": "Read what the app shows to anyone."},
    {"id": "test", "name": "Test one idea", "t": 25, "what": "Try one careful step."},
    {"id": "prove", "name": "Prove it", "t": 40, "what": "Show the result with evidence."},
    {"id": "wrap", "name": "Clean up", "t": 55, "what": "Leave the lab as it was."}
  ],
  "beats": [
    {"id": "b01", "t": 0, "type": "scope", "stage": "scope", "actor": "lead", "from": "lead", "to": "lead", "title": "Limits set", "plain": "The lead agent writes down the one app it may test.", "why": "A test needs a clear limit before it starts."},
    {"id": "b02", "t": 4, "type": "plan", "stage": "scope", "actor": "lead", "from": "lead", "to": "helper", "title": "Plan shared", "plain": "The lead agent gives the helper a three-step plan.", "why": "Small steps are easy to check."},
    {"id": "b03", "t": 10, "type": "look", "stage": "look", "actor": "helper", "from": "helper", "to": "app", "place": "app", "title": "Front page read", "plain": "The helper opens the front page and notes the app version.", "why": "Old versions often have known weak spots."},
    {"id": "b04", "t": 16, "type": "probe", "stage": "look", "actor": "helper", "from": "helper", "to": "app", "place": "login", "title": "Sign-in form found", "plain": "The helper finds the sign-in form and its fields.", "why": "The form is where outside input enters the app."},
    {"id": "b05", "t": 25, "type": "think", "stage": "test", "actor": "lead", "from": "lead", "to": "lead", "title": "Idea picked", "plain": "The lead agent picks one safe idea to test.", "why": "One idea at a time keeps the test calm."},
    {"id": "b06", "t": 30, "type": "try", "stage": "test", "actor": "helper", "from": "helper", "to": "app", "place": "login", "title": "Careful try", "plain": "The helper sends one harmless test value to the form.", "why": "A harmless value shows the problem without damage."},
    {"id": "b07", "t": 40, "type": "proof", "stage": "prove", "actor": "helper", "from": "helper", "to": "app", "place": "login", "finding": true, "severity": "high", "title": "Weak spot proven", "plain": "The app accepts the test value it should have refused.", "why": "Proof turns a guess into a fact the team can fix.", "moment": {"type": "climax", "actor": "helper", "target": "login", "path": ["desk", "app", "login"], "effect": "the form took the value", "title": "Weak spot proven", "cause": "One harmless value went through the sign-in form and the app took it.", "aftermath": "The app took a value it should have refused."}},
    {"id": "b08", "t": 48, "type": "record", "stage": "prove", "actor": "lead", "from": "lead", "to": "lead", "title": "Evidence saved", "plain": "The lead agent saves a short note of what happened.", "why": "A fix needs a clear record."},
    {"id": "b09", "t": 55, "type": "cleanup", "stage": "wrap", "actor": "helper", "from": "helper", "to": "app", "title": "Lab tidied", "plain": "The helper removes the test value from the app.", "why": "The lab must look the same as before."},
    {"id": "b10", "t": 62, "type": "done", "stage": "wrap", "actor": "lead", "from": "lead", "to": "lead", "title": "Run ended", "plain": "The lead agent ends the run and reports one finding.", "why": "Done means the record is complete."}
  ],
  "impact": {"entry": "The sign-in form", "path": ["login"], "reach": ["Test web app"], "limit": "Only the test app in the lab."},
  "outcome": {"headline": "One weak spot proven", "result": "ok"}
};
