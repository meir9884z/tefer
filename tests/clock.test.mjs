import test from "node:test"; import assert from "node:assert/strict";
import { clockTime } from "../js/recorder.js";
test("שעון ההקלטה מראה שניות, ומעל שעה גם שעות", () => { assert.equal(clockTime(0), "0:00"); assert.equal(clockTime(42e3), "0:42"); assert.equal(clockTime(725e3), "12:05"); assert.equal(clockTime(3725e3), "1:02:05"); });
