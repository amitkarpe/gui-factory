// Types for the shared blocks (tsconfig maps every /blocks/* import here). The code loads at run time
// from the repo root (/blocks/...) and is never bundled into dist/.
export function loadStory(path?: string): Promise<any>;
export function storyPathFrom(search: string): string;
export function stateAt(story: any, t: number): { t: number; beatId: string | null; stage: string; now: string; beat: any; index: number; stageIndex: number; stageName: string; requests: number; findings: number; finding: any; ended: boolean };
export function totals(story: any): { beats: number; stages: number; requests: number; findings: number; duration: number; result: string | null; hasFinding: boolean; hasDone: boolean };
export function createPlayer(story: any, opts?: { speed?: number; mode?: string }): any;
export function mountControls(root: HTMLElement, p: any, opts?: { keys?: boolean }): { bar: HTMLElement; range: HTMLInputElement };
export function prefersCalm(): boolean;
export function exposeLens(p: any, o: { onDepth: (n: number) => void; onCalm: (on: boolean) => void; labels?: () => any[]; depth?: number; calm?: boolean }): { depth: number; calmOn: boolean; setDepth(n: number): void; setCalm(on: boolean): void };
export function holdSeconds(story: any, beat: any): number;
export function momentAt(story: any, t: number): { type: "climax" | "found" | "rescue"; hot: boolean; cause: string; beat: any; index: number; phase: "anticipation" | "impact" | "reveal" | "aftermath"; p: number; k: number; actor: string; target: string; path: string[]; effect: string | null; title: string; aftermath: string | null; focus: string[]; items: { total: number; failing: number; label: string } | null; failingNow: number | null; titleOn: boolean | null } | null;
export function itemsAt(story: any, t: number): { total: number; failing: number; label: string } | null;
export function pulsesAt(story: any, t: number): { beat: any; index: number; from: string; to: string; place: string | null; p: number }[];
export const MOMENT: { slow: number; before: number; after: number; freeze: number; aftermath: number; ramp: number };
export const FOUND: { impact: number; reveal: number };
export const PULSE: number;
export const RESCUE: { impact: number; reveal: number };
export const ITEMS: { fixedBy: number };
