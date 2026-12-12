// Templates: list_templates, get_template, and render_template.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { requestsTo, startHarness } from "./helpers.mjs";

const TEMPLATES_PATH = "/api/v1/templates";

describe("templates tools (no API key)", () => {
  let anon;
  before(async () => {
    anon = await startHarness({ key: "" });
  });
  after(async () => anon.close());

  it("list_templates succeeds without an API key and omits Authorization header", async () => {
    anon.api.requests.length = 0;
    const r = await anon.call("list_templates", {});
    assert.equal(r.isError, false, r.text);
    assert.match(r.text, /Templates \(5\):/);
    assert.match(r.text, /arr-bridge-waterfall/);
    assert.match(r.text, /cohort-ndr-heatmap/);
    assert.match(r.text, /pipeline-funnel-flow/);
    assert.match(r.text, /weekly-kpi-scorecard/);
    assert.match(r.text, /account-health-matrix/);
    assert.doesNotMatch(r.text, /tpl_custom_1/);

    const req = requestsTo(anon.api, TEMPLATES_PATH)[0];
    assert.equal(req.method, "GET");
    assert.equal(req.authorization, "");
  });

  it("get_template succeeds without an API key for built-in and Executive templates", async () => {
    anon.api.requests.length = 0;
    const r = await anon.call("get_template", { templateId: "account-health-matrix" });
    assert.equal(r.isError, false, r.text);
    assert.match(r.text, /Template: account-health-matrix - Account Health Quadrant/);
    assert.match(r.text, /"mode": "quadrant-matrix"/);
    assert.match(r.text, /"xCutoff"/);
    assert.match(r.text, /"yCutoff"/);

    const req = requestsTo(anon.api, `${TEMPLATES_PATH}/account-health-matrix`)[0];
    assert.equal(req.method, "GET");
    assert.equal(req.authorization, "");
  });

  it("get_template surfaces backend 401 for a private custom template when unauthenticated", async () => {
    anon.api.requests.length = 0;
    const r = await anon.call("get_template", { templateId: "tpl_custom_1" });
    assert.equal(r.isError, true);
    assert.match(r.text, /Chart-Output 401 authentication_required/);
    assert.equal(requestsTo(anon.api, `${TEMPLATES_PATH}/tpl_custom_1`).length, 1);
  });

  it("render_template still requires an API key before calling the backend", async () => {
    anon.api.requests.length = 0;
    const r = await anon.call("render_template", { templateId: "arr-bridge-waterfall" });
    assert.equal(r.isError, true);
    assert.match(r.text, /401 authentication_required: no API key was provided/);
    assert.equal(requestsTo(anon.api, `${TEMPLATES_PATH}/arr-bridge-waterfall/render`).length, 0);
  });
});

describe("templates tools (Free key)", () => {
  let h;
  before(async () => {
    h = await startHarness();
  });
  after(async () => h.close());

  it("template tool descriptions and server instructions document all 4 Executive SVG templates with zero em dashes", async () => {
    const { tools } = await h.client.listTools();
    const templateTools = tools.filter((t) =>
      ["list_templates", "get_template", "render_template"].includes(t.name)
    );
    assert.equal(templateTools.length, 3);
    const instructions = h.client.getInstructions() ?? "";
    const combined = [
      ...templateTools.map((t) => `${t.name}\n${t.description}\n${JSON.stringify(t.inputSchema)}`),
      instructions,
    ].join("\n");

    assert.doesNotMatch(combined, /—/, "updated template copy and instructions must not contain em dashes");
    for (const token of [
      "weekly-kpi-scorecard",
      "tiles",
      "cohort-ndr-heatmap",
      "cohorts",
      "averageRow",
      "pipeline-funnel-flow",
      "stages",
      "account-health-matrix",
      "points",
      "xCutoff",
      "yCutoff",
      "returnUrl: true",
    ]) {
      assert.match(combined, new RegExp(token), `expected ${token} to be documented`);
    }
  });

  it("list_templates returns built-in and custom templates with engine, tier and slot summaries", async () => {
    h.api.requests.length = 0;
    const r = await h.call("list_templates", {});
    assert.equal(r.isError, false, r.text);
    assert.match(r.text, /Templates \(6\):/);
    assert.match(r.text, /arr-bridge-waterfall \| ARR Bridge Waterfall \| Executive \| chartjs \(free\)/);
    assert.match(r.text, /Slots: series\[bridge\]; annotations\[target\]/);
    assert.match(r.text, /cohort-ndr-heatmap \| Cohort NDR Heatmap \| Retention \| svg \(pro\)/);
    assert.match(r.text, /Slots: cohort-heatmap structured slots \[cohorts, averageRow\]/);
    assert.match(r.text, /pipeline-funnel-flow \| Pipeline Funnel Flow \| Sales \| svg \(pro\)/);
    assert.match(r.text, /Slots: pipeline-funnel structured slots \[stages\]/);
    assert.match(r.text, /weekly-kpi-scorecard \| Weekly KPI Scorecard \| Executive \| svg \(pro\)/);
    assert.match(r.text, /Slots: kpi-scorecard structured slots \[tiles\]/);
    assert.match(r.text, /account-health-matrix \| Account Health Quadrant \| Retention \| svg \(pro\)/);
    assert.match(r.text, /Slots: quadrant-matrix structured slots \[points, xCutoff, yCutoff\]/);
    assert.match(r.text, /tpl_custom_1 \| Board Revenue Tracker \| Custom \| chartjs \(free\)/);
    assert.match(r.text, /Slots: series\[actual, plan\]/);

    const req = requestsTo(h.api, TEMPLATES_PATH)[0];
    assert.equal(req.method, "GET");
    assert.equal(req.authorization, "Bearer pk_test_dummy");
  });

  it("list_templates filters by category and engine", async () => {
    const byCategory = await h.call("list_templates", { category: "executive" });
    assert.equal(byCategory.isError, false, byCategory.text);
    assert.match(byCategory.text, /Templates \(2\):/);
    assert.match(byCategory.text, /arr-bridge-waterfall/);
    assert.match(byCategory.text, /weekly-kpi-scorecard/);
    assert.doesNotMatch(byCategory.text, /cohort-ndr-heatmap/);

    const byEngine = await h.call("list_templates", { engine: "svg" });
    assert.equal(byEngine.isError, false, byEngine.text);
    assert.match(byEngine.text, /Templates \(4\):/);
    assert.match(byEngine.text, /cohort-ndr-heatmap/);
    assert.match(byEngine.text, /pipeline-funnel-flow/);
    assert.match(byEngine.text, /weekly-kpi-scorecard/);
    assert.match(byEngine.text, /account-health-matrix/);
    assert.doesNotMatch(byEngine.text, /arr-bridge-waterfall/);

    const combined = await h.call("list_templates", { category: "Retention", engine: "svg" });
    assert.equal(combined.isError, false, combined.text);
    assert.match(combined.text, /Templates \(2\):/);
    assert.match(combined.text, /cohort-ndr-heatmap/);
    assert.match(combined.text, /account-health-matrix/);
    assert.doesNotMatch(combined.text, /weekly-kpi-scorecard/);

    const empty = await h.call("list_templates", { category: "nonexistent" });
    assert.equal(empty.isError, false, empty.text);
    assert.match(empty.text, /No templates matched that filter/);
  });

  it("get_template returns autogenerated agentMeta and slot contract", async () => {
    h.api.requests.length = 0;
    const r = await h.call("get_template", { templateId: "cohort-ndr-heatmap" });
    assert.equal(r.isError, false, r.text);
    assert.match(r.text, /Template: cohort-ndr-heatmap - Cohort NDR Heatmap/);
    assert.match(r.text, /Category: Retention \| Engine: svg \| Tier: pro/);
    assert.match(r.text, /Autogenerated agentMeta:/);
    assert.match(r.text, /"chartFamily": "heatmap"/);
    assert.match(r.text, /"mode": "cohort-heatmap"/);
    assert.match(r.text, /"cohorts"/);
    assert.match(r.text, /"averageRow"/);
    assert.match(r.text, /"examplePayload"/);

    const req = requestsTo(h.api, `${TEMPLATES_PATH}/cohort-ndr-heatmap`)[0];
    assert.equal(req.method, "GET");
    assert.equal(req.authorization, "Bearer pk_test_dummy");
  });

  it("get_template returns 404 error for unknown template id", async () => {
    const r = await h.call("get_template", { templateId: "does-not-exist" });
    assert.equal(r.isError, true);
    assert.match(r.text, /Chart-Output 404 template_not_found/);
  });

  it("render_template inline image mode forwards slots, brand, brandKitId, theme and dimensions", async () => {
    h.api.requests.length = 0;
    const slots = {
      header: { title: "Q4 ARR Bridge", subtitle: "In $K" },
      labels: ["Start", "New", "Expansion", "Churn", "End"],
      series: { bridge: [[0, 100], [100, 140], [140, 155], [145, 155], [0, 145]] },
      kpis: [{ label: "Net New ARR", value: "$45K" }],
    };
    const r = await h.call("render_template", {
      templateId: "arr-bridge-waterfall",
      slots,
      brand: "acme-dark",
      brandKitId: "obsidian",
      theme: { mode: "dark" },
      width: 1000,
      height: 520,
      scale: 2,
      format: "png",
    });
    assert.equal(r.isError, false, r.text);
    assert.ok(r.image, "expected inline image");
    assert.equal(r.image.mimeType, "image/png");
    assert.match(r.text, /Rendered template "arr-bridge-waterfall" as png\./);
    assert.match(r.text, /Usage: 412 of 1,000 renders/);

    const reqs = requestsTo(h.api, `${TEMPLATES_PATH}/arr-bridge-waterfall/render`);
    assert.equal(reqs.length, 1);
    assert.deepEqual(reqs[0].body.slots, slots);
    assert.equal(reqs[0].body.brand, "acme-dark");
    assert.equal(reqs[0].body.brandKitId, "obsidian");
    assert.deepEqual(reqs[0].body.theme, { mode: "dark" });
    assert.equal(reqs[0].body.width, 1000);
    assert.equal(reqs[0].body.height, 520);
    assert.equal(reqs[0].body.devicePixelRatio, 2);
    assert.equal(reqs[0].body.format, "png");
    assert.equal(reqs[0].body.returnUrl, false);
  });

  it("render_template with output: 'url' returns a hosted CDN link without inline bytes", async () => {
    h.api.requests.length = 0;
    const r = await h.call("render_template", {
      templateId: "arr-bridge-waterfall",
      slots: { header: { title: "Board Link" } },
      output: "url",
    });
    assert.equal(r.isError, false, r.text);
    assert.equal(r.image, undefined);
    assert.match(r.text, /Rendered template "arr-bridge-waterfall": https:\/\/cdn\.example\/templates\/arr-bridge-waterfall\.png/);

    const reqs = requestsTo(h.api, `${TEMPLATES_PATH}/arr-bridge-waterfall/render`);
    assert.equal(reqs.length, 1);
    assert.equal(reqs[0].body.returnUrl, true);
  });

  it("render_template surfaces 400 invalid_slots errors with field paths", async () => {
    h.api.requests.length = 0;
    const r = await h.call("render_template", {
      templateId: "arr-bridge-waterfall",
      slots: { header: { title: "E400SLOTS" } },
    });
    assert.equal(r.isError, true);
    assert.match(r.text, /Chart-Output 400 invalid_slots/);
    assert.match(r.text, /slots\.cohorts: Expected an array of cohort rows/);
  });

  it("render_template surfaces 403 executive_templates Pro plan gate on Free key without retrying", async () => {
    for (const templateId of [
      "cohort-ndr-heatmap",
      "pipeline-funnel-flow",
      "weekly-kpi-scorecard",
      "account-health-matrix",
    ]) {
      h.api.requests.length = 0;
      const r = await h.call("render_template", {
        templateId,
        slots: { header: { title: "Exec Review" } },
      });
      assert.equal(r.isError, true, templateId);
      assert.match(r.text, /Chart-Output 403 plan_required/);
      assert.match(r.text, /Feature: executive_templates \(needs the pro plan; you are on free\)/);
      assert.match(r.text, /Upgrade: https:\/\/www\.chart-output\.com\/billing\/upgrade\?plan=pro/);
      assert.match(r.text, /Do not retry/);
      assert.equal(requestsTo(h.api, `${TEMPLATES_PATH}/${templateId}/render`).length, 1);
    }
  });
});

describe("templates tools (Pro key - all 4 Executive SVG slot families)", () => {
  let pro;
  before(async () => {
    pro = await startHarness({ key: "pk_test_pro" });
  });
  after(async () => pro.close());

  const svgCases = [
    {
      templateId: "account-health-matrix",
      slots: {
        header: { title: "Account Health Score vs. Contract Value" },
        xCutoff: 65,
        yCutoff: 100,
        points: [
          { x: 41, y: 212, size: 220, group: "risk", callout: "HLTH-07 ($212k)" },
          { x: 78, y: 180, size: 190, group: "expansion", callout: "FIN-02 ($180k)" },
          { x: 72, y: 85, size: 110, group: "healthy" },
        ],
      },
    },
    {
      templateId: "weekly-kpi-scorecard",
      slots: {
        header: { title: "Weekly Exec Scorecard" },
        tiles: [
          { label: "ARR", value: "$12.4M", delta: "+4.2%", sparkline: [11.2, 11.6, 12.0, 12.4] },
          { label: "NDR", value: "118%", delta: "+2 pts", sparkline: [115, 116, 117, 118] },
        ],
      },
    },
    {
      templateId: "cohort-ndr-heatmap",
      slots: {
        header: { title: "2026 Cohort NDR" },
        cohorts: [
          { label: "Jan", values: [100, 105, 109, 114] },
          { label: "Feb", values: [100, 103, 107, null] },
        ],
        averageRow: { label: "Avg", values: [100, 104, 108, 114] },
      },
    },
    {
      templateId: "pipeline-funnel-flow",
      slots: {
        header: { title: "Q4 Sales Pipeline" },
        stages: [
          { label: "MQL", value: 1200 },
          { label: "SQL", value: 420 },
          { label: "Closed Won", value: 96 },
        ],
      },
    },
  ];

  for (const { templateId, slots } of svgCases) {
    it(`renders ${templateId} in both output: 'image' and output: 'url' modes`, async () => {
      pro.api.requests.length = 0;

      const img = await pro.call("render_template", {
        templateId,
        slots,
        brand: "acme-dark",
        output: "image",
      });
      assert.equal(img.isError, false, img.text);
      assert.ok(img.image, `expected inline image for ${templateId}`);
      assert.equal(img.image.mimeType, "image/png");
      assert.match(img.text, new RegExp(`Rendered template "${templateId}" as png\\.`));

      const url = await pro.call("render_template", {
        templateId,
        slots,
        brand: "acme-dark",
        output: "url",
      });
      assert.equal(url.isError, false, url.text);
      assert.equal(url.image, undefined);
      assert.match(
        url.text,
        new RegExp(`Rendered template "${templateId}": https://cdn\\.example/templates/${templateId}\\.png`)
      );

      const reqs = requestsTo(pro.api, `${TEMPLATES_PATH}/${templateId}/render`);
      assert.equal(reqs.length, 2);
      assert.deepEqual(reqs[0].body.slots, slots);
      assert.equal(reqs[0].body.brand, "acme-dark");
      assert.equal(reqs[0].body.returnUrl, false);
      assert.deepEqual(reqs[1].body.slots, slots);
      assert.equal(reqs[1].body.brand, "acme-dark");
      assert.equal(reqs[1].body.returnUrl, true);
    });
  }

  it("format: 'pdf' automatically uses URL mode even when output is omitted", async () => {
    pro.api.requests.length = 0;
    const r = await pro.call("render_template", {
      templateId: "weekly-kpi-scorecard",
      format: "pdf",
      brandKitId: "polar",
    });
    assert.equal(r.isError, false, r.text);
    assert.equal(r.image, undefined);
    assert.match(r.text, /Rendered template "weekly-kpi-scorecard": https:\/\/cdn\.example\/templates\/weekly-kpi-scorecard\.pdf/);

    const req = requestsTo(pro.api, `${TEMPLATES_PATH}/weekly-kpi-scorecard/render`)[0];
    assert.equal(req.body.format, "pdf");
    assert.equal(req.body.brandKitId, "polar");
    assert.equal(req.body.returnUrl, true);
  });

  it("returns 400 invalid_slots when heatmap cohorts slot is malformed", async () => {
    const r = await pro.call("render_template", {
      templateId: "cohort-ndr-heatmap",
      slots: { cohorts: "not-an-array" },
    });
    assert.equal(r.isError, true);
    assert.match(r.text, /Chart-Output 400 invalid_slots/);
    assert.match(r.text, /slots\.cohorts/);
  });
});
