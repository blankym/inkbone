// v2.3.0 五大核心工程能力（安全换名、局部改稿防误删、黄金三章跨章联检、百万字分卷封账、二级子流派断代）单测与对抗式负向测试
// 遵循全仓铁律：源码中除注释外严格保持零汉字字面量，所有中文测试文本均使用 Unicode 转义序列
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  renameInProseText,
  renameInLedger,
  renameAcrossProject,
  verifyTargetedRewrite,
  evaluateMultiChapterSigning,
  sealLedgerVolume,
  applyChapterSettlement,
  validateLedger,
  compileBoundaryPacket,
  verifyChapterBoundaries,
  checkDeceasedCharacterAppearances,
  loadLinguisticsConfig,
  auditChapterText,
  listSubgenres,
  scaffoldProject,
  handleMcpMessage,
} from "../src/index.mjs";

const currentFile = fileURLToPath(import.meta.url);
const rootDir = path.resolve(path.dirname(currentFile), "..");
const cliPath = path.resolve(rootDir, "bin/inkbone.mjs");

// 1. 测试全书改名引擎：A<->B 同步互换、超串升级幂等性、以及禁止子串自污染 deprecatedTerms
test("renamer handles simultaneous A<->B swap, superstring idempotence, and safe deprecatedTerms", () => {
  // 陈烬="\u9648\u70ec", 许铮="\u8bb8\u94ee", 开山刀="\u5f00\u5c71\u5200", 破限开山刀="\u7834\u9650\u5f00\u5c71\u5200"
  const nameA = "\u9648\u70ec";
  const nameB = "\u8bb8\u94ee";
  const bladeShort = "\u5f00\u5c71\u5200";
  const bladeLong = "\u7834\u9650\u5f00\u5c71\u5200";

  // 同时互换 A <-> B，不得互相覆盖成同一个名字
  const swapSample = `${nameA}\u770b\u5411${nameB}\uff0c${nameB}\u63e1\u7d27${bladeShort}\u3002`;
  const swapped = renameInProseText(swapSample, [
    { from: nameA, to: nameB },
    { from: nameB, to: nameA },
    { from: bladeShort, to: bladeLong },
  ]);
  assert.equal(
    swapped.output,
    `${nameB}\u770b\u5411${nameA}\uff0c${nameA}\u63e1\u7d27${bladeLong}\u3002`
  );

  // 二次重复执行“开山刀 -> 破限开山刀”必须 100% 幂等，绝不能变成“破限破限开山刀”
  const secondPass = renameInProseText(swapped.output, [
    { from: bladeShort, to: bladeLong },
  ]);
  assert.equal(secondPass.changed, false);
  assert.equal(secondPass.output, swapped.output);

  // 台账改名时：陈烬->许铮 应记入 deprecatedTerms；但 开山刀->破限开山刀 包含旧词子串，绝不能塞进 deprecatedTerms 自残
  const ledger = {
    projectTitle: "Test",
    protagonist: { name: nameA },
    characterNames: [nameA],
    characterSnapshots: {
      [nameA]: { name: nameA, inventory: [bladeShort] },
    },
    chapters: [
      {
        chapterNumber: 1,
        title: "Ch1",
        coreSummary: `${nameA}\u7ec3\u6210${bladeShort}`,
        requiredAnchors: [bladeShort],
      },
    ],
  };
  const renamedLedgerRes = renameInLedger(ledger, [
    { from: nameA, to: nameB },
    { from: bladeShort, to: bladeLong },
  ]);
  assert.ok(renamedLedgerRes.ledger.characterSnapshots[nameB]);
  assert.equal(renamedLedgerRes.ledger.characterSnapshots[nameA], undefined);
  assert.ok(renamedLedgerRes.ledger.deprecatedTerms.includes(nameA));
  assert.equal(
    renamedLedgerRes.ledger.deprecatedTerms.includes(bladeShort),
    false,
    "substring source of its own new target must never pollute deprecatedTerms"
  );

  // 验证改名后台账边界校验对新正文 100% 放行，不会误报 deprecatedHits
  const lingCfg = loadLinguisticsConfig();
  const boundary = verifyChapterBoundaries(
    `${nameB}\u6325\u52a8${bladeLong}\u3002`,
    renamedLedgerRes.ledger,
    1,
    "",
    lingCfg
  );
  assert.equal(boundary.pass, true, JSON.stringify(boundary));
});

// 2. 对抗式负向测试：拦截单字误伤、同名角色快照合并撞车，并验证跨全载体 dry-run 零写盘与原子落盘
test("renamer blocks 1-Han & existing-character collisions and atomically syncs all 5 project carriers", () => {
  // 林="\u6797", 沈="\u6c88", 赵莽="\u8d75\u83bd", 马大成="\u9a6c\u5927\u6210", 许铮="\u8bb8\u94ee", 妖寿="\u5996\u5bff", 寿数="\u5bff\u6570"
  const oneCharFrom = "\u6797";
  const oneCharTo = "\u6c88";
  const oldVillain = "\u8d75\u83bd";
  const existingVillain = "\u9a6c\u5927\u6210";
  const heroOld = "\u9648\u70ec";
  const heroNew = "\u8bb8\u94ee";
  const resOld = "\u5996\u5bff";
  const resNew = "\u5bff\u6570";

  // 负向 1：默认拒绝极易误伤普通词组的单汉字改名
  assert.throws(
    () => renameInProseText("test", [{ from: oneCharFrom, to: oneCharTo }]),
    /Refusing unsafe 1-Han-character rename/
  );

  // 负向 2：默认拒绝把角色改成台账里原本就存在的另一个独立角色名（防静默吞并快照）
  const collisionLedger = {
    protagonist: { name: heroOld },
    characterNames: [heroOld, oldVillain, existingVillain],
    characterSnapshots: {
      [oldVillain]: { name: oldVillain, location: "A" },
      [existingVillain]: { name: existingVillain, location: "B" },
    },
    chapters: [],
  };
  assert.throws(
    () =>
      renameInLedger(collisionLedger, [{ from: oldVillain, to: existingVillain }]),
    /Target character collision/
  );

  // 全载体端到端测试：novel.json + ledger.json + .inkbone-whitelist + _settlements/ch01.json + 03_chapters/ch01.md
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "inkbone-v23-rename-"));
  try {
    fs.mkdirSync(path.join(tmpDir, "_settlements"), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, "03_chapters"), { recursive: true });

    fs.writeFileSync(
      path.join(tmpDir, "novel.json"),
      JSON.stringify(
        {
          projectTitle: `${heroOld}Book`,
          genre: "scifi-wasteland",
          ledgerFile: "./ledger.json",
          projectRules: { whitelistLiterals: [heroOld] },
        },
        null,
        2
      )
    );
    fs.writeFileSync(
      path.join(tmpDir, "ledger.json"),
      JSON.stringify(
        {
          projectTitle: `${heroOld}Book`,
          protagonist: { name: heroOld },
          characterNames: [heroOld],
          resourceLedger: { [resOld]: { balance: 13, lastUpdatedChapter: 1 } },
          characterSnapshots: { [heroOld]: { name: heroOld, status: "active" } },
          foreshadowing: [],
          knowledgeLedger: [],
          chapters: [
            {
              chapterNumber: 1,
              title: "Ch1",
              coreSummary: `${heroOld}+${resOld}`,
              resourceDeltas: { [resOld]: { before: 0, delta: 13, after: 13 } },
            },
          ],
        },
        null,
        2
      )
    );
    fs.writeFileSync(
      path.join(tmpDir, ".inkbone-whitelist"),
      `# comment ${heroOld}\n${heroOld}\n`,
      "utf8"
    );
    fs.writeFileSync(
      path.join(tmpDir, "_settlements/ch01.json"),
      JSON.stringify(
        {
          chapterNumber: 1,
          coreSummary: `${heroOld}`,
          characterUpdates: { [heroOld]: { location: "Zone3" } },
          resourceDeltas: { [resOld]: { before: 0, delta: 13, after: 13 } },
        },
        null,
        2
      )
    );
    const chPath = path.join(tmpDir, "03_chapters/ch01.md");
    fs.writeFileSync(chPath, `# Ch1\n\n${heroOld}\u6536\u53d6${resOld}\u3002\n`, "utf8");

    const pairs = [
      { from: heroOld, to: heroNew },
      { from: resOld, to: resNew },
    ];

    // dry-run 必须返回完整计划但不改动磁盘半个字节
    const dryRes = renameAcrossProject(tmpDir, pairs, { dryRun: true });
    assert.equal(dryRes.wroteFiles, false);
    assert.equal(dryRes.filesChangedCount, 5);
    assert.match(fs.readFileSync(chPath, "utf8"), new RegExp(heroOld));

    // 正式执行：5 个载体同步落盘，且改名后台账校验 0 error
    const realRes = renameAcrossProject(tmpDir, pairs, { dryRun: false });
    assert.equal(realRes.wroteFiles, true);
    assert.equal(realRes.filesChangedCount, 5);
    assert.equal(realRes.ledgerHealth.pass, true);

    const updatedLedger = JSON.parse(
      fs.readFileSync(path.join(tmpDir, "ledger.json"), "utf8")
    );
    assert.equal(updatedLedger.protagonist.name, heroNew);
    assert.ok(updatedLedger.resourceLedger[resNew]);
    assert.ok(updatedLedger.chapters[0].resourceDeltas[resNew]);

    const updatedPatch = JSON.parse(
      fs.readFileSync(path.join(tmpDir, "_settlements/ch01.json"), "utf8")
    );
    assert.ok(updatedPatch.characterUpdates[heroNew]);
    assert.ok(updatedPatch.resourceDeltas[resNew]);

    const updatedWl = fs.readFileSync(path.join(tmpDir, ".inkbone-whitelist"), "utf8");
    // 注释行原样保留，词条行替换为新名
    assert.match(updatedWl, new RegExp(`# comment ${heroOld}`));
    assert.match(updatedWl, new RegExp(`^${heroNew}$`, "m"));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// 3. 测试局部改稿差分守卫：拦截伏笔道具误删、偷懒省略占位符、空手术单擅改与大面积越界重写
test("verifyTargetedRewrite blocks lost anchors, lazy omissions, unrequested edits, and collateral rewrites", () => {
  // 模拟 6 段章节，其中第 4 段含活跃伏笔道具“有病请排号”，只有第 2 段被审计标为待改行
  const propSign = "\u6709\u75c5\u8bf7\u6392\u53f7";
  const hero = "\u6797\u5ddd";
  const paras = [
    `${hero}\u63a8\u5f00\u65e7\u8d27\u94fa\u7684\u5377\u5e18\u95e8\uff0c\u96e8\u6c34\u987a\u7740\u6a90\u89d2\u5f80\u4e0b\u6ef4\u3002`,
    `${hero}\u77b3\u5b54\u9aa4\u7f29\uff0c\u5634\u89d2\u9732\u51fa\u4e00\u4e1d\u82e6\u7b11\u3002`,
    `\u67dc\u53f0\u4e0a\u6446\u7740\u4e00\u53ea\u6389\u6f06\u7684\u642a\u74f7\u7f38\uff0c\u5e95\u4e0b\u538b\u7740\u534a\u672c\u65e7\u8d26\u3002`,
    `\u4ed6\u628a\u5199\u7740\u201c${propSign}\u201d\u7684\u6728\u724c\u6302\u5230\u95e8\u6846\u9489\u5b50\u4e0a\u3002`,
    `\u5df7\u53e3\u4f20\u6765\u4e24\u58f0\u8f66\u94c3\uff0c\u9001\u6c34\u5de5\u628a\u7a7a\u6876\u5378\u5728\u53f0\u9636\u8fb9\u3002`,
    `${hero}\u6263\u4e0a\u62bd\u5c49\u9501\uff0c\u8f6c\u8eab\u8fdb\u4e86\u91cc\u95f4\u3002`,
  ];
  const beforeText = `# Ch7\n\n${paras.join("\n\n")}\n`;
  const ledger = {
    protagonist: { name: hero },
    characterNames: [hero],
    foreshadowing: [
      { id: "fs_sign", anchorTerm: propSign, status: "planted", plantedChapter: 7 },
    ],
    chapters: [{ chapterNumber: 7, requiredAnchors: [] }],
  };

  // 正向：仅修改命中的第 5 行（第 2 段），其余段落与伏笔木牌完好无损 -> PASS
  const cleanFixed = [...paras];
  cleanFixed[1] = `${hero}\u6309\u4f4f\u95e8\u628a\u624b\uff0c\u6ca1\u5f80\u91cc\u8fc8\u6b65\u3002`;
  const okRes = verifyTargetedRewrite(beforeText, `# Ch7\n\n${cleanFixed.join("\n\n")}\n`, {
    targetLines: [5],
    ledger,
    chapterNumber: 7,
    strict: true,
  });
  assert.equal(okRes.pass, true, JSON.stringify(okRes.issues));
  assert.equal(okRes.metrics.collateralCount, 0);

  // 负向 A（复现真实踩坑 f035124）：顺手把带伏笔道具的第 4 段删了 -> ANCHOR_TERM_LOST 阻断
  const droppedPropParas = cleanFixed.filter((_, idx) => idx !== 3);
  const lostPropRes = verifyTargetedRewrite(
    beforeText,
    `# Ch7\n\n${droppedPropParas.join("\n\n")}\n`,
    { targetLines: [5], ledger, chapterNumber: 7 }
  );
  assert.equal(lostPropRes.pass, false);
  assert.ok(lostPropRes.issues.some((i) => i.code === "ANCHOR_TERM_LOST"));
  assert.deepEqual(lostPropRes.lostAnchors, [propSign]);

  // 负向 B：大模型偷懒输出“其余同原文”占位符 -> LAZY_OMISSION_PLACEHOLDER 阻断
  const lazyText = `# Ch7\n\n${cleanFixed[0]}\n\n\uff08\u5176\u4f59\u540c\u539f\u6587\uff09\n`;
  const lazyRes = verifyTargetedRewrite(beforeText, lazyText, {
    targetLines: [5],
  });
  assert.equal(lazyRes.pass, false);
  assert.ok(lazyRes.issues.some((i) => i.code === "LAZY_OMISSION_PLACEHOLDER"));

  // 负向 C：显式传入空手术单（0 处问题）却篡改段落 -> UNREQUESTED_REWRITE_ON_CLEAN_CHAPTER 阻断
  const unreqRes = verifyTargetedRewrite(
    beforeText,
    `# Ch7\n\n${cleanFixed.join("\n\n")}\n`,
    { targetLines: [] }
  );
  assert.equal(unreqRes.pass, false);
  assert.ok(
    unreqRes.issues.some((i) => i.code === "UNREQUESTED_REWRITE_ON_CLEAN_CHAPTER")
  );

  // 负向 D：只让改第 2 段，结果把后面第 4、5、6 段全重写了 -> COLLATERAL_LINE_REWRITE
  const overreach = [...cleanFixed];
  overreach[3] = `${propSign}\u88ab\u98ce\u5439\u5f97\u6643\u6765\u6643\u53bb\uff0c\u6728\u677f\u53d1\u51fa\u54af\u5431\u54cd\u58f0\u3002`;
  overreach[4] = `\u8857\u9053\u5bf9\u9762\u7684\u65e9\u9910\u94fa\u521a\u6380\u5f00\u84b8\u7b3c\uff0c\u767d\u96fe\u98d8\u8fc7\u9a6c\u8def\u3002`;
  overreach[5] = `${hero}\u62ff\u8d77\u62b9\u5e03\u628a\u73bb\u7483\u67dc\u53f0\u4ece\u5de6\u5230\u53f3\u64e6\u4e86\u4e24\u904d\u3002`;
  const overreachRes = verifyTargetedRewrite(
    beforeText,
    `# Ch7\n\n${overreach.join("\n\n")}\n`,
    { targetLines: [5], ledger, chapterNumber: 7 }
  );
  assert.ok(overreachRes.issues.some((i) => i.code === "COLLATERAL_LINE_REWRITE"));
});

// 4. 测试黄金三章跨章联检：抓跨章假断章泄气与连憋两章零爽点
test("evaluateMultiChapterSigning flags fake cliffhanger defusion and prolonged 2-chapter suppression", () => {
  // 第 1 章：高生死危机与抽髓背叛开局，章尾恶狼破笼霰弹枪指头强断章
  const ch1 = [
    "\u62bd\u5e72\u9aa8\u9ad3\u7684\u5267\u75db\u8ba9\u8bb8\u94ee\u54b3\u8840\u9192\u6765\uff0c\u517b\u7236\u51af\u5efa\u519b\u593a\u8d70\u4ed6\u7684\u4fdd\u9001\u540d\u989d\uff0c\u628a\u4ed6\u585e\u8fdb\u6b7b\u56da\u7b3c\u8f66\u63a8\u51fa\u53bb\u5f53\u6d3b\u9975\u9876\u7f6a\uff01",
    "\u5012\u8ba1\u65f6\u4ec5\u5269\u4e24\u5929\uff0c\u94c1\u7b3c\u7ffb\u8f66\u7838\u65ad\u9501\u94fe\uff0c\u4e24\u5934\u5f02\u517d\u6495\u88c2\u62a4\u680f\u6251\u6765\uff0c\u9a6c\u5927\u6210\u62dd\u5200\u780d\u5411\u4ed6\u54bd\u5589\uff01",
    "\u8bb8\u94ee\u54ac\u7259\u66b4\u8d77\uff0c\u94c1\u94d0\u7ede\u65ad\u6076\u72ac\u8116\u9888\uff0c\u9c9c\u8840\u6e85\u6ee1\u80f8\u53e3\uff0c\u4f46\u8f66\u9876\u4e24\u652f\u9730\u5f39\u67aa\u5df2\u6b7b\u6b7b\u62b5\u4f4f\u4ed6\u7709\u5fc3\uff1a\u201c\u53bb\u6b7b\uff01\u201d",
  ].join("\n\n");

  // 假断章第 2 章：上章枪抵眉心，下章居然“第二天清晨一觉睡到天亮泡茶算水电费”
  const fakeCh2 = [
    "\u7b2c\u4e8c\u5929\u6e05\u6668\uff0c\u9633\u5149\u6d12\u8fdb\u65e7\u8d27\u94fa\uff0c\u8bb8\u94ee\u4e00\u89c9\u7761\u5230\u81ea\u7136\u9192\uff0c\u4f38\u4e86\u4e2a\u61d2\u8170\u6162\u60a0\u60a0\u6ce1\u8336\uff0c\u6838\u5bf9\u8fd9\u4e2a\u6708\u7684\u623f\u79df\u548c\u6c34\u7535\u8d39\u3002",
    "\u539f\u6765\u6628\u665a\u53ea\u662f\u865a\u60ca\u4e00\u573a\uff0c\u4ed6\u55d1\u8d77\u74dc\u5b50\u5750\u5728\u67dc\u53f0\u540e\u7b49\u5ba2\u4eba\uff0c\u53c8\u88ab\u9694\u58c1\u51af\u51ef\u4e0a\u95e8\u514b\u6263\u9738\u5360\u4e86\u94fa\u5b50\u3002",
  ].join("\n\n");

  const badArc = evaluateMultiChapterSigning(
    [
      { name: "ch01.md", text: ch1 },
      { name: "ch02.md", text: fakeCh2 },
    ],
    { promiseTerms: ["\u9632\u7a7a\u6d1e", "\u8840\u6708"] }
  );
  const pCodes = new Set(badArc.portfolioIssues.map((p) => p.code));
  assert.ok(pCodes.has("SIGNING_FAKE_CLIFFHANGER_DEFUSION"));
  assert.ok(pCodes.has("SIGNING_PROLONGED_SUPPRESSION_NO_PAYOFF"));
  assert.ok(pCodes.has("SIGNING_BLURB_UNFULFILLED_IN_GOLDEN_THREE"));
  assert.equal(badArc.pass, false);

  // 真承接第 2 章：直接顺着枪口翻滚反杀、吸收晶核突破一阶序列并兑现血月防空洞承诺
  const linkedCh2 = [
    "\u67aa\u54cd\u77ac\u95f4\u8bb8\u94ee\u62fd\u8fc7\u9a6c\u5927\u6210\u5c38\u9996\u6321\u5f39\uff0c\u77ed\u5200\u7834\u9650\u53cd\u6740\u67aa\u624b\uff0c\u6316\u51fa\u5f02\u517d\u6676\u6838\u5f53\u573a\u541e\u566c\uff0c\u6c14\u8840\u7a81\u7834\u4e00\u9636\u5e8f\u5217\uff01",
    "\u8840\u6708\u5347\u7a7a\uff0c\u4ed6\u63d0\u7740\u6ef4\u8840\u6218\u5200\u649e\u5f00\u4e1c\u95f8\u9632\u7a7a\u6d1e\u94c1\u95e8\uff0c\u51af\u5efa\u519b\u7684\u5e86\u529f\u5bb4\u5c31\u5728\u5934\u9876\uff01",
  ].join("\n\n");
  const goodArc = evaluateMultiChapterSigning(
    [
      { name: "ch01.md", text: ch1 },
      { name: "ch02.md", text: linkedCh2 },
    ],
    { promiseTerms: ["\u9632\u7a7a\u6d1e", "\u8840\u6708"] }
  );
  assert.equal(goodArc.portfolioIssues.length, 0, JSON.stringify(goodArc.portfolioIssues));
  assert.equal(goodArc.arcSummary.cliffhangerLinks[0].linked, true);
});

// 5. 测试百万字分卷封账：未结短线道具阻断、卷摘要剧透词脱敏、阵亡防诈尸持久化、休眠龙套重出场唤醒与跨卷资源守恒
test("sealLedgerVolume compacts volumes safely while preserving deceased guards, dormant wakeup, and resource continuity", () => {
  // 宋简="\u5b8b\u7b80", 周厉="\u5468\u5389", 韩老头="\u97e9\u8001\u5934", 道果骗局="\u9053\u679c\u9a97\u5c40", 岁露="\u5c81\u9732"
  const hero = "\u5b8b\u7b80";
  const deadBoss = "\u5468\u5389";
  const idleNpc = "\u97e9\u8001\u5934";
  const secretTwist = "\u9053\u679c\u9a97\u5c40";
  const resKey = "\u5c81\u9732";

  const baseLedger = {
    projectTitle: "LongBook",
    protagonist: { name: hero },
    characterNames: [hero, deadBoss, idleNpc],
    knowledgeLedger: [
      {
        entity: "Ascension",
        firstChapter: 1,
        readerKnown: "Ancient ruins",
        fullTruth: secretTwist,
        revealChapter: 20,
        forbiddenTermsBeforeReveal: [secretTwist],
      },
    ],
    characterSnapshots: {
      [hero]: { name: hero, status: "active", lastUpdatedChapter: 5 },
      [deadBoss]: {
        name: deadBoss,
        status: "deceased",
        deceasedChapter: 2,
        lastUpdatedChapter: 2,
      },
      [idleNpc]: {
        name: idleNpc,
        status: "active",
        inventory: ["OldKey"],
        lastUpdatedChapter: 1,
      },
    },
    foreshadowing: [],
    tacticalProps: [
      { id: "tp_due", anchorTerm: "Bomb", plantedChapter: 2, mustResolveByChapter: 4, status: "planted" },
    ],
    chapters: [
      { chapterNumber: 1, title: "C1", coreSummary: "Start", resourceDeltas: { [resKey]: { before: 10, delta: -2, after: 8 } } },
      { chapterNumber: 2, title: "C2", coreSummary: `Kill ${deadBoss}` },
      { chapterNumber: 3, title: "C3", coreSummary: "Mid" },
      { chapterNumber: 4, title: "C4", coreSummary: `Hint ${secretTwist}`, resourceDeltas: { [resKey]: { before: 8, delta: 5, after: 13 } } },
      { chapterNumber: 5, title: "C5", coreSummary: "Vol1 End", resourceDeltas: { [resKey]: { before: 13, delta: 2, after: 15 } } },
    ],
  };

  // 负向：第 4 章到期的短线道具尚未结清，默认拒绝封账（fail-closed）
  assert.throws(
    () => sealLedgerVolume(baseLedger, { volumeNumber: 1, toChapter: 5 }),
    /tactical prop\(s\) due by chapter 5 remain unresolved/
  );

  // 结清短线道具后正式封账第 1 卷（保留最近 1 章即第 5 章，休眠闲置 >=3 章的韩老头与已阵亡的周厉）
  baseLedger.tacticalProps[0].status = "paid_off";
  const { ledger: sealed, sealReport } = sealLedgerVolume(baseLedger, {
    volumeNumber: 1,
    title: "Vol1",
    fromChapter: 1,
    toChapter: 5,
    keepRecentChapters: 1,
    dormantAfterChapters: 3,
  });

  assert.equal(sealReport.archivedChapterCount, 4);
  assert.equal(sealed.chapters.length, 1);
  assert.equal(sealed.chapters[0].chapterNumber, 5);
  assert.equal(sealed.characterSnapshots[deadBoss], undefined);
  assert.equal(sealed.characterSnapshots[idleNpc], undefined);
  assert.ok(sealed.dormantCharacterSnapshots[idleNpc]);

  // 校验 1：第 5 章（未封账衔接章）与第 1-4 章（已归档章）之间的资源余额 13 -> 13 依然严丝合缝通过校验
  const healthOk = validateLedger(sealed);
  assert.equal(healthOk.pass, true, JSON.stringify(healthOk.issues));

  // 若篡改第 5 章期初余额为 99，即便第 4 章已归档，closingResourceBalances 种子依然能抓出跨卷断账！
  const brokenCopy = JSON.parse(JSON.stringify(sealed));
  brokenCopy.chapters[0].resourceDeltas[resKey].before = 99;
  brokenCopy.chapters[0].resourceDeltas[resKey].after = 101;
  const healthBroken = validateLedger(brokenCopy);
  assert.ok(healthBroken.issues.some((i) => i.code === "RESOURCE_LEDGER_MISMATCH"));

  // 校验 2：第 6 章打包 packet 时携带 volumeSummaries，且未到第 20 章揭露期的秘密词自动脱敏为 [REDACTED]
  const settledCh6 = applyChapterSettlement(sealed, {
    chapterNumber: 6,
    title: "C6",
    coreSummary: "Vol2 Open",
    // 韩老头在第 6 章重出场，应自动从 dormantCharacterSnapshots 唤醒并继承第 1 章的 OldKey！
    characterUpdates: {
      [idleNpc]: { location: "Harbor" },
    },
  });
  assert.deepEqual(settledCh6.diff.reawakenedCharacters, [idleNpc]);
  assert.deepEqual(settledCh6.ledger.characterSnapshots[idleNpc].inventory, ["OldKey"]);
  assert.equal(settledCh6.ledger.dormantCharacterSnapshots[idleNpc], undefined);

  const packetCh6 = compileBoundaryPacket(settledCh6.ledger, 6, "");
  assert.equal(packetCh6.volumeSummaries.length, 1);
  assert.equal(packetCh6.volumeSummaries[0].summary.includes(secretTwist), false);
  assert.match(packetCh6.volumeSummaries[0].summary, /\[REDACTED\]/);

  // 校验 3：已阵亡并移出活跃快照的周厉，在第 6 章非回忆叙述中开口说话时仍被防诈尸护栏精准抓获！
  const lingCfg = loadLinguisticsConfig();
  const zombieHits = checkDeceasedCharacterAppearances(
    `${deadBoss}\u7b11\u9053\uff1a\u201c\u53c8\u89c1\u9762\u4e86\u3002\u201d`,
    settledCh6.ledger,
    6,
    lingCfg
  );
  assert.equal(zombieHits.length, 1);
  assert.equal(zombieHits[0].character, deadBoss);
});

// 6. 测试二级买量子流派与时代断代词表 + CLI / MCP 新工具端到端调用
test("buyout subgenres catch era anachronisms, reject mismatched parent genres, and work across CLI & MCP", () => {
  const subs = listSubgenres();
  assert.ok(subs.length >= 6);
  assert.ok(subs.some((s) => s.compositeId === "urban-realism:era-1980s"));

  // 1980 年代供销社场景误出现“扫二维码微信支付”：普通现代都市文合法，但开启 era-1980s 子流派立即标出断代穿帮
  // 他在供销社柜台扫了二维码用微信付款。
  const eraSample =
    "\u4ed6\u5728\u4f9b\u9500\u793e\u67dc\u53f0\u626b\u4e86\u4e8c\u7ef4\u7801\u7528\u5fae\u4fe1\u4ed8\u6b3e\u3002";
  const plainUrban = auditChapterText(eraSample, {
    genre: "urban-realism",
    skipLengthGate: true,
  });
  assert.equal(
    plainUrban.violations.some((v) => v.code === "REGISTER_COLLISION"),
    false
  );

  const eraAudit = auditChapterText(eraSample, {
    genre: "urban-realism:era-1980s",
    skipLengthGate: true,
  });
  assert.equal(eraAudit.genre, "urban-realism");
  assert.equal(eraAudit.subgenre, "era-1980s");
  const regV = eraAudit.violations.find((v) => v.code === "REGISTER_COLLISION");
  assert.ok(regV);
  assert.equal(regV.hits[0].layer, "subgenre");
  assert.equal(regV.hits[0].id, "sub_era_digital_anachronism");

  // 负向契约：显式混搭错误的父子流派（古典仙侠 + 八十年代子流派）必须直接报错阻断
  assert.throws(
    () =>
      auditChapterText(eraSample, {
        genre: "classical-xianxia",
        subgenre: "era-1980s",
        skipLengthGate: true,
      }),
    /belongs to parent genre "urban-realism"/
  );

  // 验证 CLI subgenres 与 init --subgenre 正常工作
  const cliSubOut = JSON.parse(
    execFileSync(process.execPath, [cliPath, "subgenres"], { encoding: "utf8" })
  );
  assert.equal(cliSubOut.length, subs.length);

  const tmpInit = fs.mkdtempSync(path.join(os.tmpdir(), "inkbone-v23-init-"));
  try {
    const scaf = scaffoldProject(tmpInit, { subgenre: "martial-sequence" });
    assert.equal(scaf.genre, "scifi-wasteland");
    assert.equal(scaf.subgenre, "martial-sequence");
  } finally {
    fs.rmSync(tmpInit, { recursive: true, force: true });
  }

  // 验证 MCP inkbone_verify_rewrite 与 inkbone_seal_volume 内联调用
  const mcpVerify = handleMcpMessage({
    jsonrpc: "2.0",
    id: 91,
    method: "tools/call",
    params: {
      name: "inkbone_verify_rewrite",
      arguments: {
        beforeText: "# C1\n\nKeyProp is on the table.\n",
        afterText: "# C1\n\nThe table is empty.\n",
        requiredAnchors: ["KeyProp"],
        format: "json",
      },
    },
  });
  assert.equal(mcpVerify.result.structuredContent.pass, false);
  assert.deepEqual(mcpVerify.result.structuredContent.lostAnchors, ["KeyProp"]);
});

// 8. v2.3.1 实测校准补丁：对称骨架变体、捧哏静场套词、首字对白慢热诊断文案与年代写实签约词表
test("v2.3.1 rules catch symmetric/cliche variants while sparing spoken modesty and accurately diagnosing 0-offset dialogue", () => {
  const hitProse = [
    "# C3",
    "\u6307\u5c16\u4f20\u6765\u4e00\u4e1d\u6da9\u611f\uff0c\u4e0d\u50cf\u6cb9\u6c61\uff0c\u5012\u50cf\u91d1\u5c5e\u786c\u522e\u3002",
    "\u201c\u4e0d\u662f\u6e38\u4e1d\u53d7\u6f6e\uff0c\u662f\u4e0a\u4e2a\u6708\u65b0\u6362\u7684\u51b2\u5934\u516c\u5dee\u504f\u4e86\u3002\u201d",
    "\u97e9\u5e08\u5085\u51d1\u8fd1\u4e00\u770b\uff0c\u5012\u5438\u4e86\u4e00\u53e3\u51c9\u6c14\u3002\u4f1a\u8bae\u5ba4\u91cc\u9759\u5f97\u80fd\u542c\u89c1\u5899\u4e0a\u77f3\u82f1\u949f\u7684\u8df3\u79d2\u58f0\u3002",
    "\u201c\u7ed9\u6211\u5341\u4e94\u5206\u949f\u3002\u201d\u6797\u5ddd\u8bed\u6c14\u5e73\u9759\u3002\u4ed6\u5c4f\u4f4f\u547c\u5438\uff0c\u987a\u7740\u5185\u68f1\u659c\u64e6\u4e86\u4e09\u4e0b\u3002",
  ].join("\n\n");

  const report = auditChapterText(hitProse, {
    genre: "urban-realism",
    subgenre: "era-1980s",
    skipLengthGate: true,
  });
  const hitIds = new Set(
    report.surgeryTargets.flatMap((t) => t.issues.map((i) => i.tag))
  );
  assert.ok(hitIds.has("sym_not_like_but_like"));
  assert.ok(hitIds.has("sym_bare_not_is"));
  assert.ok(hitIds.has("cliche_gasp_thigh_slap"));
  assert.ok(hitIds.has("cliche_silent_pin_drop"));
  assert.ok(hitIds.has("cliche_flat_calm_tag"));

  // 负向干扰测试：引号内口语谦辞、反问句及引号内转述不误报上述规则
  const safeProse =
    "# C3\n\n\u201c\u4e0d\u662f\u6211\u4e0d\u7ed9\u7559\u60c5\u9762\uff0c\u8fd9\u4e0d\u662f\u8001\u5f20\u5417\uff1f\u201d\u4ed6\u4f4e\u58f0\u8bf4\uff1a\u201c\u5916\u5934\u8bf4\u6709\u4eba\u5012\u5438\u4e86\u4e00\u53e3\u51c9\u6c14\u3002\u201d\n";
  const safeReport = auditChapterText(safeProse, {
    genre: "urban-realism",
    subgenre: "era-1980s",
    skipLengthGate: true,
  });
  const safeIds = new Set(
    safeReport.surgeryTargets.flatMap((t) => t.issues.map((i) => i.tag))
  );
  assert.equal(safeIds.has("sym_not_like_but_like"), false);
  assert.equal(safeIds.has("sym_bare_not_is"), false);
  assert.equal(safeIds.has("cliche_gasp_thigh_slap"), false);

  // 首字左引号（firstDialogueAtHan === 0）且缺乏冲突词时，诊断文案应明确指出 lacks acute conflict signals 而非 lacks dialogue
  const filler = "\u7a97\u5916\u6811\u53f6\u843d\u4e86\u6ee1\u9662\u5b50\uff0c\u98ce\u5439\u8fc7\u667e\u8863\u7ef3\u8f7b\u8f7b\u6643\u52a8\u3002";
  const softOpening = [
    "# C1",
    "\u201c\u536b\u4e1c\uff0c\u4eca\u513f\u5929\u51c9\uff0c\u559d\u53e3\u70ed\u8336\u518d\u6162\u6162\u804a\u5bb6\u5e38\u5427\u3002\u201d",
    ...Array.from({ length: 20 }, () => filler),
  ].join("\n\n");
  const softAudit = auditChapterText(softOpening, {
    genre: "urban-realism",
    goldenThree: true,
    skipLengthGate: true,
  });
  const goldenHit = softAudit.surgeryTargets
    .flatMap((t) => t.issues)
    .find((i) => i.tag === "golden_opening_slow_start");
  assert.ok(goldenHit);
  assert.match(goldenHit.detail, /has dialogue \(at 0 Han\) but lacks acute conflict signals/);

  // 首字左引号且包含写实剥夺冲突词时正常放行
  const sharpOpening = [
    "# C1",
    "\u201c\u8fc7\u4e86\u4e94\u70b9\u5c01\u8d26\uff0c\u4f60\u7238\u7559\u4e0b\u7684\u9876\u66ff\u6307\u6807\u548c\u629a\u6064\u91d1\u5168\u6263\u6b7b\u4f5c\u5e9f\uff0c\u8c01\u62a2\u90fd\u6ca1\u7528\u3002\u201d",
    ...Array.from({ length: 20 }, () => filler),
  ].join("\n\n");
  const sharpAudit = auditChapterText(sharpOpening, {
    genre: "urban-realism",
    goldenThree: true,
    skipLengthGate: true,
  });
  const sharpGolden = sharpAudit.surgeryTargets
    .flatMap((t) => t.issues)
    .find((i) => i.tag === "golden_opening_slow_start");
  assert.equal(sharpGolden, undefined);

  // 年代写实爽文黄金三章签约联检：识别认栽欠条、认怂赔罪、抓现行、破格晋升三级工与抚恤金承诺词
  const eraArc = evaluateMultiChapterSigning(
    [
      {
        name: "ch01.md",
        text: Array.from(
          { length: 12 },
          () => "\u4e8c\u53d4\u62a2\u8d70\u9876\u66ff\u6307\u6807\u9738\u5360\u629a\u6064\u91d1\uff0c\u59b9\u59b9\u54b3\u8840\u65ad\u836f\u6d3b\u4e0d\u8fc7\u4eca\u665a\uff01\u4ed6\u6495\u788e\u5047\u5355\u903c\u4e8c\u53d4\u8ba4\u683d\u7acb\u4e0b\u6b20\u6761\u5b57\u636e\uff01"
        ).join("\n\n"),
      },
      {
        name: "ch02.md",
        text: Array.from(
          { length: 12 },
          () => "\u5802\u5f1f\u8e39\u95e8\u62a2\u7bb1\uff0c\u4e8c\u5a76\u5f53\u4f17\u8ba4\u6002\u8d54\u7f6a\uff01\u8f66\u95f4\u7ec4\u957f\u800d\u9634\u62db\u88ab\u6293\u73b0\u884c\uff0c\u6e2f\u5546\u9000\u5355\u5371\u5728\u65e6\u5915\uff01"
        ).join("\n\n"),
      },
      {
        name: "ch03.md",
        text: Array.from(
          { length: 12 },
          () => "\u6b7b\u8868\u6551\u6d3b\uff0c\u6e2f\u5546\u8ffd\u52a0\u52a0\u8ba2\u4e94\u767e\u53ea\u5916\u6c47\u5238\u5927\u5355\uff0c\u5382\u957f\u62cd\u677f\u7834\u683c\u664b\u5347\u4e09\u7ea7\u5de5\u843d\u5165\u653b\u5173\u7ec4\u6b63\u5f0f\u7f16\uff0c\u5978\u4eba\u505c\u804c\u6e05\u9000\u8d26\u6e05\u4e24\u6e05\uff01"
        ).join("\n\n"),
      },
    ],
    {
      blurbText: "\u7236\u4eb2\u75c5\u901d\u7559\u4e0b\u9876\u66ff\u6307\u6807\u548c\u56db\u767e\u4e8c\u5341\u5757\u629a\u6064\u91d1\uff0c\u51ed\u4fee\u8868\u624b\u827a\u6323\u5916\u6c47\u5238\u5357\u4e0b\u6c99\u5934\u89d2\u3002",
    }
  );
  assert.equal(eraArc.pass, true);
  assert.equal(eraArc.portfolioIssues.length, 0);
  assert.ok(eraArc.arcSummary.fulfilledPromisesAcrossArc.length >= 2);
});

// 9. 深层去 AI 味与文风质感升级：样板戏角色名预警、点名册起头连击、心理喂饭旁白与多 --pair 命令行累加
test("deep De-AI prose quality checks catch stock archetype names, actor roll-calls, motive spoonfeeding, and AAAA walls", () => {
  // (a) validateLedger 捕获样板戏角色名，且支持 allowArchetypeNames 显式豁免
  const stockLedger = {
    projectTitle: "TestBook",
    protagonist: { name: "\u5b8b\u536b\u5e73" },
    characterNames: ["\u5b8b\u536b\u5e73", "\u738b\u7fe0\u82b1", "\u9648\u8000\u7956", "\u97e9\u632f\u90a6"],
    chapters: [{ chapterNumber: 1, title: "C1", coreSummary: "Summary." }],
  };
  const stockHealth = validateLedger(stockLedger);
  assert.ok(
    stockHealth.issues.some((i) => i.code === "CLICHE_ARCHETYPE_CHARACTER_NAME")
  );
  const exemptedHealth = validateLedger({
    ...stockLedger,
    allowArchetypeNames: true,
  });
  assert.equal(
    exemptedHealth.issues.some((i) => i.code === "CLICHE_ARCHETYPE_CHARACTER_NAME"),
    false
  );

  // (b) 连续 5 段不同角色名顶格起头触发 actor_rollcall，心理喂饭旁白 >=2 处触发 rhet_motivation_spoonfeed
  const castLedger = {
    protagonist: { name: "\u5b8b\u536b\u5e73" },
    characterNames: [
      "\u5b8b\u536b\u5e73",
      "\u5415\u5fb7\u80dc",
      "\u97e9\u632f\u90a6",
      "\u5468\u5382\u957f",
      "\u94b1\u6709\u624d",
      "\u5b8b\u5c0f\u658c",
    ],
  };
  const rollCallAndSpoonProse = [
    "# C3",
    "\u5b8b\u536b\u5e73\u7ad9\u5728\u8003\u5de5\u53f0\u8fb9\u6536\u62fe\u5de5\u5177\u3002",
    "\u5415\u5fb7\u80dc\u6a2a\u8de8\u534a\u6b65\u6321\u5728\u8f66\u95f4\u95e8\u53e3\u3002",
    "\u97e9\u632f\u90a6\u56de\u5934\u77aa\u4e86\u5415\u5fb7\u80dc\u4e00\u773c\u3002",
    "\u5468\u5382\u957f\u628a\u70df\u8482\u6309\u706d\u5728\u7a97\u53f0\u94c1\u76d2\u91cc\u3002",
    "\u94b1\u6709\u624d\u7f29\u7740\u8116\u5b50\u9000\u5230\u4e86\u8d70\u5eca\u89d2\u843d\u3002",
    "\u5415\u5fb7\u80dc\u6b63\u6101\u521a\u624d\u7684\u4e8b\u6ca1\u6cd5\u4e0b\u53f0\u3002\u5468\u5382\u957f\u618b\u4e86\u4e00\u65e9\u4e0a\u7684\u90a3\u53e3\u6d4a\u6c14\u603b\u7b97\u5410\u4e86\u51fa\u6765\u3002\u5b8b\u5c0f\u658c\u8fd8\u6307\u671b\u542c\u89c1\u4ed6\u88ab\u8f70\u51fa\u5382\u95e8\u7684\u6d88\u606f\u3002",
  ].join("\n\n");

  const rcAudit = auditChapterText(rollCallAndSpoonProse, {
    genre: "urban-realism",
    ledger: castLedger,
    skipLengthGate: true,
  });
  const rcIssues = rcAudit.surgeryTargets.flatMap((t) => t.issues);
  assert.ok(
    rcIssues.some(
      (i) => i.tag === "opening_pattern_streak" && /actor_rollcall/.test(i.detail)
    )
  );
  assert.ok(rcIssues.some((i) => i.tag === "rhet_motivation_spoonfeed"));

  // (c) 连续 4 段动作冒号对白段触发 action_colon_wall 识别
  const aaaaProse = [
    "# C2",
    "\u8001\u674e\u51d1\u8fc7\u53bb\u626b\u4e86\u4e00\u773c\uff1a\u201c\u767d\u7eb8\u9ed1\u5b57\u8bb0\u7740\u5462\uff0c\u5e73\u65e5\u8fd8\u5728\u9662\u91cc\u5439\u725b\u3002\u201d",
    "\u9a6c\u6842\u829d\u4f38\u624b\u60f3\u53bb\u6293\u8d26\u672c\uff1a\u201c\u6b7b\u65e0\u5bf9\u8bc1\u7684\u7834\u672c\u5b50\uff0c\u8c01\u77e5\u9053\u662f\u4e0d\u662f\u778e\u7f16\u7684\uff1f\u201d",
    "\u5b8b\u536b\u5e73\u4e00\u5df4\u638c\u6309\u4f4f\u8d26\u672c\uff1a\u201c\u6d3e\u51fa\u6240\u6237\u7c4d\u79d1\u6709\u4e8c\u53d4\u7684\u7b14\u8ff9\u5b58\u6863\uff0c\u4e00\u67e5\u4fbf\u77e5\u3002\u201d",
    "\u8d75\u5927\u5988\u628a\u7ea2\u7b8d\u5f80\u5916\u634b\u4e86\u634b\uff1a\u201c\u5165\u5ba4\u64ac\u9501\u591f\u5f97\u4e0a\u62d8\u7559\uff0c\u6863\u6848\u80cc\u9ed1\u70b9\u522b\u60f3\u8fdb\u5382\u3002\u201d",
    "\u9a6c\u6842\u829d\u7838\u4e0b\u4e94\u5757\u94b1\uff1a\u201c\u522b\u53bb\u6d3e\u51fa\u6240\uff0c\u81ea\u5bb6\u5802\u5144\u5f1f\u95f9\u7740\u73a9\u7684\u3002\u201d",
    "\u5b8b\u536b\u5e73\u6536\u8d77\u949e\u7968\uff1a\u201c\u518d\u8e0f\u8fdb\u897f\u53a2\u623f\u534a\u6b65\uff0c\u8fde\u8001\u8d26\u672c\u4e00\u5757\u4ea4\u4fdd\u536b\u79d1\u3002\u201d",
  ].join("\n\n");
  const aaaaAudit = auditChapterText(aaaaProse, {
    genre: "urban-realism",
    aigcGuard: true,
    skipLengthGate: true,
  });
  assert.ok(
    aaaaAudit.aigcReport.windows.some((w) => w.reasons.includes("action_colon_wall"))
  );

  // (d) CLI 重复传入多个 --pair 参数时全部保留而不被最后一个覆盖
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "inkbone-multipair-"));
  try {
    fs.writeFileSync(
      path.join(tmpDir, "ch1.md"),
      "# C1\n\nAlpha met Beta at dawn.\n",
      "utf8"
    );
    const cliOut = JSON.parse(
      execFileSync(
        process.execPath,
        [
          cliPath,
          "rename",
          tmpDir,
          "--pair",
          "Alpha=Gamma",
          "--pair",
          "Beta=Delta",
          "--dry-run",
        ],
        { encoding: "utf8" }
      )
    );
    assert.equal(cliOut.pairs.length, 2);
    assert.equal(cliOut.totalReplacements, 2);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
