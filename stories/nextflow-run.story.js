window.STORY = {
  "storyFormat": "1.0",
  "id": "nextflow-run",
  "title": "One Nextflow run in an offline lab",
  "goal": "Run a three-step pipeline with no internet and keep the results",
  "duration": 50,
  "focus": "worker",
  "subject": {
    "kind": "pipeline",
    "ref": "RUN-0001",
    "label": "Nextflow run",
    "severity": "low"
  },
  "actors": {
    "head": {
      "name": "Nextflow head job",
      "role": "Plans and schedules the steps",
      "kind": "agent",
      "place": "headnode",
      "color": "#2563eb"
    },
    "worker": {
      "name": "Worker node",
      "role": "Runs each step in a container",
      "kind": "system",
      "place": "worker",
      "color": "#9333ea"
    },
    "registry": {
      "name": "Image registry",
      "role": "Holds the container images",
      "kind": "system",
      "place": "registry",
      "color": "#ea580c"
    },
    "store": {
      "name": "Data store",
      "role": "Holds input and results",
      "kind": "system",
      "place": "store",
      "color": "#16a34a"
    }
  },
  "places": {
    "lab": {
      "kind": "area",
      "name": "Offline lab"
    },
    "net": {
      "kind": "network",
      "name": "Lab network",
      "in": "lab",
      "cidr": "10.30.0.0/16",
      "about": "No route to the internet."
    },
    "headnode": {
      "kind": "node",
      "name": "Head node",
      "in": "net",
      "ip": "10.30.0.10",
      "service": "Nextflow"
    },
    "registry": {
      "kind": "node",
      "name": "Image registry",
      "in": "net",
      "ip": "10.30.0.5",
      "port": 5000,
      "service": "container registry"
    },
    "store": {
      "kind": "node",
      "name": "Data store",
      "in": "net",
      "ip": "10.30.0.20",
      "service": "shared disk"
    },
    "worker": {
      "kind": "node",
      "name": "Worker node",
      "in": "net",
      "ip": "10.30.0.31",
      "service": "container runtime",
      "about": "Runs one container per step."
    },
    "fastqc": {
      "kind": "part",
      "name": "FASTQC",
      "in": "worker",
      "hit": "entry",
      "about": "Checks read quality."
    },
    "align": {
      "kind": "part",
      "name": "ALIGN",
      "in": "worker",
      "hit": "path",
      "about": "Maps reads to the reference. Needs the most memory."
    },
    "report": {
      "kind": "part",
      "name": "REPORT",
      "in": "worker",
      "hit": "path",
      "about": "Builds the summary page."
    }
  },
  "links": [
    {
      "a": "headnode",
      "b": "worker",
      "label": "submits steps"
    },
    {
      "a": "worker",
      "b": "registry",
      "label": "pulls image"
    },
    {
      "a": "worker",
      "b": "store",
      "label": "reads input, writes results"
    }
  ],
  "stages": [
    {
      "id": "prepare",
      "name": "Prepare",
      "t": 0,
      "what": "Start, pull the image, stage the input."
    },
    {
      "id": "run",
      "name": "Run",
      "t": 12,
      "what": "Three steps, one retry."
    },
    {
      "id": "publish",
      "name": "Publish",
      "t": 40,
      "what": "Copy results out and finish."
    }
  ],
  "beats": [
    {
      "id": "b01",
      "t": 0,
      "type": "start",
      "stage": "prepare",
      "actor": "head",
      "from": "head",
      "to": "head",
      "title": "Starts the run",
      "plain": "Nextflow reads the pipeline and plans three steps.",
      "why": "The plan shows what will run before anything does."
    },
    {
      "id": "b02",
      "t": 5,
      "type": "prepare",
      "stage": "prepare",
      "actor": "worker",
      "from": "worker",
      "to": "registry",
      "place": "worker",
      "result": "ok",
      "title": "Pulls the container image",
      "plain": "The worker pulls the image from the lab registry, not the internet.",
      "why": "An offline lab must hold every image it needs."
    },
    {
      "id": "b03",
      "t": 9,
      "type": "look",
      "stage": "prepare",
      "actor": "worker",
      "from": "worker",
      "to": "store",
      "result": "ok",
      "title": "Stages the input",
      "plain": "The worker copies the sample files from the data store.",
      "why": "Steps read local files, so they run fast."
    },
    {
      "id": "b04",
      "t": 12,
      "type": "try",
      "stage": "run",
      "actor": "worker",
      "from": "head",
      "to": "worker",
      "place": "fastqc",
      "result": "ok",
      "title": "Step 1: FASTQC",
      "plain": "The worker checks the quality of the reads.",
      "why": "Bad reads should stop the run early."
    },
    {
      "id": "b05",
      "t": 20,
      "type": "try",
      "stage": "run",
      "actor": "worker",
      "from": "head",
      "to": "worker",
      "place": "align",
      "result": "fail",
      "title": "Step 2: ALIGN fails",
      "plain": "ALIGN runs out of memory and exits with code 137.",
      "why": "A failed step does not end the run. Nextflow can retry it.",
      "moment": {
        "type": "found",
        "actor": "worker",
        "target": "align",
        "title": "Out of memory",
        "aftermath": "ALIGN ran out of memory, but one failed step did not stop the run."
      }
    },
    {
      "id": "b06",
      "t": 27,
      "type": "try",
      "stage": "run",
      "actor": "worker",
      "from": "head",
      "to": "worker",
      "place": "align",
      "result": "ok",
      "title": "Step 2: ALIGN retry",
      "plain": "Nextflow retries ALIGN once with double the memory. It passes.",
      "why": "One retry with more memory fixes a common failure.",
      "moment": {
        "type": "climax",
        "actor": "head",
        "target": "align",
        "path": [
          "headnode",
          "worker",
          "align"
        ],
        "effect": "it passed",
        "title": "Retry passes",
        "aftermath": "Nextflow retried the failed step with more memory, and it passed."
      }
    },
    {
      "id": "b07",
      "t": 34,
      "type": "try",
      "stage": "run",
      "actor": "worker",
      "from": "head",
      "to": "worker",
      "place": "report",
      "result": "ok",
      "title": "Step 3: REPORT",
      "plain": "The worker builds the summary page from the ALIGN output.",
      "why": "The last step turns raw output into something to read."
    },
    {
      "id": "b08",
      "t": 40,
      "type": "record",
      "stage": "publish",
      "actor": "worker",
      "from": "worker",
      "to": "store",
      "result": "ok",
      "title": "Publishes the results",
      "plain": "The worker copies the results to the data store.",
      "why": "Results outside the work folder survive a cleanup."
    },
    {
      "id": "b09",
      "t": 46,
      "type": "done",
      "stage": "publish",
      "actor": "head",
      "from": "head",
      "to": "head",
      "result": "ok",
      "title": "Run finished",
      "plain": "All three steps passed. The run took one retry.",
      "why": "Say how the run ended, so the next person knows."
    }
  ],
  "outcome": {
    "headline": "Run finished with one retry",
    "result": "ok",
    "next": "Read the summary page in the data store."
  }
};
