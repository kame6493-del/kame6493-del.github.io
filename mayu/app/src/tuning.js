// 揺れ止めの強さ。tests/analyze.mjs --sweep と tests/flow_check.py で決めた値(notes/measure.md に根拠)。
export const FILTER_OPTS = { minCutoff: 1.2, beta: 12, dCutoff: 1.0 };
