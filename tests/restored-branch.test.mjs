import assert from "node:assert/strict";
import { test } from "node:test";
import * as calcit from "../js-out/calcit.core.mjs";
import { $assoc } from "../js-out/$runtime.mjs";
import { comp_quaternary } from "../js-out/app.comp.container.mjs";
import { updater } from "../js-out/app.updater.mjs";

const map = calcit._$n__$M_;
const tag = calcit.newTag;
const get = (value, key) => calcit.option_$o_unwrap(calcit.get(value, tag(key)));

const asArray = x => (Array.isArray(x) ? x : x.toArray());
const tagStr = v => (typeof v === "symbol" ? v.description : String(v));

function leaves(tree, componentName) {
  const [node] = tree.fields ?? [];
  if (!node) return [];
  const [value] = node.fields;
  if (node.tag === "component") {
    return leaves(get(value, "tree"), tagStr(get(value, "name")));
  }
  if (componentName === ":comp-leaf") return [value];
  return asArray(get(value, "children")).flatMap(child => leaves(get(child, "node")));
}

test("restored nested leaf renders its saved value and dispatches its own cursor", () => {
  const state = (left, a) => map(tag("left?"), left, tag("right?"), false, tag("a"), a, tag("b"), false);
  const saved = map(tag("states"), map(tag("tree"), map(
    tag("data"), state(false, tag("branch")),
    tag("a"), map(tag("data"), state(true, false)),
  )));
  const restored = calcit.parse_cirru_edn(calcit.format_cirru_edn(saved));
  const branch = store => get(get(store, "states"), "tree");
  const states = $assoc(branch(restored), tag("cursor"), calcit._$L_(tag("tree")));
  const active = leaves(get(comp_quaternary(states), "tree")).filter(
    leaf => calcit.format_cirru_edn(get(leaf, "style")).includes("hsl(200,80%,50%,1)"),
  );
  assert.equal(active.length, 1);

  const actions = [];
  get(get(active[0], "event"), "click")(null, op => actions.push(op));
  assert.equal(actions.length, 1);
  const [action] = actions;
  assert.equal(action.tag, "edit-branch");
  assert.deepEqual(asArray(action.fields[0]).map(tagStr), [":tree", ":a"]);
  assert.equal(action.fields[1].tag, "left");
  assert.equal(action.fields[1].fields[0], false);

  const next = updater(restored, action, "fixture", 0);
  assert.equal(get(get(get(branch(next), "a"), "data"), "left?"), false);
  assert.equal(tagStr(get(get(branch(next), "data"), "a")), ":branch");
});

test("legacy nil branch data defaults while false remains invalid", () => {
  const cursor = calcit._$L_();
  assert.doesNotThrow(() => comp_quaternary(map(tag("cursor"), cursor, tag("data"), null)));
  assert.throws(() => comp_quaternary(map(tag("cursor"), cursor, tag("data"), false)));
});
