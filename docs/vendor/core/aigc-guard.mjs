// 零文件系统依赖的确定性结构节奏与 SOP 病灶门控核心模块（Deterministic Structural Cadence & SOP Guard，非外部神经概率预测器）

const RE_HAN_GLOBAL = /\p{Script=Han}/gu;
const RE_HAN_SINGLE = /\p{Script=Han}/u;
const RE_SENT_SPLIT = /[\u3002\uff01\uff1f!?]+/u;

// 引号与标点 Unicode 常量（避免代码字面量出现中文字符）
const OPEN_QUOTES = new Set(["\u201c", "\u300c", "\u300e"]);
const CLOSE_QUOTES = new Set(["\u201d", "\u300d", "\u300f"]);
const RE_QUOTE_SPAN = /\u201c[^\u201d\r\n]*\u201d|\u300c[^\u300d\r\n]*\u300d|\u300e[^\u300f\r\n]*\u300f/gu;
const RE_TRUE_SANDWICH =
  /(?:\u201c[^\u201d\r\n]+\u201d|\u300c[^\u300d\r\n]+\u300d)[^\u201c\u201d\u300c\u300d\uff1a:\r\n]{1,36}[\uff0c,]\s*(?:\u201c[^\u201d\r\n]+\u201d|\u300c[^\u300d\r\n]+\u300d)/u;
const RE_PERIOD_BEFORE_QUOTE =
  /(?<![\u201d\u300d\u300f\u201c\u300c\u300e])[\u3002\uff01\uff1f!?][^\S\r\n]*[\u201c\u300c\u300e]/gu;

// 高频网文大模型动作与转折浮夸副词簇（已移除猛地/死死/狠狠/当场等正常动作力度词，避免误伤高潮冲突）
const RE_MELODRAMA_INTENSIFIER =
  /\u786c\u751f\u751f|\u8f70\u7136|\u608d\u7136|\u77ac\u95f4|\u5239\u90a3\u95f4|\u4e0b\u4e00\u79d2|\u540c\u4e00\u77ac\u95f4|\u8bdd\u97f3\u672a\u843d|\u51c4\u5389|\u60ca\u9a87|\u72c2\u66b4|\u66b4\u6da8|\u621b\u7136\u800c\u6b62|\u95f4\u4e0d\u5bb9\u53d1|\u751f\u6b7b\u4e00\u53d1|\u66b4\u8d77|\u72c2\u98d9|\u9aa4\u7136/gu;

// 独立成段的【……】系统提示框 / 词条说明书行
const RE_STANDALONE_SYSTEM_BRACKET = /^\s*\u3010[^\u3011\r\n]{2,100}\u3011/u;

// 去括号后仍保留面板播报句式的伪叙事系统读数（已开/开启/激活 + 余命/倒计时/可用妖寿/已录/可推演/夺寿破限）
const RE_UNBRACKETED_TELEMETRY =
  /(?:\u5df2\u5f00|\u5f00\u542f|\u6fc0\u6d3b|\u53ef\u7528\u5996\u5bff|\u53ef\u7528\u5bff\u5143)[^\u3002\r\n]{0,48}(?:\u4f59\u547d|\u5012\u8ba1\u65f6|\u53ef\u7528\u5996\u5bff|\u5df2\u5f55|\u53ef\u63a8\u6f14|\u593a\u5bff\u7834\u9650)/gu;

// 已移除“高频网文人名”打分项：同一段文字只换人名，外部检测分就能跳 0.40 以上，
// 说明它量的不是写得好不好；保留它只会引导作者为躲检测器改名

// 句号收尾却接逗号提示语再开左引号的混合病句夹心（。”动作，“）与冒号空行引语（：\n“）
const RE_HYBRID_PERIOD_SANDWICH =
  /\u3002[\u201d\u300d][^\u201c\u201d\u300c\u300d\uff1a:\r\n]{1,40}[\uff0c,]\s*[\u201c\u300c]/gu;
const RE_COLON_NEWLINE_QUOTE = /[\uff1a:]\s*\r?\n+\s*[\u201c\u300c]/gu;

// 微表情与戏剧生理紧绷舞台腔套语（基于 14,424 字 10 段朱雀真值校准：冷汗/屏气/咬后槽牙/指尖发凉/手心薄汗/烫手一缩/吹茶沫/顿半拍在 0.9988 红段与 0.70+ 橙段密集共现，而 0.2599 深绿段为 0）
const RE_SOMATIC_STAGE_ACTING =
  /\u77b3\u5b54\u9aa4\u7f29|\u77b3\u5b54\u5fae\u7f29|\u5634\u89d2\u52fe\u8d77|\u5634\u89d2\u626f\u51fa|\u773c\u7736\u5fae\u7ea2|\u5589\u7ed3\u6eda\u52a8|\u5589\u7ed3\u5fae\u52a8|\u6307\u8282\u53d1\u767d|\u6df1\u5438\u4e00\u53e3\u6c14|\u5012\u5438\u4e00\u53e3\u51c9\u6c14|\u5012\u5438\u4e00\u53e3\u51b7\u6c14|\u53cc\u773c\u5fae\u772f|\u72de\u7b11|\u55e4\u7b11\u4e00\u58f0|\u5c4f\u4f4f\u547c\u5438|\u54ac\u4f4f\u540e\u69fd\u7259|\u51b7\u6c57\u6ed1|\u865a\u6c57\u6d78\u6e7f|\u624b\u5fc3\u6c81\u51fa[^\uff0c\u3002\r\n]{0,6}\u6c57|\u6307\u5c16\u53d1\u51c9|\u8138\u76ae\u62bd\u4e86\u4e00\u4e0b|\u773c\u795e\u95ea\u4e86\u4e00\u4e0b|\u55d3\u5b50\u773c\u53d1\u7d27|\u7d27\u6525[^\uff0c\u3002\r\n]{0,8}\u62f3\u5934|\u6b7b\u6b7b\u6342\u4f4f|\u70eb\u5f97[^\uff0c\u3002\r\n]{0,6}\u4e00\u7f29|\u7aef\u8d77\u8336\u7f38\u5439\u4e86\u5439|\u987f\u4e86\u534a\u62cd/gu;
const RE_CUTAWAY_SPIT_TAKE =
  /\u5dee\u70b9\u628a\u4e00\u53e3|\u9f50\u9f50\u95ed\u5634|\u5012\u5438\u4e00\u53e3\u51c9\u6c14|\u5168\u573a\u6b7b\u5bc2|\u9e26\u96c0\u65e0\u58f0|\u6ee1\u8138\u4e0d\u53ef\u601d\u8bae/gu;

// 0.9988 红段实测证伪探针：句号硬劈的“根本不是A。是B。” / “并没有A。只是B。”悬疑对比修辞、独处念线索词配生理惊悚、电影预告片风声车灯转场
const RE_SPLIT_CONTRAST_RHETORIC =
  /(?:\u6839\u672c\u4e0d\u662f|\u5e76\u4e0d\u662f|\u7edd\u975e|\u5e76\u975e)[^\u3002\uff01\uff1f\r\n]{1,26}\u3002\s*(?:[\u8fd9\u90a3]\s*)?(?:\u800c|\u5206\u660e|\u660e\u660e)?\u662f|(?:\u5e76\u6ca1\u6709|\u6ca1\u6709|\u5e76\u65e0)[^\u3002\uff01\uff1f\r\n]{1,18}\u3002\s*\u53ea(?:\u662f|\u6709)/gu;
const RE_SOLO_CLUE_MUTTER =
  /[\u201c\u300c][^\u201d\u300d\r\n]{1,12}(?:\u2026+|\.{3,}|\uff1f|\?)[\u201d\u300d][^\u3002\uff01\uff1f\r\n]{0,24}(?:\u5c4f\u4f4f\u547c\u5438|\u6307\u5c16\u53d1\u51c9|\u5fc3\u5934\u4e00[\u8df3\u9707\u51db\u7d27\u6c89]|\u77b3\u5b54|\u5583\u5583|\u4f4e\u5583|\u5012\u5438|\u540e\u80cc\u53d1\u51c9)/gu;
const RE_CINEMATIC_TRAILER_FRAMING =
  /\u7a7f\u5802\u98ce[^\u3002\uff01\uff1f\r\n]{0,16}\u5439\u5f97[^\u3002\uff01\uff1f\r\n]{0,18}(?:\u8f7b\u54cd|\u4f5c\u54cd|\u54d7\u5566|\u730e\u730e)|(?:\u7a97\u5916|\u5899\u4e0a|\u73bb\u7483\u4e0a)[^\u3002\uff01\uff1f\r\n]{0,14}\u63a0\u8fc7[^\u3002\uff01\uff1f\r\n]{0,14}(?:\u96ea\u767d|\u523a\u773c|\u60e8\u767d)[^\u3002\uff01\uff1f\r\n]{0,10}(?:\u8f66\u706f|\u706f\u5149|\u5149\u67f1)|(?:\u53d1\u52a8\u673a|\u5f15\u64ce)\u58f0\u7531\u8fdc\u53ca\u8fd1/gu;

// 引号对白内公文/百科腔探针（校准自 v6.2 -> v6.4 实测：剔除台词内全称审批表头、文件号、档案术语与分号演讲后整段直降 0.1549）
const RE_QUOTE_OFFICIAL_FORM_TITLE =
  /\u300a[^\u300b\r\n]{5,}(?:\u5ba1\u6279\u8868|\u7533\u8bf7\u8868|\u767b\u8bb0\u8868|\u6838\u5b9a\u8868|\u901a\u77e5\u4e66|\u51b3\u5b9a\u4e66|\u534f\u8bae\u4e66|\u7ba1\u7406\u529e\u6cd5|\u5b9e\u65bd\u7ec6\u5219|\u6682\u884c\u89c4\u5b9a|\u82e5\u5e72\u89c4\u5b9a|\u8bd5\u884c\u529e\u6cd5|\u6761\u4f8b|\u901a\u544a|\u540d\u5355)\u300b/gu;
const RE_QUOTE_POLICY_DOC_NUM =
  /(?:(?:\u56fd\u53d1|\u7701\u53d1|\u5e02\u53d1|\u5c40\u53d1|\u90e8\u53d1|\u5382\u53d1|\u59d4\u53d1)[\u96f6\u3007\u4e00\u4e8c\u4e09\u56db\u4e94\u516d\u4e03\u516b\u4e5d\u5341\u767e0-9]{1,5}|[\u96f6\u3007\u4e00\u4e8c\u4e09\u56db\u4e94\u516d\u4e03\u516b\u4e5d\u5341\u767e0-9]{2,5})\u53f7(?:\u6587\u4ef6|\u901a\u77e5|\u901a\u544a|\u6279\u6587|\u51b3\u5b9a|\u89c4\u5b9a|\u7eaa\u8981)/gu;
const RE_QUOTE_ARCHIVAL_JARGON =
  /\u672c\u4eba\u7b7e\u6536\u539f\u4ef6|\u65e5\u5e38\u4fbf\u7ae0|\u516c\u7ae0\u5907\u6848|\u5f52\u6863\u5907\u67e5|\u884c\u653f\u5ba1\u6279\u6d41\u7a0b|\u5c65\u884c\u544a\u77e5\u4e49\u52a1|\u4e0d\u4e88\u53d7\u7406\u901a\u77e5/gu;
const RE_QUOTE_SEMICOLON_SPEECH =
  /(?:[\uff1b;][^\u201d\u300d\u300f\r\n]{4,}[\uff1b;]|(?:\u4e00\u662f|\u7b2c\u4e00|\u5176\u4e00)[^\u201d\u300d\u300f\r\n]{3,}[\uff1b;])/gu;

// 开篇孤狼/悬疑/死斗高危当下动作异变信号 vs 静态躺床背履历回溯词（用于豁免合法孤身险境开篇）
const RE_OPENING_KINETIC_HAZARD =
  /\u64ac|\u7838|\u8e39|\u6251|\u51b2|\u9003|\u88c2|\u584c|\u8840|\u5200|\u5251|\u67aa|\u706b|\u6bd2|\u8b66\u62a5|\u65ad\u6c27|\u9ed1\u5f71|\u811a\u6b65\u58f0|\u7b26|\u5c38|\u715e|\u65a9|\u523a|\u5288|\u649e|\u70b8|\u5760|\u8ffd|\u6740|\u8be1|\u8165|\u5bd2\u8292|\u5494\u5693|\u8f70/gu;
const RE_OPENING_STATIC_RETROSPECT =
  /\u4e0a\u8f88\u5b50|\u524d\u4e16|\u91cd\u751f|\u9057\u50cf|\u5934\u4e03|\u5b58\u6298|\u6237\u53e3\u672c|\u8f6c\u8bca\u5355|\u75c5\u5386|\u56db\u5341\u5e74\u524d|\u4e09\u5341\u5e74\u540e|\u56db\u5341\u5e74\u540e|\u539f\u672c\u662f|\u4e00\u5171\u5206|\u56de\u60f3\u5f53\u5e74|\u5c65\u5386/gu;

// 引号内超长无打断说明书探针：完备因果/工序逻辑连接词与量化参数指标量词
const RE_EXPOSITORY_LOGIC =
  /\u56e0\u4e3a|\u6240\u4ee5|\u7531\u4e8e|\u56e0\u6b64|\u5426\u5219|\u518d\u62d6\u4e0b\u53bb|\u6309\u5e38\u89c4|\u6309\u7167\u89c4\u5b9a|\u539f\u672c|\u4e00\u65b9\u9762|\u53e6\u4e00\u65b9\u9762|\u9996\u5148|\u5176\u6b21|\u6b64\u5916|\u603b\u4e4b|\u6362\u53e5\u8bdd\u8bf4|\u8fdb\u95e8\u5c31\u5f97|\u5fc5\u987b\u5148|\u539f\u7406\u5728\u4e8e|\u8bf4\u767d\u4e86\u5c31\u662f/gu;
const RE_EXPOSITORY_METRIC =
  /(?:[\u96f6\u3007\u4e00\u4e8c\u4e24\u4e09\u56db\u4e94\u516d\u4e03\u516b\u4e5d\u5341\u767e\u5343\u4e070-9]+(?:\u5757|\u5143|\u4e24|\u65a4|\u514b|\u6beb\u514b|\u5ea6|\u5206\u949f|\u516c\u5206|\u79d2|\u6210|\u500d|\u5c42|\u9636|\u7ea7|\u5929|\u5c0f\u65f6|\u7c73|\u5bf8|\u6beb\u7c73|%)|\u767e\u5206\u4e4b[\u96f6\u3007\u4e00\u4e8c\u4e24\u4e09\u56db\u4e94\u516d\u4e03\u516b\u4e5d\u5341\u767e\u5343\u4e070-9.]+)/gu;
const RE_SPEECH_INTERRUPTION = /\u2026|\u2014\u2014|\.{3,}/u;
const RE_CLAUSE_SPLITTER = /[\uff0c,\u3002\uff1b;\uff01!\uff1f?]+/u;

// 朱雀 0.5817 vs 0.3726 同章紧邻真值 A/B 对照沉淀的四大跨题材低 PPL 模板探针常量
// 1) 开篇觉醒/重生/穿越履历四件套（猛地睁眼 + 生理苦味/发怔 + 上辈子/前世总括回到某年）
const RE_AWAKEN_EYE =
  /\u731b\u5730\u7741\u5f00|\u9aa4\u7136\u7741\u5f00|\u7741\u5f00\u773c|\u7741\u5f00\u53cc\u7738|\u7741\u5f00\u53cc\u773c|\u4e00\u7741\u773c|\u518d\u7741\u773c/gu;
const RE_AWAKEN_DAZE =
  /\u6014\u4e86|\u6123\u4e86|\u5446\u4e86|\u604d\u60da\u4e86|\u56de\u8fc7\u795e|\u5934\u75db\u6b32\u88c2|\u5316\u4e0d\u5f00\u7684\u82e6\u5473|\u6d88\u6bd2\u6c34\u5473/gu;
const RE_AWAKEN_PAST_LIFE = /\u4e0a\u8f88\u5b50|\u524d\u4e16|\u4e0a\u4e00\u4e16/gu;
const RE_AWAKEN_TIME_RETURN =
  /\u56de\u5230|\u91cd\u751f|\u7a7f\u8d8a|\u7a7f\u5230|\u7a7f\u6210|\u91cd\u6d3b/gu;
// 无“睁眼”版全知旁白重生/穿越百科梗概宣言探针（校准自 16:06 0.4386 vs 0.6461 毒丸迁移受控真值）
const RE_LIFESPAN_EXPERIENCE =
  /(?:\u51e0\u5341\u5e74|\u5341\u51e0\u5e74|\u4e8c\u5341\u5e74|\u4e09\u5341\u5e74|\u56db\u5341\u5e74|\u4e94\u5341\u5e74|\u516d\u5341\u5e74|\u534a\u8f88\u5b50|\u4e00\u8f88\u5b50|\u5927\u534a\u8f88\u5b50|\u6570\u5341\u8f7d|\d{2}\u5e74)/u;
const RE_REBIRTH_RETURN_CLAUSE =
  /(?:\u91cd\u6d3b\u56de|\u91cd\u751f\u56de|\u7a7f\u56de|\u7a7f\u8d8a\u56de|\u91cd\u6d3b\u5230|\u91cd\u751f\u5230|\u7a7f\u8d8a\u5230|\u7a7f\u5230)[^\u3002\uff01\uff1f\r\n]{0,24}(?:\u5e74|\u5c81|\u6625|\u590f|\u79cb|\u51ac|\u65f6\u4ee3|\u5e74\u4ee3|\u5bb6\u91cc|\u5c4b|\u65f6\u5019|\u90a3\u5929|\u8fd9\u5929)|(?:\u56de\u5230|\u9000\u56de)[^\u3002\uff01\uff1f\r\n]{0,20}(?:[\u96f6\u3007\u4e00\u4e8c\u4e09\u56db\u4e94\u516d\u4e03\u516b\u4e5d\u53410-9]{2,4}\u5e74|[\u4e00\u4e8c\u4e09\u56db\u4e94\u516d\u4e03\u516b\u4e5d\u53410-9]{1,3}\u5c81|\u5e74\u4ee3|\u5e74\u8f7b\u65f6|\u5c0f\u65f6\u5019|\u672a\u5ac1\u65f6)/u;
const RE_REBIRTH_ANCHOR =
  /(?:\u91cd\u6d3b|\u91cd\u751f|\u7a7f\u8d8a|\u7a7f\u56de|\u524d\u4e16|\u4e0a\u8f88\u5b50|\u4e0a\u4e00\u4e16)/u;
const RE_PAST_FOLLY_GIVEAWAY =
  /(?:\u4e0a\u56de|\u90a3\u56de|\u4e0a\u8f88\u5b50|\u524d\u4e16|\u4e0a\u4e00\u4e16)[^\u3002\uff01\uff1f\r\n]{0,28}(?:\u7cca\u6d82|\u660f\u4e86\u5934|\u614c\u4e86\u795e|\u542c\u4fe1|\u8f7b\u4fe1|\u4fe1\u4e86)[^\u3002\uff01\uff1f\r\n]{0,48}(?:\u4ea4\u4e86\u51fa\u53bb|\u4ea4\u51fa\u53bb|\u54c4\u4e86\u53bb|\u9a97\u4e86\u53bb|\u8ba9\u4e86\u51fa\u53bb|\u8ba9\u51fa\u53bb|\u677e\u4e86\u624b|\u62f1\u624b)/u;
// 堵死“重活一世”换皮成“记着那场噩梦 + 梦里头救命钱/名额/家产让人哄走”的预知噩梦梗概逃逸（校准自 18:22 0.6579 受控真值）
const RE_PROPHETIC_DREAM_RECALL =
  /(?:\u8bb0\u7740|\u60f3\u8d77|\u8bb0\u8d77|\u5fd8\u4e0d\u4e86|\u8111\u5b50\u91cc\u5168\u662f)[^\u3002\uff01\uff1f\r\n]{0,24}(?:\u90a3\u573a|\u4e00\u573a|\u521a\u624d|\u8ff7\u7cca|\u9ad8\u70e7|\u660f\u7761)[^\u3002\uff01\uff1f\r\n]{0,16}(?:\u5669\u68a6|\u602a\u68a6)|(?:\u521a\u624d|\u8ff7\u7cca|\u9ad8\u70e7|\u660f\u7761|\u90a3\u573a|\u4e00\u573a)[^\u3002\uff01\uff1f\r\n]{0,16}(?:\u5669\u68a6|\u602a\u68a6)[^\u3002\uff01\uff1f\r\n]{0,16}(?:\u8bb0\u7740|\u6897\u5728|\u5386\u5386\u5728\u76ee|\u6ca1\u6563)/u;
const RE_PROPHETIC_DREAM_LOSS =
  /(?:\u68a6\u91cc\u5934?|\u68a6\u4e2d)[^\u3002\uff01\uff1f\r\n]{0,44}(?:\u6551\u547d\u94b1|\u540d\u989d|\u5bb6\u4ea7|\u623f\u4ea7|\u5de5\u4f4d|\u5730\u5951|\u5a5a\u7ea6|\u629a\u6064|\u6551\u6d4e|\u5168\u5bb6\u4eba|\u4e00\u5bb6\u4eba)[^\u3002\uff01\uff1f\r\n]{0,36}(?:\u54c4\u8d70|\u9a97\u8d70|\u62a2\u8d70|\u593a\u8d70|\u4ea4\u4e86?\u51fa\u53bb|\u8ba9\u4e86?\u51fa\u53bb|\u8d25\u5149|\u51d1\u4e0d\u51fa|\u843d\u5230|\u541e\u4e86)/u;
// 连续 >=3 段纯叙述 NNN (>=220 字) 静态灵堂/容器清点 + 触物追忆团块三类信号簇（校准自 18:22 Ch1 0.6579 与 14:01 Ch2 Seg7 0.6186）
const RE_STATIC_LUMP_MOURNING =
  /\u9057\u50cf|\u5934\u4e03|\u7075\u5802|\u767d\u7eb8\u82b1|\u724c\u4f4d|\u7075\u724c|\u9ed1\u767d\u7167/gu;
const RE_STATIC_LUMP_CONTAINER =
  /\u62bd\u5c49|\u76d2\u5e95|\u94c1\u76ae\u76d2|\u6728\u5323|\u5323\u5e95|\u7bb1\u5e95|\u7bb1\u5b50\u5185\u4fa7|\u683c\u5b50\u91cc|\u67dc\u9876|\u5b58\u6298|\u5de5\u5177\u7bb1|\u4fee\u8868\u7bb1|\u836f\u7bb1|\u6253\u5f00[^\u3002\uff0c,\r\n]{0,14}(?:\u7bb1|\u76d2|\u5323|\u67dc)/gu;
const RE_STATIC_LUMP_RETROSPECT =
  /(?:\u6478\u7740|\u76ef\u7740|\u770b\u7740|\u6469\u6332)[^\u3002\uff01\uff1f\r\n]{0,18}(?:\u8bb0\u7740|\u60f3\u8d77|\u8bb0\u8d77|\u56de\u60f3)|\u5c0f\u65f6\u5019[^\u3002\uff01\uff1f\r\n]{0,18}\u603b|\u6253\u4ed6\u8bb0\u4e8b\u8d77|\u6253\u5979\u8bb0\u4e8b\u8d77|\u5669\u68a6|\u68a6\u91cc|\u4e0a\u8f88\u5b50|\u524d\u4e16/gu;
const RE_STAGE_COLON_LEAD =
  /[\uff0c,][^\u3002\uff01\uff1f\u201c\u300c\r\n]{2,26}[\uff1a:]\s*[\u201c\u300c]/u;

// 2) 扫描仪逐栏念单据/名片/面板版面方位枚举（单段叙述层独立命中 >=2 处即构成 OCR 说明书播报）
const RE_DOC_OCR_COL_FIELD =
  /(?:[^\s\uff0c\u3002\uff01\uff1f\uff1b\uff1a\r\n\u201c\u201d\u300c\u300d]{1,10}\u680f|\u90a3\u4e00\u680f|\u8fd9\u4e00\u680f|\u7b2c\u4e00\u680f|\u7b2c\u4e8c\u680f|\u6700\u540e\u4e00\u680f|\u5907\u6ce8\u680f|\u9274\u5b9a\u680f|\u7b7e\u540d\u680f)[^\uff0c\u3002\uff01\uff1f\r\n]{0,12}(?:\u586b\u7740|\u5199\u7740|\u5370\u7740|\u7b7e\u7740|\u6ce8\u7740|\u6ce8\u660e|\u76d6\u7740|\u7a7a\u7740|\u7559\u7740|\u753b\u7740|\u586b\u7684)/gu;
const RE_DOC_OCR_POS_FIELD =
  /(?:\u4e0a\u9762\u90a3\u5f20|\u5e95\u4e0b\u90a3\u5f20|\u6b63\u9762|\u80cc\u9762|\u53cd\u9762|\u6761\u5b50\u5e95\u4e0b|\u6761\u5b50\u672b\u5c3e|\u6761\u5b50\u6700\u5e95\u4e0b|\u7eb8\u6761\u5e95\u4e0b|\u5355\u5b50\u5e95\u4e0b|\u6700\u5e95\u4e0b|\u6700\u4e0a\u5934|\u53f3\u4e0a\u89d2|\u53f3\u4e0b\u89d2|\u5de6\u4e0b\u89d2|\u5de6\u4e0a\u89d2|\u540e\u5934\u8fd8|\u672b\u5c3e\u8fd8|\u5e95\u4e0b\u8fd8|\u65e5\u6233\u5e95\u4e0b)[^\uff0c\u3002\uff01\uff1f\r\n]{0,16}(?:\u5199\u7740|\u5370\u7740|\u586b\u7740|\u76d6\u7740|\u5708\u4e86|\u5708\u7740|\u62ec\u4e86|\u62ec\u7740|\u753b\u4e86|\u6ce8\u660e|\u8ba4\u51fa|\u5199\u5f97\u6e05\u695a)/gu;
const RE_DOC_OCR_LINE_FIELD =
  /(?:\u5e95\u4e0b|\u4e0a\u5934|\u80cc\u9762|\u672b\u5c3e)(?:\u540c\u6837)?(?:\u5199\u7740|\u5370\u7740|\u586b\u7740|\u6ce8\u660e)|(?:\u5708\u4e86|\u62ec\u4e86|\u5370\u7740|\u5199\u7740)\u4e00\u884c(?:\u5c0f)?\u5b57/gu;

// 3) 限知视角内贴百科人物卡年龄/身份标签（如“十四岁妹妹的脑门”“十九岁的堂弟”“五十来岁的港商”“四十出头，留着”）
const RE_CHARACTER_CARD_PREFIX =
  /(?:(?:[\u4e00\u4e8c\u4e09\u56db\u4e94\u516d\u4e03\u516b\u4e5d]?\u5341[\u4e00\u4e8c\u4e09\u56db\u4e94\u516d\u4e03\u516b\u4e5d]?|[\u4e8c\u4e09\u56db\u4e94\u516d\u4e03\u516b\u4e5d]\u5341)(?:\u6765|\u591a)?\u5c81(?:\u51fa\u5934|\u4e0a\u4e0b|\u5de6\u53f3)?|(?:[\u4e8c\u4e09\u56db\u4e94\u516d\u4e03\u516b\u4e5d]\u5341)(?:\u51fa\u5934|\u6765\u5c81|\u591a\u5c81|\u4e0a\u4e0b|\u5f00\u5916)|[\u4e09\u56db\u4e94\u516d\u4e03]\u65ec|\d{1,2}\s*\u5c81(?:\u51fa\u5934|\u4e0a\u4e0b|\u5de6\u53f3)?)\u7684?(?:\u59b9\u59b9|\u5f1f\u5f1f|\u59d0\u59d0|\u54e5\u54e5|\u5802\u5f1f|\u5802\u54e5|\u5802\u59b9|\u5802\u59d0|\u8868\u5f1f|\u8868\u54e5|\u8868\u59b9|\u8868\u59d0|\u5e08\u59b9|\u5e08\u5f1f|\u5e08\u59d0|\u5e08\u5144|\u5e08\u4f84|\u5f1f\u5b50|\u5f92\u5f1f|\u4e49\u59b9|\u4e49\u5f1f|\u4f84\u5b50|\u4f84\u5973|\u5916\u7525|\u95fa\u5973|\u5973\u513f|\u513f\u5b50|\u8001\u6c49|\u8001\u5934|\u8001\u592a\u592a|\u5987\u4eba|\u6c49\u5b50|\u9752\u5e74|\u5c11\u5e74|\u5c11\u5973|\u59d1\u5a18|\u7537\u4eba|\u5973\u4eba|\u6e2f\u5546|\u5bcc\u5546|\u5916\u5546|\u5ba2\u5546|\u8001\u677f|\u5382\u957f|\u526f\u5382\u957f|\u4e3b\u4efb|\u79d1\u957f|\u7ec4\u957f|\u5e72\u4e8b|\u5e08\u5085|\u5b66\u5f92|\u638c\u67dc|\u7ba1\u4e8b|\u8001\u8005|\u4fee\u58eb|\u957f\u8001|\u638c\u95e8|\u4f8d\u5973|\u4e2b\u9b1f|\u592a\u76d1|\u5b98\u5458|\u533b\u751f|\u5927\u592b|\u62a4\u58eb|\u8b66\u5bdf|\u644a\u4e3b|\u4e2d\u5e74\u4eba)/gu;
const RE_CHARACTER_CARD_PREDICATE =
  /(?:[\u4e8c\u4e09\u56db\u4e94\u516d\u4e03\u516b\u4e5d]\u5341(?:\u51fa\u5934|\u6765\u5c81|\u591a\u5c81|\u4e0a\u4e0b|\u5f00\u5916)|[\u4e00\u4e8c\u4e09\u56db\u4e94\u516d\u4e03\u516b\u4e5d]?\u5341[\u4e00\u4e8c\u4e09\u56db\u4e94\u516d\u4e03\u516b\u4e5d]?\u5c81)[\uff0c,]\s*(?:\u7559\u7740|\u7a7f\u7740|\u7a7f\u4e00\u8eab|\u6234\u7740|\u84c4\u7740|\u68b3\u7740|\u624e\u7740|\u62ab\u7740|\u80cc\u7740|\u957f\u7740|\u751f\u5f97)/gu;

// 4) 引号冒号前连续 >=3 个分句的微动作+嗓音/呼吸生理修饰舞台导引串
const RE_MULTI_CLAUSE_LEAD_SPAN =
  /(?:^|[\u3002\uff01\uff1f!?\u201d\u300d])\s*([^\u3002\uff01\uff1f!?\r\n\u201c\u201d\u300c\u300d\uff1a:]{2,26}[\uff0c,]\s*([^\u3002\uff01\uff1f!?\r\n\u201c\u201d\u300c\u300d\uff1a:]{2,24}[\uff0c,]\s*[^\u3002\uff01\uff1f!?\r\n\u201c\u201d\u300c\u300d\uff1a:]{2,24}))[\uff1a:]\s*[\u201c\u300c]/gu;
const RE_QUOTE_LEAD_PHYSIO =
  /\u55d3\u5b50|\u55d3\u97f3|\u58f0\u97f3|\u8bed\u6c14|\u8bed\u8c03|\u547c\u5438|\u5598\u606f|\u5598\u7740|\u538b\u4f4e\u58f0\u97f3|\u4f4e\u58f0|\u5c0f\u58f0|\u54d1\u7740|\u7ea2\u7740\u773c|\u773c\u7736|\u54ac\u7740\u7259|\u98a4\u58f0|\u54fd\u54bd|\u54b3\u5f97/u;

const CH_EXCLAIM = "\uff01";
const CH_DUNHAO = "\u3001";
const RE_EM_DASH = /\u2014\u2014/gu;

const CH_DE = "\u7684";
const CH_ZHE_DEM = "\u8fd9";
const CH_NA_DEM = "\u90a3";

// 常用语法虚词、副词、人称代词、趋向词与数量词集合（用于识别无虚词硬拼的连续实词砖块）
const FUNC_CHAR_SET = new Set(
  Array.from(
    "\u7684\u5730\u5f97\u4e86\u7740\u8fc7\u5728\u628a\u88ab\u7ed9\u8ddf\u548c\u4e0e\u53ca\u6216\u5f80\u4ece\u5230\u5411\u4e4b" +
      "\u662f\u6709\u6ca1\u4e0d\u4e5f\u90fd\u5c31\u8fd8\u53c8\u624d\u521a\u6b63\u5148\u518d\u66f4\u6700\u5f88\u633a\u592a\u771f\u53ea\u5374\u4f46" +
      "\u80fd\u4f1a\u8981\u8ba9\u53eb\u53bb\u6765\u4e0a\u4e0b\u91cc\u5916\u524d\u540e\u5de6\u53f3\u5185\u4e2d\u8fb9\u597d\u5feb\u6162\u65e9\u665a\u591a\u5c11\u534a\u5168\u5404\u6bcf\u67d0\u522b\u53e6\u540c\u81ea\u76f8\u4e92" +
      "\u4f60\u6211\u4ed6\u5979\u5b83\u60a8\u54b1\u8fd9\u90a3\u54ea\u8c01\u4ec0\u600e\u5417\u5427\u554a\u5462\u5457\u5566\u561b" +
      "\u4e00\u4e8c\u4e24\u4e09\u56db\u4e94\u516d\u4e03\u516b\u4e5d\u5341\u767e\u5343\u4e07" +
      "\u4e2a\u53ea\u5f20\u5757\u4ef6\u53f0\u53e5\u58f0\u773c\u6b21\u70b9\u4e9b\u62ff\u6309\u987b\u8bf4\u770b\u95ee\u60f3\u8d70"
  )
);

// 统计字符串中的有效汉字数量
function countHanChars(text) {
  const m = String(text || "").match(RE_HAN_GLOBAL);
  return m ? m.length : 0;
}

// 统计指定单字符在文本中的出现次数
function countChar(text, target) {
  let n = 0;
  const s = String(text || "");
  for (let i = 0; i < s.length; i += 1) {
    if (s[i] === target) n += 1;
  }
  return n;
}

// 识别单个正文自然段的结构句式类别：
// N = 纯叙述段；S = 居中提示语夹心对话段；Q = 首引号单轮段；A = 动作冒号引出对话段；M = 多轮冒号复合段
export function classifyParagraphCadence(paragraphText) {
  const p = String(paragraphText || "").trim();
  if (!p) return "N";
  let openCount = 0;
  for (const ch of p) {
    if (OPEN_QUOTES.has(ch)) openCount += 1;
  }
  if (openCount === 0) return "N";
  if (RE_TRUE_SANDWICH.test(p)) return "S";
  if (openCount >= 2) return "M";
  if (OPEN_QUOTES.has(p[0])) return "Q";
  return "A";
}

// 计算五类段落结构（N / A / Q / S / M）的香农熵
export function computeCadenceEntropy(types) {
  if (!types || types.length === 0) return 0;
  const counts = { N: 0, A: 0, Q: 0, S: 0, M: 0 };
  for (const t of types) {
    const key = counts[t] !== undefined ? t : "N";
    counts[key] += 1;
  }
  const total = types.length;
  let ent = 0;
  for (const v of Object.values(counts)) {
    if (v > 0) {
      const p = v / total;
      ent -= p * Math.log(p);
    }
  }
  return Number(ent.toFixed(4));
}

// 扫描连续 >=6 个实词汉字无虚词缓冲硬拼成的修饰语砖块（每千字频次及样例）
export function measureCompoundBricks(text, exemptTerms = []) {
  let masked = String(text || "");
  for (const term of exemptTerms || []) {
    if (term && term.length >= 2) {
      masked = masked.split(term).join(" ");
    }
  }
  const nh = Math.max(countHanChars(masked), 1);
  let curLen = 0;
  let buf = "";
  let bricks = 0;
  const samples = [];
  for (const ch of masked) {
    if (RE_HAN_SINGLE.test(ch) && !FUNC_CHAR_SET.has(ch)) {
      curLen += 1;
      buf += ch;
    } else {
      if (curLen >= 6) {
        bricks += 1;
        if (samples.length < 5) samples.push(buf);
      }
      curLen = 0;
      buf = "";
    }
  }
  if (curLen >= 6) {
    bricks += 1;
    if (samples.length < 5) samples.push(buf);
  }
  return {
    bricks,
    brickPer1k: Number(((bricks * 1000) / nh).toFixed(2)),
    samples,
  };
}

// 提取带原始行号的正文自然段列表（跳过空行、Markdown 标题与分隔线）
export function extractNumberedParagraphs(rawContent) {
  const lines = String(rawContent || "").split(/\r?\n/u);
  const out = [];
  for (let idx = 0; idx < lines.length; idx += 1) {
    const trimmed = lines[idx].trim();
    if (!trimmed) continue;
    if (trimmed.startsWith("#") || /^(?:-{3,}|\*{3,}|_{3,})$/u.test(trimmed)) continue;
    const hanLen = countHanChars(trimmed);
    if (hanLen === 0) continue;
    out.push({
      line: idx + 1,
      text: trimmed,
      hanLen,
      cadenceType: classifyParagraphCadence(trimmed),
    });
  }
  return out;
}

// 扫描引号内日常对白是否混入超长公文表头、文件编号、档案书面语或分号演讲腔
export function scanQuoteBureaucraticLeaks(quotes, exemptTerms = []) {
  const hits = [];
  const rules = [
    { kind: "official_form_title", re: RE_QUOTE_OFFICIAL_FORM_TITLE },
    { kind: "policy_doc_number", re: RE_QUOTE_POLICY_DOC_NUM },
    { kind: "archival_jargon", re: RE_QUOTE_ARCHIVAL_JARGON },
    { kind: "semicolon_speech", re: RE_QUOTE_SEMICOLON_SPEECH },
  ];
  for (const rawQuote of quotes || []) {
    let masked = String(rawQuote || "");
    for (const term of exemptTerms || []) {
      if (term && term.length >= 2) {
        masked = masked.split(term).join(" ");
      }
    }
    for (const { kind, re } of rules) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(masked)) !== null) {
        hits.push({ kind, matched: m[0].slice(0, 36) });
      }
    }
  }
  return hits;
}

// 判定无对白开篇是否属于当下高危动作/环境异变的孤狼或战斗冷开篇（豁免非履历回溯型独处）
function evaluateKineticSoloExemption(text) {
  const s = String(text || "");
  const hazardHits = (s.match(RE_OPENING_KINETIC_HAZARD) || []).length;
  const retrospectHits = (s.match(RE_OPENING_STATIC_RETROSPECT) || []).length;
  return {
    exempt: hazardHits >= 3 && retrospectHits < 2,
    hazardHits,
    retrospectHits,
  };
}

// 扫描单段单对引号内超长、零打断且堆砌因果逻辑链或量化参数的“披着引号皮的说明书”
export function scanExpositoryMonologueQuotes(rawContent, options = {}) {
  const paras = Array.isArray(rawContent)
    ? rawContent
    : extractNumberedParagraphs(rawContent);
  const genreStr = String(options.genre || "").trim();
  const isCourtGenre =
    genreStr === "historical-court" || genreStr.startsWith("historical-court:");
  const minQuoteHan =
    options.minQuoteHan !== undefined && Number.isFinite(Number(options.minQuoteHan))
      ? Number(options.minQuoteHan)
      : isCourtGenre
        ? 135
        : 75;
  const exemptTerms = options.exemptTerms || [];
  const hits = [];

  for (const p of paras) {
    const quotes = String(p.text || "").match(RE_QUOTE_SPAN) || [];
    for (const rawQuote of quotes) {
      const inner = Array.from(rawQuote).slice(1, -1).join("").trim();
      if (!inner || RE_SPEECH_INTERRUPTION.test(inner)) continue;

      const hanLen = countHanChars(inner);
      if (hanLen < minQuoteHan) continue;

      const questionCount =
        countChar(inner, "\uff1f") + countChar(inner, "?");
      if (questionCount >= 2) continue;

      const clauses = inner
        .split(RE_CLAUSE_SPLITTER)
        .filter((seg) => countHanChars(seg) > 0);
      if (clauses.length < 3) continue;

      let masked = inner;
      for (const term of exemptTerms) {
        if (term && term.length >= 2) {
          masked = masked.split(term).join(" ");
        }
      }
      const logicHits = (masked.match(RE_EXPOSITORY_LOGIC) || []).length;
      const metricHits = (masked.match(RE_EXPOSITORY_METRIC) || []).length;

      if (logicHits >= 2 || metricHits >= 4) {
        const preview = Array.from(inner).slice(0, 38).join("");
        hits.push({
          line: p.line,
          hanLen,
          clauseCount: clauses.length,
          logicHits,
          metricHits,
          preview: Array.from(inner).length > 38 ? `${preview}...` : preview,
        });
      }
    }
  }

  return hits;
}

// 扫描局部 <=800 汉字窗口内是否命中“猛地睁眼+生理发怔+上辈子回到某年”四件套、无睁眼全知重生履历宣言或连续 >=2 次前世总括
export function scanTropeAwakeningSynopsis(rawContent, options = {}) {
  const paras = Array.isArray(rawContent)
    ? rawContent
    : extractNumberedParagraphs(rawContent);
  if (paras.length === 0) {
    return {
      detected: false,
      hasAwakeningTriad: false,
      hasDoublePastLifeSynopsis: false,
      hasRebirthSynopsisDeclaration: false,
      declarationLines: [],
      allDeclarationLines: [],
      eyeHits: 0,
      dazeHits: 0,
      pastLifeHits: 0,
      returnHits: 0,
      startLine: null,
      endLine: null,
    };
  }

  // 逐段扫描无需“睁眼”的单段纯叙述全知重生/穿越履历总括句（干了几十年重活回某年 / 上回糊涂听信把名额财产交了出去）
  const declarationLineSet = new Set();
  for (const p of paras) {
    const paraNarr = String(p.text || "").replace(RE_QUOTE_SPAN, " ");
    const hasLifespanReturn =
      RE_LIFESPAN_EXPERIENCE.test(paraNarr) &&
      RE_REBIRTH_RETURN_CLAUSE.test(paraNarr);
    const hasPastFollyGiveaway =
      RE_REBIRTH_ANCHOR.test(paraNarr) &&
      RE_PAST_FOLLY_GIVEAWAY.test(paraNarr);
    const hasPropheticDreamEscape =
      RE_PROPHETIC_DREAM_RECALL.test(paraNarr) &&
      RE_PROPHETIC_DREAM_LOSS.test(paraNarr);
    if (
      hasLifespanReturn ||
      hasPastFollyGiveaway ||
      hasPropheticDreamEscape
    ) {
      declarationLineSet.add(p.line);
    }
  }

  const maxSpanHan = options.maxSpanHan || 800;
  let bestMatch = null;

  for (let i = 0; i < paras.length; i += 1) {
    const spanParas = [];
    let spanHan = 0;
    for (let j = i; j < paras.length; j += 1) {
      if (spanHan >= maxSpanHan && spanParas.length >= 2) break;
      spanParas.push(paras[j]);
      spanHan += paras[j].hanLen;
    }
    const narr = spanParas
      .map((p) => String(p.text || "").replace(RE_QUOTE_SPAN, " "))
      .join("\n");
    const eyeHits = (narr.match(RE_AWAKEN_EYE) || []).length;
    const dazeHits = (narr.match(RE_AWAKEN_DAZE) || []).length;
    const pastLifeHits = (narr.match(RE_AWAKEN_PAST_LIFE) || []).length;
    const returnHits = (narr.match(RE_AWAKEN_TIME_RETURN) || []).length;
    const spanDeclarationLines = spanParas
      .filter((p) => declarationLineSet.has(p.line))
      .map((p) => p.line);

    const hasAwakeningTriad =
      eyeHits >= 1 &&
      pastLifeHits >= 1 &&
      returnHits >= 1 &&
      (dazeHits >= 1 || eyeHits >= 2);
    const hasDoublePastLifeSynopsis = pastLifeHits >= 2;
    const hasRebirthSynopsisDeclaration = spanDeclarationLines.length > 0;

    if (
      hasAwakeningTriad ||
      hasDoublePastLifeSynopsis ||
      hasRebirthSynopsisDeclaration
    ) {
      bestMatch = {
        detected: true,
        hasAwakeningTriad,
        hasDoublePastLifeSynopsis,
        hasRebirthSynopsisDeclaration,
        declarationLines: spanDeclarationLines,
        allDeclarationLines: Array.from(declarationLineSet),
        eyeHits,
        dazeHits,
        pastLifeHits,
        returnHits,
        startLine: hasRebirthSynopsisDeclaration
          ? spanDeclarationLines[0]
          : spanParas[0].line,
        endLine: hasRebirthSynopsisDeclaration
          ? spanDeclarationLines[spanDeclarationLines.length - 1]
          : spanParas[spanParas.length - 1].line,
      };
      break;
    }
  }

  if (bestMatch) return bestMatch;

  const fullNarr = paras
    .map((p) => String(p.text || "").replace(RE_QUOTE_SPAN, " "))
    .join("\n");
  return {
    detected: false,
    hasAwakeningTriad: false,
    hasDoublePastLifeSynopsis: false,
    hasRebirthSynopsisDeclaration: false,
    declarationLines: [],
    allDeclarationLines: Array.from(declarationLineSet),
    eyeHits: (fullNarr.match(RE_AWAKEN_EYE) || []).length,
    dazeHits: (fullNarr.match(RE_AWAKEN_DAZE) || []).length,
    pastLifeHits: (fullNarr.match(RE_AWAKEN_PAST_LIFE) || []).length,
    returnHits: (fullNarr.match(RE_AWAKEN_TIME_RETURN) || []).length,
    startLine: null,
    endLine: null,
  };
}

// 扫描单段叙述层对纸面单据/名片/面板做 >=2 处独立版面字段方位的扫描仪逐栏 OCR 播报
export function scanDocumentOcrReadouts(rawContent, exemptTerms = []) {
  const paras = Array.isArray(rawContent)
    ? rawContent
    : extractNumberedParagraphs(rawContent);
  const rules = [
    RE_DOC_OCR_COL_FIELD,
    RE_DOC_OCR_POS_FIELD,
    RE_DOC_OCR_LINE_FIELD,
  ];
  const out = [];

  for (const p of paras) {
    let narr = String(p.text || "").replace(RE_QUOTE_SPAN, " ");
    for (const term of exemptTerms || []) {
      if (term && term.length >= 2) {
        narr = narr.split(term).join(" ");
      }
    }
    const rawSpans = [];
    for (const re of rules) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(narr)) !== null) {
        rawSpans.push({
          start: m.index,
          end: m.index + m[0].length,
          text: m[0].trim().slice(0, 36),
        });
      }
    }
    if (rawSpans.length < 2) continue;

    // 按偏移量区间去重合并，确保单段内必须存在 >=2 处互不重叠的独立版面方位枚举才报警
    rawSpans.sort((a, b) => a.start - b.start || b.end - a.end);
    const nonOverlapping = [];
    for (const sp of rawSpans) {
      const prev = nonOverlapping[nonOverlapping.length - 1];
      if (!prev || sp.start >= prev.end) {
        nonOverlapping.push(sp);
      }
    }
    if (nonOverlapping.length >= 2) {
      out.push({
        line: p.line,
        hitCount: nonOverlapping.length,
        samples: nonOverlapping.slice(0, 4).map((s) => s.text),
      });
    }
  }
  return out;
}

// 扫描限知视角叙述层内生硬塞入的“[年龄段]+(的)+[亲属/职务/身份]”百科人物卡贴牌句
export function scanCharacterCardTags(rawContent, exemptTerms = []) {
  const paras = Array.isArray(rawContent)
    ? rawContent
    : extractNumberedParagraphs(rawContent);
  const rules = [RE_CHARACTER_CARD_PREFIX, RE_CHARACTER_CARD_PREDICATE];
  const hits = [];

  for (const p of paras) {
    let narr = String(p.text || "").replace(RE_QUOTE_SPAN, " ");
    for (const term of exemptTerms || []) {
      if (term && term.length >= 2) {
        narr = narr.split(term).join(" ");
      }
    }
    const rawSpans = [];
    for (const re of rules) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(narr)) !== null) {
        rawSpans.push({
          start: m.index,
          end: m.index + m[0].length,
          matched: m[0].trim().slice(0, 32),
        });
      }
    }
    rawSpans.sort((a, b) => a.start - b.start || b.end - a.end);
    for (let idx = 0; idx < rawSpans.length; idx += 1) {
      if (idx === 0 || rawSpans[idx].start >= rawSpans[idx - 1].end) {
        hits.push({ line: p.line, matched: rawSpans[idx].matched });
      }
    }
  }
  return hits;
}

// 扫描引号冒号前连续 >=3 个分句的“动作1，动作2，嗓音/呼吸生理修饰3：”舞台导引串
export function scanMultiClauseQuoteLeads(rawContent) {
  const paras = Array.isArray(rawContent)
    ? rawContent
    : extractNumberedParagraphs(rawContent);
  const hits = [];

  for (const p of paras) {
    const text = String(p.text || "");
    RE_MULTI_CLAUSE_LEAD_SPAN.lastIndex = 0;
    let m;
    while ((m = RE_MULTI_CLAUSE_LEAD_SPAN.exec(text)) !== null) {
      const fullLead = m[1] || "";
      const tailTwoClauses = m[2] || "";
      if (RE_QUOTE_LEAD_PHYSIO.test(tailTwoClauses)) {
        hits.push({
          line: p.line,
          matched: fullLead.trim().slice(0, 44),
        });
      }
    }
  }
  return hits;
}

// 扫描句号硬劈的“根本不是A。是B。”与“并没有A。只是B。”悬疑对比修辞（叙述层）
export function scanSplitContrastRhetoric(rawContent, exemptTerms = []) {
  const paras = Array.isArray(rawContent)
    ? rawContent
    : extractNumberedParagraphs(rawContent);
  const hits = [];
  for (const p of paras) {
    let narr = String(p.text || "").replace(RE_QUOTE_SPAN, " ");
    for (const term of exemptTerms || []) {
      if (term && term.length >= 2) narr = narr.split(term).join(" ");
    }
    RE_SPLIT_CONTRAST_RHETORIC.lastIndex = 0;
    let m;
    while ((m = RE_SPLIT_CONTRAST_RHETORIC.exec(narr)) !== null) {
      hits.push({ line: p.line, matched: m[0].trim().slice(0, 40) });
    }
  }
  return hits;
}

// 扫描独处短引号自言自语念线索词后紧跟屏住呼吸/指尖发凉/心头一跳等生理惊悚模板
export function scanSoloClueMutters(rawContent) {
  const paras = Array.isArray(rawContent)
    ? rawContent
    : extractNumberedParagraphs(rawContent);
  const hits = [];
  for (const p of paras) {
    const text = String(p.text || "");
    RE_SOLO_CLUE_MUTTER.lastIndex = 0;
    let m;
    while ((m = RE_SOLO_CLUE_MUTTER.exec(text)) !== null) {
      hits.push({ line: p.line, matched: m[0].trim().slice(0, 40) });
    }
  }
  return hits;
}

// 扫描穿堂风吹纸轻响、窗外掠过雪白车灯、发动机声由远及近等电影预告片音效灯光转场套话
export function scanCinematicTrailerFraming(rawContent, exemptTerms = []) {
  const paras = Array.isArray(rawContent)
    ? rawContent
    : extractNumberedParagraphs(rawContent);
  const hits = [];
  for (const p of paras) {
    let narr = String(p.text || "").replace(RE_QUOTE_SPAN, " ");
    for (const term of exemptTerms || []) {
      if (term && term.length >= 2) narr = narr.split(term).join(" ");
    }
    RE_CINEMATIC_TRAILER_FRAMING.lastIndex = 0;
    let m;
    while ((m = RE_CINEMATIC_TRAILER_FRAMING.exec(narr)) !== null) {
      hits.push({ line: p.line, matched: m[0].trim().slice(0, 44) });
    }
  }
  return hits;
}

// 扫描任意位置连续 >=3 段纯叙述 NNN（累计有效汉字 >=220 字且非高危即时动作险境）同时命中 >=2 类静态灵堂/容器清点或触物追忆信号的静态回溯团块
export function scanStaticRetrospectLumps(rawContent, options = {}) {
  const paras = Array.isArray(rawContent)
    ? rawContent
    : extractNumberedParagraphs(rawContent);
  const minRunParas =
    typeof options === "object" && options !== null && options.minRunParas
      ? Number(options.minRunParas)
      : 3;
  const minRunHan =
    typeof options === "object" && options !== null && options.minRunHan
      ? Number(options.minRunHan)
      : 220;
  const lumps = [];

  let i = 0;
  while (i < paras.length) {
    if (paras[i].cadenceType !== "N") {
      i += 1;
      continue;
    }
    let j = i;
    while (j < paras.length && paras[j].cadenceType === "N") {
      j += 1;
    }
    const run = paras.slice(i, j);
    const hanChars = run.reduce((acc, p) => acc + p.hanLen, 0);
    if (run.length >= minRunParas && hanChars >= minRunHan) {
      const joinedText = run.map((p) => p.text).join("\n");
      const narrOnly = run
        .map((p) => String(p.text || "").replace(RE_QUOTE_SPAN, " "))
        .join("\n");
      if (!evaluateKineticSoloExemption(joinedText).exempt) {
        const mourningMatches = narrOnly.match(RE_STATIC_LUMP_MOURNING) || [];
        const containerMatches = narrOnly.match(RE_STATIC_LUMP_CONTAINER) || [];
        const retrospectMatches =
          narrOnly.match(RE_STATIC_LUMP_RETROSPECT) || [];
        const matchedFamilies = [];
        if (mourningMatches.length > 0) {
          matchedFamilies.push("mourning_backdrop");
        }
        if (containerMatches.length > 0) {
          matchedFamilies.push("container_inventory");
        }
        if (retrospectMatches.length > 0) {
          matchedFamilies.push("tactile_retrospect");
        }
        if (matchedFamilies.length >= 2) {
          const samples = [
            ...mourningMatches.slice(0, 2),
            ...containerMatches.slice(0, 2),
            ...retrospectMatches.slice(0, 2),
          ].slice(0, 5);
          lumps.push({
            line: run[0].line,
            startLine: run[0].line,
            endLine: run[run.length - 1].line,
            paragraphCount: run.length,
            hanChars,
            familyCount: matchedFamilies.length,
            matchedFamilies,
            samples,
          });
        }
      }
    }
    i = j;
  }
  return lumps;
}

// 计算 200 汉字滑窗不重复率 MATTR-200 与 120 汉字局部双字词复现率 bigramEcho120
function measureLexicalEchoMetrics(hanSeq) {
  const n = hanSeq.length;
  if (n === 0) {
    return { mattr200: 0, bigramEcho120: 0 };
  }
  let ttr200Sum = 0;
  let ttr200Wins = 0;
  for (let idx = 0; idx + 200 <= n; idx += 40) {
    ttr200Sum += new Set(hanSeq.slice(idx, idx + 200)).size / 200;
    ttr200Wins += 1;
  }
  const mattr200 = Number(
    (
      ttr200Wins > 0
        ? ttr200Sum / ttr200Wins
        : new Set(hanSeq).size / Math.max(1, n)
    ).toFixed(3)
  );

  if (n < 6) {
    return { mattr200, bigramEcho120: 0 };
  }
  const totalBigrams = n - 1;
  let echoed = 0;
  for (let i = 2; i < totalBigrams; i += 1) {
    const bg = hanSeq[i] + hanSeq[i + 1];
    const startLookback = Math.max(0, i - 120);
    for (let j = startLookback; j <= i - 2; j += 1) {
      if (hanSeq[j] === hanSeq[i] && hanSeq[j + 1] === hanSeq[i + 1]) {
        echoed += 1;
        break;
      }
    }
  }
  const bigramEcho120 = Number((echoed / totalBigrams).toFixed(4));
  return { mattr200, bigramEcho120 };
}

// 评估单个窗口的确定性布尔结构病灶门控（100% 确定性结构探针，彻底废除手工线性权重伪概率公式）
export function evaluateWindowSlice(paras, exemptTerms = [], evalOpts = {}) {
  const joined = paras.map((p) => p.text).join("\n");
  const totalHan = Math.max(
    paras.reduce((acc, p) => acc + p.hanLen, 0),
    1
  );
  const types = paras.map((p) => p.cadenceType);
  const nPara = paras.length;
  const sCount = types.filter((t) => t === "S").length;
  const nCount = types.filter((t) => t === "N").length;

  const sandwichRatio = sCount / nPara;
  const cadenceEntropy = computeCadenceEntropy(types);

  // 统计连续夹心段、连续动作冒号段与连续纯叙述段的最大连击数
  let maxSandwichStreak = 0;
  let maxActionColonStreak = 0;
  let maxNarrationStreak = 0;
  let curS = 0;
  let curA = 0;
  let curN = 0;
  for (const t of types) {
    curS = t === "S" ? curS + 1 : 0;
    curA = t === "A" ? curA + 1 : 0;
    curN = t === "N" ? curN + 1 : 0;
    if (curS > maxSandwichStreak) maxSandwichStreak = curS;
    if (curA > maxActionColonStreak) maxActionColonStreak = curA;
    if (curN > maxNarrationStreak) maxNarrationStreak = curN;
  }

  // 统计引号外叙述层的“这/那”与“的”，但以整窗有效汉字为分母，避免高对白段因叙述字数过少产生小分母放大误报
  const dePer100 = Number(((countChar(joined, CH_DE) * 100) / totalHan).toFixed(2));
  const narrationOnly = joined.replace(RE_QUOTE_SPAN, " ");
  const narrHan = countHanChars(narrationOnly);
  const narrDePer100 =
    narrHan >= 80
      ? Number(((countChar(narrationOnly, CH_DE) * 100) / narrHan).toFixed(2))
      : dePer100;
  const demonsPer100 = Number(
    (
      ((countChar(narrationOnly, CH_ZHE_DEM) + countChar(narrationOnly, CH_NA_DEM)) *
        100) /
      totalHan
    ).toFixed(2)
  );

  const quotedMatches = joined.match(RE_QUOTE_SPAN) || [];
  const quotedHan = quotedMatches.reduce((acc, q) => acc + countHanChars(q), 0);
  const quoteCharRatio = Number((quotedHan / totalHan).toFixed(3));
  const isHighDialogueOral = quoteCharRatio >= 0.45;

  const sents = joined
    .split(RE_SENT_SPLIT)
    .map((s) => countHanChars(s))
    .filter((len) => len > 0);
  const sentMean =
    sents.length > 0
      ? Number((sents.reduce((a, b) => a + b, 0) / sents.length).toFixed(1))
      : totalHan;
  // 检测“匀速中长句滑梯”：整窗 >=6 句大多挤在 24-50 字匀速带且零 <=12 字短切气口
  const midBandSentCount = sents.filter((len) => len >= 24 && len <= 50).length;
  const shortCutSentCount = sents.filter((len) => len <= 12).length;
  const midBandSentRatio =
    sents.length > 0 ? Number((midBandSentCount / sents.length).toFixed(3)) : 0;
  const isMidbandGlide =
    sents.length >= 6 && midBandSentRatio >= 0.68 && shortCutSentCount === 0;
  const paraMean = Number((totalHan / nPara).toFixed(1));
  const paraVariance =
    paras.reduce((acc, p) => acc + (p.hanLen - totalHan / nPara) ** 2, 0) /
    Math.max(1, nPara);
  const paraLenCV = Number(
    (Math.sqrt(paraVariance) / Math.max(1, totalHan / nPara)).toFixed(3)
  );

  const periodQuoteMatches = joined.match(RE_PERIOD_BEFORE_QUOTE) || [];
  const periodQuoteCount = periodQuoteMatches.length;
  const hybridSandwichCount = (joined.match(RE_HYBRID_PERIOD_SANDWICH) || []).length;
  const colonNewlineCount = (joined.match(RE_COLON_NEWLINE_QUOTE) || []).length;
  const exclaimPer100 = Number(
    ((countChar(joined, CH_EXCLAIM) * 100) / totalHan).toFixed(2)
  );
  const dunhaoPer100 = Number(
    ((countChar(joined, CH_DUNHAO) * 100) / totalHan).toFixed(2)
  );
  const dashCount = (joined.match(RE_EM_DASH) || []).length;

  // 计算 80 汉字局部滑窗不重复率 MATTR-80 与 200 字局部复现饥饿度
  const hanSeq = joined.match(RE_HAN_GLOBAL) || [];
  let ttrSum = 0;
  let ttrWindows = 0;
  for (let idx = 0; idx + 80 <= hanSeq.length; idx += 20) {
    ttrSum += new Set(hanSeq.slice(idx, idx + 80)).size / 80;
    ttrWindows += 1;
  }
  const mattr80 = Number(
    (
      ttrWindows > 0
        ? ttrSum / ttrWindows
        : new Set(hanSeq).size / Math.max(1, hanSeq.length)
    ).toFixed(3)
  );
  const { mattr200, bigramEcho120 } = measureLexicalEchoMetrics(hanSeq);
  const isLexicalEchoStarved =
    hanSeq.length >= 200 && mattr200 > 0.725 && bigramEcho120 < 0.022;

  const genreStr = String(evalOpts.genre || "").trim();
  const isCourtGenre =
    genreStr === "historical-court" || genreStr.startsWith("historical-court:");

  const quoteBureaucraticHits = scanQuoteBureaucraticLeaks(
    quotedMatches,
    exemptTerms
  );
  const bureaucraticQuoteCount = quoteBureaucraticHits.length;
  const expositoryQuoteHits = scanExpositoryMonologueQuotes(paras, {
    genre: evalOpts.genre,
    minQuoteHan: evalOpts.minExpositoryQuoteHan,
    exemptTerms,
  });
  const expositoryQuoteCount = expositoryQuoteHits.length;

  // 四大朱雀 0.5817 vs 0.3726 与 16:06 0.4386 vs 0.6461 实测低 PPL 模板簇扫描
  const windowTropeAwakening = scanTropeAwakeningSynopsis(paras);
  const hasRebirthSynopsisDeclaration = Boolean(
    windowTropeAwakening.hasRebirthSynopsisDeclaration
  );
  const hasTropeAwakening =
    windowTropeAwakening.detected ||
    hasRebirthSynopsisDeclaration ||
    (Boolean(evalOpts.isOpeningWindow) &&
      Boolean(evalOpts.openingTropeAwakeningDetected));
  const documentOcrHits = scanDocumentOcrReadouts(paras, exemptTerms);
  const documentOcrCount = documentOcrHits.length;
  const characterCardHits = scanCharacterCardTags(paras, exemptTerms);
  const characterCardCount = characterCardHits.length;
  const multiClauseLeadHits = scanMultiClauseQuoteLeads(paras);
  const multiClauseLeadCount = multiClauseLeadHits.length;
  const splitContrastHits = scanSplitContrastRhetoric(paras, exemptTerms);
  const splitContrastCount = splitContrastHits.length;
  const soloClueMutterHits = scanSoloClueMutters(paras);
  const soloClueMutterCount = soloClueMutterHits.length;
  const cinematicFramingHits = scanCinematicTrailerFraming(paras, exemptTerms);
  const cinematicFramingCount = cinematicFramingHits.length;
  const localStaticLumps = scanStaticRetrospectLumps(paras);
  const inheritedStaticLumps = Array.isArray(evalOpts.chapterStaticLumps)
    ? evalOpts.chapterStaticLumps.filter((lp) => {
        const overlapParas = paras.filter(
          (p) => p.line >= lp.startLine && p.line <= lp.endLine
        ).length;
        return overlapParas >= Math.min(3, lp.paragraphCount);
      })
    : [];
  const staticRetrospectLumpHits =
    localStaticLumps.length > 0 ? localStaticLumps : inheritedStaticLumps;
  const staticRetrospectLumpCount = staticRetrospectLumpHits.length;

  const windowKinetic = evaluateKineticSoloExemption(joined);
  const openingDumpEligible =
    evalOpts.openingSoloDumpDetected !== undefined
      ? Boolean(evalOpts.openingSoloDumpDetected)
      : totalHan >= 200;
  const isOpeningSoloDump =
    Boolean(evalOpts.isOpeningWindow) &&
    openingDumpEligible &&
    maxNarrationStreak >= 4 &&
    quoteCharRatio < 0.2 &&
    !windowKinetic.exempt;

  // 对全文（含引号对白）统一扫描连续 >=6 个实词汉字硬拼砖块，堵死借引号偷塞书面说明书的避风港
  const rawBricks = measureCompoundBricks(joined, exemptTerms);
  const brickSamples = rawBricks.samples;
  const brickPer1k = Number(((rawBricks.bricks * 1000) / totalHan).toFixed(2));
  const isCompoundBricks = brickPer1k > 18;

  // 统计叙述层用力过猛套词密度、微表情舞台腔、切镜套话与面板读数泄漏
  const intensifierMatches = narrationOnly.match(RE_MELODRAMA_INTENSIFIER) || [];
  const intensifierHits = intensifierMatches.length;
  const intensifierPer1k = Number(((intensifierHits * 1000) / totalHan).toFixed(2));
  const somaticHits = (narrationOnly.match(RE_SOMATIC_STAGE_ACTING) || []).length;
  const somaticPer1k = Number(((somaticHits * 1000) / totalHan).toFixed(2));
  const cutawayHits = (narrationOnly.match(RE_CUTAWAY_SPIT_TAKE) || []).length;
  const systemBracketLines = paras.filter((p) =>
    RE_STANDALONE_SYSTEM_BRACKET.test(p.text)
  ).length;
  const telemetryHits = (narrationOnly.match(RE_UNBRACKETED_TELEMETRY) || []).length;

  const isMelodramaStack = intensifierHits >= 3 && intensifierPer1k > 7.5;
  // 校准自 10 段朱雀真值：单窗命中 >=2 处戏剧生理紧绷套词（且局部密度 >=3.0/千字防整章跨距误拼）即构成强结构病灶
  const isSomaticStage = somaticHits >= 2 && somaticPer1k >= 3.0;
  const hasSystemTelemetryLeak = systemBracketLines >= 2 || telemetryHits >= 1;

  // 高危受阻动作纯旁白豁免：仅豁免零滥情堆叠、零舞台套词、零面板泄漏且无长句砖块滑行的真危机动作场
  const isKineticWallExempt =
    windowKinetic.exempt &&
    !isMelodramaStack &&
    !isSomaticStage &&
    !hasSystemTelemetryLeak &&
    !isMidbandGlide &&
    !isCompoundBricks;

  const nRatio = nCount / nPara;
  const isNarrationWall =
    nPara >= 5 &&
    nCount >= 5 &&
    nRatio >= 0.8 &&
    quoteCharRatio < 0.12 &&
    !isKineticWallExempt;
  const isUniformChunk = nPara >= 5 && paraMean >= 55 && paraLenCV < 0.24;
  const isSandwichOverload =
    maxSandwichStreak >= 3 || (nPara >= 6 && sandwichRatio >= 0.5);
  // 严格要求连续 >=5 段 AAAAA 才构成动作冒号墙，杜绝误伤 0.1549 真深绿高对白 4 段交锋
  const isActionColonWall = maxActionColonStreak >= 5;
  // 校准自 16:06 Seg 2 (0.6461) vs 0.2599 真深绿对白场：整窗 >=5 个对话段中 >=70% 为舞台动作导引/长动作尾包裹、零纯裸对白（首引号且引号外后缀 <=8 字）、>=3 段带逗号舞台铺垫动作冒号，且舞台动作挤压台词比 (<0.55) 并呈匀称豆腐块段长 (paraLenCV < 0.44)
  const dialogueParaCount = nPara - nCount;
  const isPureBareQ = (p) =>
    p.cadenceType === "Q" &&
    countHanChars(String(p.text || "").replace(RE_QUOTE_SPAN, "")) <= 8;
  const pureBareQCount = paras.filter(isPureBareQ).length;
  const stagedDialogueCount = paras.filter(
    (p) =>
      p.cadenceType === "A" ||
      p.cadenceType === "M" ||
      (p.cadenceType === "Q" && !isPureBareQ(p))
  ).length;
  const stageColonCount = paras.filter(
    (p) => p.cadenceType === "A" && RE_STAGE_COLON_LEAD.test(p.text)
  ).length;
  const isStagePreambleDominance =
    dialogueParaCount >= 5 &&
    stagedDialogueCount / dialogueParaCount >= 0.7 &&
    pureBareQCount === 0 &&
    stageColonCount >= 3 &&
    quoteCharRatio < 0.55 &&
    paraLenCV < 0.4;
  const hasConcurrentStarvationAndBricks =
    isLexicalEchoStarved && isCompoundBricks;

  // 一级强结构病灶（blockingReasons）：单条命中即确定性触发窗口报警
  const blockingReasons = [];
  let primaryBlockingFamilies = 0;

  if (isOpeningSoloDump) {
    blockingReasons.push("opening_solo_dump");
    primaryBlockingFamilies += 1;
  }
  if (hasTropeAwakening) {
    if (hasRebirthSynopsisDeclaration) {
      blockingReasons.push("rebirth_synopsis_declaration");
    }
    blockingReasons.push("trope_awakening_synopsis");
    primaryBlockingFamilies += 1;
  }
  if (staticRetrospectLumpCount > 0) {
    blockingReasons.push("static_retrospect_lump");
    primaryBlockingFamilies += 1;
  }
  if (documentOcrCount > 0) {
    blockingReasons.push("document_ocr_readout");
    primaryBlockingFamilies += 1;
  }
  if (splitContrastCount > 0) {
    blockingReasons.push("split_contrast_rhetoric");
    primaryBlockingFamilies += 1;
  }
  if (soloClueMutterCount > 0) {
    blockingReasons.push("solo_clue_mutter");
    primaryBlockingFamilies += 1;
  }
  if (cinematicFramingCount > 0) {
    blockingReasons.push("cinematic_trailer_framing");
    primaryBlockingFamilies += 1;
  }
  if (characterCardCount >= 2) {
    blockingReasons.push("character_card_tagging");
    primaryBlockingFamilies += 1;
  }
  if (multiClauseLeadCount >= 2) {
    blockingReasons.push("multi_clause_quote_lead");
    primaryBlockingFamilies += 1;
  }
  if (!isCourtGenre && bureaucraticQuoteCount > 0) {
    blockingReasons.push("dialogue_bureaucratic_leak");
    primaryBlockingFamilies += 1;
  }
  if (expositoryQuoteCount > 0) {
    blockingReasons.push("expository_monologue_quote");
    primaryBlockingFamilies += 1;
  }
  if (hasSystemTelemetryLeak) {
    blockingReasons.push("system_telemetry_leak");
    if (systemBracketLines >= 2) blockingReasons.push("system_bracket_spam");
    if (telemetryHits >= 1) blockingReasons.push("unbracketed_system_telemetry");
    primaryBlockingFamilies += 1;
  }
  if (isSandwichOverload) {
    blockingReasons.push("sandwich_overload");
    primaryBlockingFamilies += 1;
  }
  if (isActionColonWall) {
    blockingReasons.push("action_colon_wall");
    primaryBlockingFamilies += 1;
  }
  if (isStagePreambleDominance) {
    blockingReasons.push("stage_preamble_dominance");
    primaryBlockingFamilies += 1;
  }
  if (isNarrationWall) {
    blockingReasons.push("narration_wall");
    primaryBlockingFamilies += 1;
  }
  if (hasConcurrentStarvationAndBricks) {
    blockingReasons.push("lexical_echo_starvation", "compound_modifier_bricks");
    primaryBlockingFamilies += 1;
  }
  if (isSomaticStage) {
    blockingReasons.push("somatic_stage_acting");
    primaryBlockingFamilies += 1;
  }
  if (isMelodramaStack) {
    blockingReasons.push("melodrama_intensifier_stack");
    primaryBlockingFamilies += 1;
  }

  // 二级轻度结构提示（advisoryReasons）：需同一窗口叠加 >=3 条且无高口语/高句式熵豁免才报警
  const advisoryReasons = [];
  if (characterCardCount === 1) {
    advisoryReasons.push("character_card_tagging");
  }
  if (multiClauseLeadCount === 1) {
    advisoryReasons.push("multi_clause_quote_lead");
  }
  if (!isSomaticStage && somaticHits === 1 && totalHan <= 650) {
    advisoryReasons.push("somatic_stage_acting");
  }
  if (!hasConcurrentStarvationAndBricks && isLexicalEchoStarved) {
    advisoryReasons.push("lexical_echo_starvation");
  }
  if (!hasConcurrentStarvationAndBricks && isCompoundBricks) {
    advisoryReasons.push("compound_modifier_bricks");
  }
  if (periodQuoteCount > 0) advisoryReasons.push("period_before_quote");
  if (hybridSandwichCount > 0) advisoryReasons.push("hybrid_period_sandwich");
  if (colonNewlineCount > 0) advisoryReasons.push("colon_newline_quote");
  if (isMidbandGlide) advisoryReasons.push("midband_sentence_glide");
  if (nPara >= 4 && cadenceEntropy < 0.8) {
    advisoryReasons.push("low_cadence_entropy");
  }
  if (isUniformChunk) advisoryReasons.push("uniform_paragraph_length");
  if (mattr80 > 0.87) advisoryReasons.push("synonym_diversity_inflation");
  if (cutawayHits >= 1) advisoryReasons.push("cutaway_bystander_cliche");
  if (exclaimPer100 > 0.45) advisoryReasons.push("exclamation_overload");
  if (dunhaoPer100 > 0.45) advisoryReasons.push("dunhao_enumeration_overload");
  // 高对白窗口（quoteCharRatio >= 0.45）天然少用“的”，仅在同时爆发重度指示词尖峰+实词砖块三联征时才判去味反弹
  const isTelegraphicRebound = isHighDialogueOral
    ? dePer100 < 0.95 && demonsPer100 > 1.45 && brickPer1k > 14
    : dePer100 < 1.05 && (demonsPer100 > 1.15 || brickPer1k > 14);
  if (isTelegraphicRebound) {
    advisoryReasons.push("de_starvation_rebound");
  }
  if (narrDePer100 > 5.5) advisoryReasons.push("excessive_de_density");
  if (demonsPer100 > 1.45) advisoryReasons.push("demonstrative_spike");
  if (paraMean > 90) advisoryReasons.push("oversized_paragraph_mean");

  const hasSevereReboundOrPunctuation =
    isTelegraphicRebound ||
    periodQuoteCount >= 2 ||
    colonNewlineCount >= 2 ||
    (characterCardCount >= 1 && multiClauseLeadCount >= 1);
  const hasHealthyOralRelief =
    (isHighDialogueOral || cadenceEntropy >= 1.15) &&
    !hasSevereReboundOrPunctuation;
  const hasBlockingDefect = primaryBlockingFamilies > 0;
  const hasStackedAdvisoryDefect =
    !hasBlockingDefect && advisoryReasons.length >= 3 && !hasHealthyOralRelief;
  const flagged = hasBlockingDefect || hasStackedAdvisoryDefect;
  const verdict = flagged ? "ALARM" : "CLEAN";

  const reasons = [...blockingReasons, ...advisoryReasons];
  const defectCount = primaryBlockingFamilies + advisoryReasons.length;

  // 向后兼容离散风险档位映射（零伪概率拟合：0 病灶->0, 1 轻提示->0.2, 2 轻提示/豁免->0.35, >=3 轻提示报警->0.55..0.60, 强病灶->0.65+min(0.3,0.1*extra)）
  let estimatedRisk = 0;
  if (hasBlockingDefect) {
    const extra = Math.max(0, primaryBlockingFamilies - 1 + advisoryReasons.length);
    estimatedRisk = Number((0.65 + Math.min(0.3, 0.1 * extra)).toFixed(2));
  } else if (hasStackedAdvisoryDefect) {
    const extraAdv = Math.max(0, advisoryReasons.length - 3);
    estimatedRisk = Number((0.55 + Math.min(0.05, 0.05 * extraAdv)).toFixed(2));
  } else if (advisoryReasons.length === 1) {
    estimatedRisk = 0.2;
  } else if (advisoryReasons.length >= 2) {
    estimatedRisk = 0.35;
  }

  return {
    startLine: paras[0].line,
    endLine: paras[paras.length - 1].line,
    paragraphCount: nPara,
    hanChars: totalHan,
    sequence: types.join(""),
    flagged,
    verdict,
    defectCount,
    blockingReasons,
    advisoryReasons,
    estimatedRisk,
    mattr80,
    mattr200,
    bigramEcho120,
    dePer100,
    demonsPer100,
    sandwichRatio: Number(sandwichRatio.toFixed(3)),
    maxSandwichStreak,
    maxActionColonStreak,
    maxNarrationStreak,
    cadenceEntropy,
    quoteCharRatio,
    paraMean,
    paraLenCV,
    sentMean,
    brickPer1k,
    brickSamples,
    intensifierHits,
    intensifierPer1k,
    somaticHits,
    somaticPer1k,
    systemBracketLines,
    telemetryHits,
    dashCount,
    bureaucraticQuoteCount,
    bureaucraticQuoteSamples: quoteBureaucraticHits.slice(0, 4).map((h) => h.matched),
    expositoryQuoteCount,
    tropeAwakeningDetected: hasTropeAwakening,
    rebirthSynopsisDetected: hasRebirthSynopsisDeclaration,
    stagePreambleDominance: isStagePreambleDominance,
    stageColonCount,
    documentOcrCount,
    documentOcrSamples: documentOcrHits.slice(0, 3).flatMap((h) => h.samples),
    characterCardCount,
    characterCardSamples: characterCardHits.slice(0, 4).map((h) => h.matched),
    multiClauseLeadCount,
    multiClauseLeadSamples: multiClauseLeadHits.slice(0, 3).map((h) => h.matched),
    splitContrastCount,
    splitContrastSamples: splitContrastHits.slice(0, 3).map((h) => h.matched),
    soloClueMutterCount,
    soloClueMutterSamples: soloClueMutterHits.slice(0, 3).map((h) => h.matched),
    cinematicFramingCount,
    cinematicFramingSamples: cinematicFramingHits.slice(0, 3).map((h) => h.matched),
    staticRetrospectLumpCount,
    staticRetrospectLumpSamples: staticRetrospectLumpHits
      .slice(0, 3)
      .flatMap((h) => h.samples),
    exclaimPer100,
    dunhaoPer100,
    hybridSandwichCount,
    colonNewlineCount,
    periodQuoteCount,
    reasons,
  };
}

// 对整章执行确定性结构病灶滑窗扫描，并由同一套滑窗布尔状态直接聚合 mergedSegments（彻底根除顶底分裂）
export function scanChapterAigcWindows(rawContent, options = {}) {
  const paras = extractNumberedParagraphs(rawContent);
  const threshold = options.threshold !== undefined ? Number(options.threshold) : 0.5;
  const windowParas = options.windowParas || 6;
  const stride = options.stride || 2;
  const minWindowHan = options.minWindowHan || 180;
  const exemptTerms = options.exemptTerms || [];
  const sharedEvalOpts = {
    genre: options.genre,
    minExpositoryQuoteHan: options.minExpositoryQuoteHan,
  };

  if (paras.length === 0) {
    return {
      pass: true,
      verdict: "CLEAN",
      deterministicMode: true,
      threshold,
      totalBlockingDefects: 0,
      totalAdvisoryHints: 0,
      overallRisk: 0,
      maxWindowRisk: 0,
      worstWindow: null,
      chapterCadence: {
        sequence: "",
        cadenceEntropy: 0,
        sandwichRatio: 0,
        maxSandwichStreak: 0,
        maxActionColonStreak: 0,
        demonsPer100Han: 0,
        brickPer1kHan: 0,
      },
      windows: [],
      flaggedWindows: [],
      mergedSegments: [],
      monotonySpans: [],
      telegraphicSpans: [],
      openingSoloDump: { detected: false },
      tropeAwakening: {
        detected: false,
        hasRebirthSynopsisDeclaration: false,
      },
      documentOcrReadouts: [],
      characterCardTags: [],
      multiClauseQuoteLeads: [],
      splitContrastRhetorics: [],
      soloClueMutters: [],
      cinematicFramings: [],
      staticRetrospectLumps: [],
      bureaucraticLeaks: [],
      expositoryQuotes: [],
    };
  }

  // 检测开篇前 900 有效汉字是否落入“主角独处空屋连续 >=4 段纯旁白灌设定、对白占比 <20%”的独角戏重灾区
  const openingParas = [];
  let openingHan = 0;
  for (const p of paras) {
    if (openingHan >= 900 && openingParas.length >= 4) break;
    openingParas.push(p);
    openingHan += p.hanLen;
  }
  const openingJoined = openingParas.map((p) => p.text).join("\n");
  const openingQuotes = openingJoined.match(RE_QUOTE_SPAN) || [];
  const openingQuoteHan = openingQuotes.reduce((acc, q) => acc + countHanChars(q), 0);
  const openingQuoteRatio =
    openingHan > 0 ? Number((openingQuoteHan / openingHan).toFixed(3)) : 0;
  let bestOpenNStreak = 0;
  let bestOpenStartIdx = 0;
  let bestOpenEndIdx = 0;
  let curOpenN = 0;
  let curOpenStart = 0;
  for (let i = 0; i < openingParas.length; i += 1) {
    if (openingParas[i].cadenceType === "N") {
      if (curOpenN === 0) curOpenStart = i;
      curOpenN += 1;
      if (curOpenN > bestOpenNStreak) {
        bestOpenNStreak = curOpenN;
        bestOpenStartIdx = curOpenStart;
        bestOpenEndIdx = i;
      }
    } else {
      curOpenN = 0;
    }
  }
  const openingKineticCheck = evaluateKineticSoloExemption(openingJoined);
  const isOpeningContext = options.isOpening !== false;
  const openingSoloDump =
    isOpeningContext &&
    openingHan >= 420 &&
    bestOpenNStreak >= 4 &&
    openingQuoteRatio < 0.2 &&
    !openingKineticCheck.exempt
      ? {
          detected: true,
          startLine: openingParas[bestOpenStartIdx].line,
          endLine: openingParas[bestOpenEndIdx].line,
          narrationStreak: bestOpenNStreak,
          quoteCharRatio: openingQuoteRatio,
          hanChars: openingHan,
          hazardHits: openingKineticCheck.hazardHits,
          retrospectHits: openingKineticCheck.retrospectHits,
        }
      : {
          detected: false,
          exemptByKineticAction:
            openingHan >= 420 &&
            bestOpenNStreak >= 4 &&
            openingQuoteRatio < 0.2 &&
            openingKineticCheck.exempt,
          narrationStreak: bestOpenNStreak,
          quoteCharRatio: openingQuoteRatio,
          hanChars: openingHan,
          hazardHits: openingKineticCheck.hazardHits,
          retrospectHits: openingKineticCheck.retrospectHits,
        };

  const expositoryQuotes = scanExpositoryMonologueQuotes(paras, {
    genre: options.genre,
    minQuoteHan: options.minExpositoryQuoteHan,
    exemptTerms,
  });
  const openingTropeAwakening = scanTropeAwakeningSynopsis(openingParas, {
    maxSpanHan: 800,
  });
  const fullTropeAwakening = scanTropeAwakeningSynopsis(paras, {
    maxSpanHan: 800,
  });
  const tropeAwakening = openingTropeAwakening.detected
    ? openingTropeAwakening
    : fullTropeAwakening;
  const documentOcrReadouts = scanDocumentOcrReadouts(paras, exemptTerms);
  const characterCardTags = scanCharacterCardTags(paras, exemptTerms);
  const multiClauseQuoteLeads = scanMultiClauseQuoteLeads(paras);
  const splitContrastRhetorics = scanSplitContrastRhetoric(paras, exemptTerms);
  const soloClueMutters = scanSoloClueMutters(paras);
  const cinematicFramings = scanCinematicTrailerFraming(paras, exemptTerms);
  const staticRetrospectLumps = scanStaticRetrospectLumps(paras);
  const firstWinEndLine =
    paras[Math.min(paras.length, windowParas) - 1]?.line ?? 0;
  sharedEvalOpts.chapterStaticLumps = staticRetrospectLumps;
  sharedEvalOpts.openingSoloDumpDetected = openingSoloDump.detected;
  sharedEvalOpts.openingTropeAwakeningDetected =
    isOpeningContext &&
    openingTropeAwakening.detected &&
    !openingTropeAwakening.hasRebirthSynopsisDeclaration &&
    (openingTropeAwakening.startLine || 0) <= firstWinEndLine;

  // 逐段收集引号对白内的公文表头、文件编号与分号演讲泄漏行号
  const bureaucraticLeaks = [];
  for (const p of paras) {
    const pQuotes = p.text.match(RE_QUOTE_SPAN) || [];
    if (pQuotes.length === 0) continue;
    const leaks = scanQuoteBureaucraticLeaks(pQuotes, exemptTerms);
    for (const lk of leaks) {
      bureaucraticLeaks.push({
        line: p.line,
        kind: lk.kind,
        matched: lk.matched,
      });
    }
  }

  const chapterEval = evaluateWindowSlice(paras, exemptTerms, sharedEvalOpts);

  // 1. 单一权威重叠滑窗扫描，识别所有确定性结构病灶
  const windows = [];
  if (paras.length <= windowParas) {
    windows.push(
      evaluateWindowSlice(paras, exemptTerms, {
        ...sharedEvalOpts,
        isOpeningWindow: true,
      })
    );
  } else {
    for (let i = 0; i <= paras.length - windowParas; i += stride) {
      const slice = paras.slice(i, i + windowParas);
      const w = evaluateWindowSlice(slice, exemptTerms, {
        ...sharedEvalOpts,
        isOpeningWindow: i === 0,
      });
      if (w.hanChars >= minWindowHan) windows.push(w);
    }
    // 确保章末最后 windowParas 段也被完整覆盖
    if ((paras.length - windowParas) % stride !== 0) {
      const tailSlice = paras.slice(paras.length - windowParas);
      const tailW = evaluateWindowSlice(tailSlice, exemptTerms, sharedEvalOpts);
      if (tailW.hanChars >= minWindowHan) windows.push(tailW);
    }
    if (windows.length === 0) {
      windows.push(
        evaluateWindowSlice(paras, exemptTerms, {
          ...sharedEvalOpts,
          isOpeningWindow: true,
        })
      );
    }
  }

  const isWinFlagged = (w) =>
    options.threshold !== undefined && Number(options.threshold) !== 0.5
      ? w.flagged || w.estimatedRisk >= threshold
      : w.flagged;

  const normalizedWindows = windows.map((w) => {
    const winFlagged = isWinFlagged(w);
    return winFlagged === w.flagged
      ? w
      : {
          ...w,
          flagged: winFlagged,
          verdict: winFlagged ? "ALARM" : "CLEAN",
        };
  });

  const flaggedWindows = normalizedWindows.filter((w) => w.flagged);

  let worstWindow = null;
  for (const w of normalizedWindows) {
    if (
      !worstWindow ||
      (w.flagged && !worstWindow.flagged) ||
      (w.flagged === worstWindow.flagged &&
        (w.estimatedRisk > worstWindow.estimatedRisk ||
          (w.estimatedRisk === worstWindow.estimatedRisk &&
            w.defectCount > worstWindow.defectCount)))
    ) {
      worstWindow = w;
    }
  }

  // 2. 直接由同一套 normalizedWindows 的布尔 flagged 状态逐段聚合生成 mergedSegments，彻底根除顶底同屏自相矛盾
  const mergedSegments = [];
  for (const p of paras) {
    const covering = normalizedWindows.filter(
      (w) => p.line >= w.startLine && p.line <= w.endLine
    );
    const flaggedCovering = covering.filter((w) => w.flagged);
    const paraFlagged = flaggedCovering.length > 0;
    const sourceWins = paraFlagged
      ? flaggedCovering
      : covering.length > 0
        ? covering
        : [chapterEval];

    const segBlocking = [];
    const segAdvisory = [];
    let segRisk = 0;
    for (const sw of sourceWins) {
      if (sw.estimatedRisk > segRisk) segRisk = sw.estimatedRisk;
      if (paraFlagged) {
        for (const br of sw.blockingReasons || []) {
          if (!segBlocking.includes(br)) segBlocking.push(br);
        }
      }
      for (const ar of sw.advisoryReasons || []) {
        if (!segAdvisory.includes(ar)) segAdvisory.push(ar);
      }
    }

    const prev = mergedSegments[mergedSegments.length - 1];
    if (prev && prev.flagged === paraFlagged) {
      prev.hanChars += p.hanLen;
      prev.endLine = p.line;
      if (segRisk > prev.estimatedRisk) prev.estimatedRisk = segRisk;
      for (const br of segBlocking) {
        if (!prev.blockingReasons.includes(br)) prev.blockingReasons.push(br);
      }
      for (const ar of segAdvisory) {
        if (!prev.advisoryReasons.includes(ar)) prev.advisoryReasons.push(ar);
      }
      prev.reasons = [...prev.blockingReasons, ...prev.advisoryReasons];
      prev.defectCount = prev.reasons.length;
    } else {
      const combReasons = [...segBlocking, ...segAdvisory];
      mergedSegments.push({
        order: mergedSegments.length + 1,
        flagged: paraFlagged,
        verdict: paraFlagged ? "ALARM" : "CLEAN",
        defectCount: combReasons.length,
        blockingReasons: segBlocking,
        advisoryReasons: segAdvisory,
        estimatedRisk: segRisk,
        hanChars: p.hanLen,
        startLine: p.line,
        endLine: p.line,
        reasons: combReasons,
      });
    }
  }

  // 提取全章级连续句式同构区间（S 连击 >= 4 或 A 连击 >= 5，用于默认审计高置信告警）
  const monotonySpans = [];
  let curType = "";
  let streakStartIdx = 0;
  let streakLen = 0;
  const flushStreak = (endIdx) => {
    if (
      (curType === "S" && streakLen >= 4) ||
      (curType === "A" && streakLen >= 5)
    ) {
      monotonySpans.push({
        kind: curType === "S" ? "sandwich_quote_streak" : "action_colon_streak",
        streak: streakLen,
        startLine: paras[streakStartIdx].line,
        endLine: paras[endIdx].line,
      });
    }
  };
  for (let i = 0; i < paras.length; i += 1) {
    const t = paras[i].cadenceType;
    if (t === curType) {
      streakLen += 1;
    } else {
      if (streakLen > 0) flushStreak(i - 1);
      curType = t;
      streakStartIdx = i;
      streakLen = 1;
    }
  }
  if (streakLen > 0) flushStreak(paras.length - 1);

  // 提取极端“去味反弹”脱水区间（高对白口语窗口天然豁免）
  const telegraphicSpans = normalizedWindows.filter(
    (w) =>
      w.quoteCharRatio < 0.45 &&
      w.dePer100 < 0.95 &&
      w.demonsPer100 > 1.45 &&
      w.brickPer1k > 14
  );

  const uniqueBlockingSet = new Set(
    normalizedWindows.flatMap((w) => w.blockingReasons || [])
  );
  const uniqueAdvisorySet = new Set(
    normalizedWindows.flatMap((w) => w.advisoryReasons || [])
  );
  const pass = flaggedWindows.length === 0;

  return {
    pass,
    verdict: pass ? "CLEAN" : "ALARM",
    deterministicMode: true,
    threshold,
    totalBlockingDefects: uniqueBlockingSet.size,
    totalAdvisoryHints: uniqueAdvisorySet.size,
    overallRisk: chapterEval.estimatedRisk,
    maxWindowRisk: worstWindow ? worstWindow.estimatedRisk : chapterEval.estimatedRisk,
    worstWindow,
    chapterCadence: {
      sequence: chapterEval.sequence,
      cadenceEntropy: chapterEval.cadenceEntropy,
      sandwichRatio: chapterEval.sandwichRatio,
      maxSandwichStreak: chapterEval.maxSandwichStreak,
      maxActionColonStreak: chapterEval.maxActionColonStreak,
      demonsPer100Han: chapterEval.demonsPer100,
      brickPer1kHan: chapterEval.brickPer1k,
      mattr200: chapterEval.mattr200,
      bigramEcho120: chapterEval.bigramEcho120,
    },
    windows: normalizedWindows,
    flaggedWindows,
    mergedSegments,
    monotonySpans,
    telegraphicSpans,
    openingSoloDump,
    tropeAwakening,
    documentOcrReadouts,
    characterCardTags,
    multiClauseQuoteLeads,
    splitContrastRhetorics,
    soloClueMutters,
    cinematicFramings,
    staticRetrospectLumps,
    bureaucraticLeaks,
    expositoryQuotes,
  };
}
