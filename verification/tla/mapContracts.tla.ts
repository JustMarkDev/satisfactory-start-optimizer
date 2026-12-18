import {
  distanceMeters,
  effectiveNodeYield,
  hasOptimizationObjective,
  nearbyWeightedNodes,
  nodeInspectionKey,
  nonZeroWeights,
  parsePurityMultiplier,
  purityLabel,
  resourceMeta,
} from "../../src/mapContracts.js";

type Mode = "purity" | "weights" | "query";

type PurityToken =
  | "RP_Pure"
  | "rp_pure"
  | "pure"
  | "PURE"
  | "RP_Impure"
  | "RP_Inpure"
  | "rp_impure"
  | "rp_inpure"
  | "impure"
  | "inpure"
  | "RP_Normal"
  | "normal"
  | "unknown";

type ForcedCode =
  | "none"
  | "zero"
  | "half"
  | "justBelowImpure"
  | "impureCutoff"
  | "normal"
  | "pureCutoff"
  | "justAbovePure"
  | "pure";

type Weight = -1 | 0 | 1;

type Resource = "iron" | "copper" | "gaspillar";

type WeightMap = { iron: Weight; copper: Weight; gaspillar: Weight };

type Sigma = 0 | 50 | 100 | 150;

type LimitCode = "zero" | "one" | "eight" | "inf";

type YieldNode = { purity?: PurityToken; purityMultiplier?: number };

type ModelNode = {
  resource_type: string;
  x: number;
  y: number;
  z?: number;
  purity?: string;
  purityMultiplier?: number;
  obstructed?: boolean;
};

type Row = {
  key: string;
  id: string;
  resourceId: string;
  name: string;
  color: string;
  category: string;
  distance: number;
  purity: string;
  yield: number;
  obstructed: boolean;
  contribution: number;
};

let mode: Mode = "weights";
let token: PurityToken = "RP_Normal";
let forced: ForcedCode = "none";
let weights: WeightMap = { iron: 1, copper: 0, gaspillar: -1 };
let sigma: Sigma = 100;
let limitCode: LimitCode = "eight";

export const workOnPurity = () => {
  mode = "purity";
  weights = { iron: 1, copper: 0, gaspillar: -1 };
  sigma = 100;
  limitCode = "eight";
};

export const workOnWeights = () => {
  mode = "weights";
  token = "RP_Normal";
  forced = "none";
  sigma = 100;
  limitCode = "eight";
};

export const workOnQuery = () => {
  mode = "query";
  token = "RP_Normal";
  forced = "none";
};

export const pickToken = (next: PurityToken) => {
  if (mode !== "purity") return;
  token = next;
};

export const pickForced = (next: ForcedCode) => {
  if (mode !== "purity") return;
  forced = next;
};

export const pickWeight = (resource: Resource, value: Weight) => {
  if (mode === "purity") return;
  weights[resource] = value;
};

export const pickSigma = (next: Sigma) => {
  if (mode !== "query") return;
  sigma = next;
};

export const pickLimit = (next: LimitCode) => {
  if (mode !== "query") return;
  limitCode = next;
};

const forcedValue = (code: ForcedCode) => {
  if (code === "zero") return 0;
  if (code === "half") return 0.5;
  if (code === "justBelowImpure") return 0.79;
  if (code === "impureCutoff") return 0.8;
  if (code === "normal") return 1;
  if (code === "pureCutoff") return 1.5;
  if (code === "justAbovePure") return 1.51;
  if (code === "pure") return 2;
  return Number.NaN;
};

const purityCode = (purity: PurityToken) => {
  if (purity === "RP_Pure" || purity === "rp_pure" || purity === "pure" || purity === "PURE") {
    return "pure";
  }
  if (
    purity === "RP_Impure" ||
    purity === "RP_Inpure" ||
    purity === "rp_impure" ||
    purity === "rp_inpure" ||
    purity === "impure" ||
    purity === "inpure"
  ) {
    return "impure";
  }
  return "normal";
};

const expectedPurity = (purity: PurityToken) => {
  const kind = purityCode(purity);
  if (kind === "pure") return 2;
  if (kind === "impure") return 0.5;
  return 1;
};

const yieldNode = (purity: PurityToken, code: ForcedCode): YieldNode =>
  code === "none" ? { purity } : { purity, purityMultiplier: forcedValue(code) };

const expectedLabel = (purity: PurityToken, code: ForcedCode) => {
  if (code === "none") {
    const kind = purityCode(purity);
    if (kind === "pure") return "Pure";
    if (kind === "impure") return "Impure";
    return "Normal";
  }
  if (code === "zero" || code === "half" || code === "justBelowImpure") return "Impure";
  if (code === "justAbovePure" || code === "pure") return "Pure";
  return "Normal";
};

export const purityMultiplierMapping = () => parsePurityMultiplier(token) === expectedPurity(token);

export const effectiveYieldMatchesOverride = () => {
  const value = effectiveNodeYield(yieldNode(token, forced));
  const expected = forced === "none" ? expectedPurity(token) : forcedValue(forced);
  return value === expected;
};

export const effectiveYieldNonNegative = () => {
  const value = effectiveNodeYield(yieldNode(token, forced));
  return value >= 0 && (forced !== "none" || value === 0.5 || value === 1 || value === 2);
};

export const effectiveYieldScalesWithPurity = () =>
  effectiveNodeYield({ purity: "RP_Pure" }) === 2 &&
  effectiveNodeYield({ purity: "RP_Normal" }) === 1 &&
  effectiveNodeYield({ purity: "RP_Impure" }) === 0.5 &&
  effectiveNodeYield({ purity: "RP_Pure" }) > effectiveNodeYield({ purity: "RP_Normal" }) &&
  effectiveNodeYield({ purity: "RP_Normal" }) > effectiveNodeYield({ purity: "RP_Impure" });

export const purityLabelMapping = () =>
  purityLabel(yieldNode(token, forced)) === expectedLabel(token, forced);

export const purityLabelIsKnown = () => {
  const label = purityLabel(yieldNode(token, forced));
  return label === "Pure" || label === "Normal" || label === "Impure";
};

const weightKeys = (map: WeightMap) => {
  const keys: string[] = [];
  if (map.iron !== 0) keys.push("iron");
  if (map.copper !== 0) keys.push("copper");
  if (map.gaspillar !== 0) keys.push("gaspillar");
  return keys;
};

export const zeroWeightsDroppedAndNonZeroPreserved = () => {
  const filtered = nonZeroWeights(weights);
  const keys = Object.keys(filtered);
  const expected = weightKeys(weights);
  return (
    keys.length === expected.length &&
    expected.every((key: string) => keys.includes(key)) &&
    (filtered.iron === undefined || filtered.iron === weights.iron) &&
    (filtered.copper === undefined || filtered.copper === weights.copper) &&
    (filtered.gaspillar === undefined || filtered.gaspillar === weights.gaspillar) &&
    keys.every((key: string) => filtered[key] !== 0)
  );
};

export const objectiveTruthTable = () => {
  const anyNonZero = weights.iron !== 0 || weights.copper !== 0 || weights.gaspillar !== 0;
  return (
    hasOptimizationObjective(weights) === anyNonZero &&
    hasOptimizationObjective(nonZeroWeights(weights)) === anyNonZero &&
    hasOptimizationObjective({ iron: 0, copper: 0, gaspillar: 0 }) === false &&
    hasOptimizationObjective({ iron: 0, copper: 0, gaspillar: -1 }) === true &&
    hasOptimizationObjective({ iron: 0, copper: 1, gaspillar: 0 }) === true &&
    hasOptimizationObjective({ iron: -1, copper: 0, gaspillar: 0 }) === true
  );
};

const origin = () => ({ x: 0, y: 0 });

const rawNodes = (): ModelNode[] => [
  { resource_type: "iron", x: 0, y: 0, purity: "pure", purityMultiplier: 2, obstructed: false },
  {
    resource_type: "iron",
    x: 3000,
    y: 4000,
    purity: "normal",
    purityMultiplier: 1,
    obstructed: true,
  },
  { resource_type: "iron", x: -6000, y: 8000, purity: "impure", obstructed: false },
  { resource_type: "copper", x: 0, y: 5000, purity: "RP_Pure", obstructed: false },
  { resource_type: "copper", x: 0, y: -10000, purity: "RP_Inpure", obstructed: false },
  { resource_type: "copper", x: 9000, y: 12000, z: 250, purityMultiplier: 1, obstructed: false },
  { resource_type: "copper", x: 9000, y: 12000, z: 500, purityMultiplier: 2, obstructed: true },
  { resource_type: "gaspillar", x: 0, y: 0, purityMultiplier: 1, obstructed: false },
  { resource_type: "gaspillar", x: 6000, y: 8000, purity: "RP_Pure", obstructed: false },
  { resource_type: "caterium", x: 0, y: 0, purity: "RP_Pure", obstructed: false },
];

const expectedDistance = (key: string) => {
  if (key === "iron:0:0:") return 0;
  if (key === "iron:3000:4000:") return 50;
  if (key === "iron:-6000:8000:") return 100;
  if (key === "copper:0:5000:") return 50;
  if (key === "copper:0:-10000:") return 100;
  if (key === "copper:9000:12000:250") return 150;
  if (key === "copper:9000:12000:500") return 150;
  if (key === "gaspillar:0:0:") return 0;
  if (key === "gaspillar:6000:8000:") return 100;
  return 0;
};

export const fixtureDistancesMatchGeometry = () =>
  rawNodes().every(
    (node: ModelNode) =>
      distanceMeters(node, origin()) === expectedDistance(nodeInspectionKey(node)),
  );

const limitValue = (code: LimitCode) => {
  if (code === "zero") return 0;
  if (code === "one") return 1;
  if (code === "eight") return 8;
  return Number.POSITIVE_INFINITY;
};

const weightFor = (map: WeightMap, resourceId: string) => {
  if (resourceId === "iron") return map.iron;
  if (resourceId === "copper") return map.copper;
  if (resourceId === "gaspillar") return map.gaspillar;
  return 0;
};

const queryRows = (): Row[] =>
  nearbyWeightedNodes(rawNodes(), origin(), weights, sigma, limitValue(limitCode)) as Row[];

export const nearbyRowsStayWithinRadiusAndWeights = () => {
  if (mode !== "query") return true;
  const rows = queryRows();
  return rows.every(
    (row: Row) =>
      row.distance >= 0 &&
      row.distance <= sigma &&
      weightFor(weights, row.id) !== 0 &&
      row.resourceId === row.id,
  );
};

const rowMatchesNode = (row: Row, node: ModelNode) =>
  row.key === nodeInspectionKey(node) &&
  row.id === node.resource_type &&
  row.resourceId === node.resource_type &&
  row.name === resourceMeta(node.resource_type).name &&
  row.color === resourceMeta(node.resource_type).color &&
  row.category === resourceMeta(node.resource_type).category &&
  row.purity === purityLabel(node) &&
  row.yield === effectiveNodeYield(node) &&
  row.contribution === weightFor(weights, node.resource_type) * effectiveNodeYield(node) &&
  row.obstructed === Boolean(node.obstructed) &&
  row.distance === expectedDistance(nodeInspectionKey(node));

export const nearbyRowsMatchFixture = () => {
  if (mode !== "query") return true;
  const nodes = rawNodes();
  const rows = queryRows();
  return rows.every((row: Row) => nodes.some((node: ModelNode) => rowMatchesNode(row, node)));
};

const rowRankCompare = (a: Row, b: Row) => {
  if (a.contribution !== b.contribution) return b.contribution - a.contribution;
  if (a.distance !== b.distance) return a.distance - b.distance;
  return a.id.localeCompare(b.id);
};

const nodeQualifies = (map: WeightMap, node: ModelNode, radius: number) =>
  weightFor(map, node.resource_type) !== 0 && expectedDistance(nodeInspectionKey(node)) <= radius;

const rowOutranksNode = (row: Row, map: WeightMap, node: ModelNode) => {
  const contribution = weightFor(map, node.resource_type) * effectiveNodeYield(node);
  if (row.contribution !== contribution) return row.contribution > contribution;
  const distance = expectedDistance(nodeInspectionKey(node));
  if (row.distance !== distance) return row.distance < distance;
  return row.id.localeCompare(node.resource_type) < 0;
};

export const nearbyRowsSortedCompleteAndTopLimited = () => {
  if (mode !== "query") return true;
  const limit = limitValue(limitCode);
  const nodes = rawNodes();
  const rows = queryRows();
  const qualified = nodes.filter((node: ModelNode) => nodeQualifies(weights, node, sigma));
  const expectedLength = limit <= qualified.length ? limit : qualified.length;
  const sorted = rows.every(
    (row: Row, index: number) => index === 0 || rowRankCompare(rows[index - 1], row) <= 0,
  );
  const uniqueKeys = rows.every(
    (row: Row, index: number) =>
      !rows.slice(0, index).some((previous: Row) => previous.key === row.key),
  );
  const topSelection =
    rows.length === 0 ||
    qualified.every(
      (node: ModelNode) =>
        rows.some((row: Row) => row.key === nodeInspectionKey(node)) ||
        rowOutranksNode(rows[rows.length - 1], weights, node),
    );
  return rows.length === expectedLength && sorted && uniqueKeys && topSelection;
};

const nonZeroWeightedWithinHundred = () =>
  rawNodes().filter(
    (node: ModelNode) =>
      weightFor(weights, node.resource_type) !== 0 &&
      expectedDistance(nodeInspectionKey(node)) <= 100,
  ).length;

export const nearbyGuardsHold = () => {
  if (mode !== "query") return true;
  return (
    nearbyWeightedNodes(rawNodes(), origin(), weights, -1, 8).length === 0 &&
    nearbyWeightedNodes(rawNodes(), origin(), weights, 100, 0).length === 0 &&
    nearbyWeightedNodes([], origin(), weights, 100, 8).length === 0 &&
    nearbyWeightedNodes(rawNodes(), origin(), {}, 100, 8).length === 0 &&
    nearbyWeightedNodes(rawNodes(), origin(), weights, 100, Number.POSITIVE_INFINITY).length ===
      nonZeroWeightedWithinHundred()
  );
};
