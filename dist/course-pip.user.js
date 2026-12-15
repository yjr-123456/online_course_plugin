// ==UserScript==
// @name         Course PiP · 智慧树与雨课堂
// @namespace    course-pip.local
// @version      2.6.1
// @description  智慧树互动小窗、随堂练习与雨课堂视频连播
// @license      MIT
// @match        https://studyvideoh5.zhihuishu.com/stuStudy*
// @match        https://*.yuketang.cn/ai-workspace/lms-graph/*
// @grant        none
// @sandbox      raw
// @run-at       document-idle
// @noframes
// ==/UserScript==
(() => {
  // src/routes.js
  function getRoute(url) {
    if (url.protocol !== "https:") return null;
    if (url.hostname === "studyvideoh5.zhihuishu.com" && /^\/stuStudy\/?$/.test(url.pathname)) {
      const id = new URLSearchParams(url.search).get("recruitAndCourseId")?.trim();
      if (id) return { platform: "tree", id };
    }
    if (/(^|\.)yuketang\.cn$/.test(url.hostname)) {
      const match = url.pathname.match(/^\/ai-workspace\/lms-graph\/\d+\//);
      if (match) return { platform: "rain", id: match[0] };
    }
    return null;
  }

  // src/pip.css
  var pip_default = "* {\n  box-sizing: border-box;\n}\nbody {\n  margin: 0;\n  background: #081723;\n  color: white;\n  font:\n    14px/1.5 'Microsoft YaHei',\n    sans-serif;\n  height: 100dvh;\n  display: flex;\n  flex-direction: column;\n}\n#stage {\n  position: relative;\n  min-height: 0;\n  flex: 1;\n  background: #05090e;\n}\ncanvas {\n  width: 100%;\n  height: 100%;\n  object-fit: contain;\n  display: block;\n}\n[hidden] {\n  display: none !important;\n}\n#notice {\n  position: absolute;\n  inset: 0;\n  display: grid;\n  place-items: center;\n  background: #0c2134df;\n  text-align: center;\n  padding: 12px;\n}\n#tools {\n  background: #102c40;\n  display: flex;\n  align-items: center;\n  gap: 7px;\n  padding: 9px 10px;\n  flex-wrap: wrap;\n}\n#details {\n  min-width: 74px;\n  flex: 1;\n  overflow: hidden;\n}\n#details > * {\n  display: block;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n#clock {\n  font-size: 12px;\n  color: #b7d3df;\n  font-variant-numeric: tabular-nums;\n}\n#tools button,\n#next {\n  background: #244960;\n  color: white;\n  cursor: pointer;\n  border: 0;\n  font: inherit;\n  border-radius: 8px;\n  padding: 7px 10px;\n  white-space: nowrap;\n}\n#tools button:hover,\n#next:hover {\n  filter: brightness(1.15);\n}\n#tools button:disabled,\n#next[aria-disabled='true'] {\n  opacity: 0.55;\n  cursor: default;\n}\n#next {\n  position: relative;\n  background: #83e7cb;\n  color: #092c38;\n  font-weight: bold;\n  overflow: hidden;\n}\n#next > li {\n  position: absolute !important;\n  inset: 0 !important;\n  opacity: 0 !important;\n  display: block !important;\n  overflow: hidden !important;\n  cursor: pointer;\n  list-style: none;\n  width: 100% !important;\n  height: 100% !important;\n}\n#next > li * {\n  pointer-events: none;\n}\n#meter {\n  height: 3px;\n  flex: none;\n  background: #284558;\n}\n#elapsed {\n  background: #6de0c2;\n  height: 100%;\n  width: 0;\n}\n#sheet {\n  position: absolute;\n  inset: 0;\n  overflow: auto;\n  background: #f6f9fc;\n  color: #163247;\n  padding: 0 14px 12px;\n  overflow-wrap: anywhere;\n  font-size: 15px;\n}\n#sheet .el-dialog {\n  width: auto !important;\n  margin: 0 !important;\n  position: static !important;\n  height: auto !important;\n  transform: none !important;\n}\n#sheet .el-dialog__header {\n  padding: 10px 0 0;\n}\n#sheet .el-dialog__header > * {\n  margin: 0;\n}\n#sheet .el-dialog__header p {\n  font-size: 12px;\n  color: #506979;\n}\n#sheet .el-dialog__header h4,\n#sheet .el-dialog__headerbtn,\n#sheet .el-scrollbar__bar {\n  display: none;\n}\n#sheet .el-scrollbar,\n#sheet .el-scrollbar__wrap,\n#sheet .el-dialog__body,\n#sheet .radio {\n  height: auto !important;\n  max-height: none !important;\n  overflow: visible !important;\n  margin: 0 !important;\n  padding: 0 !important;\n}\n#sheet .topic-title {\n  font-weight: bold;\n}\n#sheet p {\n  margin: 6px 0;\n}\n#sheet img {\n  max-width: 100%;\n  height: auto;\n}\n#sheet .el-pagination,\n#sheet .el-pager,\n#sheet .dialog-footer {\n  display: flex;\n  gap: 6px;\n  align-items: center;\n  justify-content: center;\n}\n#sheet .el-pager,\n#sheet .topic-list {\n  list-style: none;\n  padding: 0;\n  margin: 8px 0;\n}\n#sheet .topic-item {\n  display: flex;\n  align-items: center;\n  gap: 7px;\n  cursor: pointer;\n  padding: 9px 12px;\n  border: 1px solid #d6e4eb;\n  background: white;\n  border-radius: 9px;\n  margin: 6px 0;\n}\n#sheet .topic-item:hover,\n#sheet .topic-item[data-on] {\n  border-color: #08927d;\n  background: #dff7f1;\n}\n#sheet svg.topic-option {\n  display: block;\n  width: 16px;\n  height: 16px;\n  border: 2px solid #9cb1ba;\n  border-radius: 50%;\n}\n#sheet [data-on] svg.topic-option {\n  background: #0a8c77;\n  border-color: #0a8c77;\n  box-shadow: inset 0 0 0 2px white;\n}\n#sheet .item-topic {\n  min-width: 0;\n}\n#sheet .right {\n  color: #007961;\n}\n#sheet .error {\n  color: #bc3a25;\n}\n#sheet .el-dialog__footer {\n  position: static;\n  background: #f6f9fc;\n  padding: 8px 0 14px;\n  text-align: center;\n  display: flex;\n  justify-content: center;\n  gap: 9px;\n}\n#sheet button,\n#sheet .btn,\n#sheet .el-pager li {\n  border: 0;\n  border-radius: 7px;\n  font: inherit;\n  cursor: pointer;\n  padding: 5px 13px;\n  background: #176a7b;\n  color: white;\n  display: inline-block;\n}\n#sheet .btn-prev:before {\n  content: '‹';\n}\n#sheet .btn-next:before {\n  content: '›';\n}\n#sheet button:disabled {\n  opacity: 0.5;\n}\n#sheet .el-pager .active {\n  background: #064655;\n}\n#tag {\n  color: #087261;\n  font-weight: bold;\n  font-size: 13px;\n  padding: 6px 0;\n}\n@media (max-width: 420px) {\n  #tools {\n    gap: 5px;\n    padding: 6px;\n  }\n  #tools button,\n  #next {\n    padding: 6px 8px;\n    font-size: 13px;\n  }\n  #sheet {\n    padding: 0 9px 6px;\n  }\n  #tools #sound {\n    display: none;\n  }\n}\n\n#options {\n  display: flex;\n  justify-content: space-between;\n  align-items: center;\n  gap: 4px;\n  background: #102c40;\n  padding: 4px 7px 0;\n  font-size: 11px;\n  white-space: nowrap;\n  color: #b7d3df;\n}\n#options button {\n  color: white;\n  font: inherit;\n  cursor: pointer;\n  background: #244960;\n  border: 0;\n  border-radius: 5px;\n  padding: 2px 5px;\n}\n#options input {\n  vertical-align: middle;\n  accent-color: #83e7cb;\n}\n#options #ai {\n  overflow: hidden;\n  text-overflow: ellipsis;\n  color: #83e7cb;\n}\n\n@media (max-height: 320px) {\n  #sheet {\n    font-size: 13px;\n  }\n  #sheet .el-dialog__header p {\n    font-size: 11px;\n  }\n  #sheet .topic-item {\n    padding: 5px 8px;\n  }\n  #sheet .topic-title {\n    margin: 4px 0;\n  }\n  #sheet .el-dialog__footer {\n    padding: 4px 0;\n  }\n  #sheet .el-pagination:has(.el-pager li:only-child) {\n    display: none;\n  }\n  #tag {\n    font-size: 12px;\n  }\n}\n";

  // src/zhihuishu.js
  function mountTree(course, signal, connectAI = null) {
    const isTree = () => !signal.aborted && new URLSearchParams(location.search).get("recruitAndCourseId") === course;
    const host = document.createElement("div");
    host.dataset.version = "2.6.1";
    host.id = "course-pip-panel";
    host.style.cssText = "position:fixed;left:12px;bottom:65px;z-index:2147483600";
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = `<style>
    :host{all:initial}article{box-shadow:0 4px 20px #06132140;background:#102c40;color:white;
    border-radius:12px;padding:10px 14px;font:14px/1.6 "Microsoft Yahei",sans-serif}
    header,footer{display:flex;gap:7px;align-items:center}header{justify-content:space-between}
    section{width:min(256px,75vw)}p{margin:6px 0;overflow-wrap:anywhere}
    button{background:#27516c;border:0;padding:5px 9px;border-radius:7px;color:white;
    font:inherit;cursor:pointer}button:hover{filter:brightness(1.15)}
    #go{background:#83e7cb;color:#073c33;font-weight:bold}#mini{padding:1px 7px}
    #info,label,small{font-size:12px;color:#c4deec;display:block}
    input{accent-color:#83e7cb;vertical-align:middle}footer{margin:8px 0;flex-wrap:wrap}footer button{padding:5px 7px}
    article[data-quiz="yes"] #msg{color:#ffd293}#copy{font-size:12px}
    </style><article><header><strong>智慧树 · 连播</strong><button id="mini">收起</button></header>
    <section><p id="msg">点「开始连播」从本节继续</p><span id="info"></span>
    <footer><button id="go">开始连播</button><button id="pip">互动小窗</button><button id="native">画中画</button><button id="copy" hidden>复制题目</button></footer>
    <label><input type="checkbox" id="bg" checked> 切换窗口暂停后尝试恢复</label>
    <label><input type="checkbox" id="remember"> 记住本课程练习反馈 <button id="forget" type="button">清除</button></label>
    <label><input type="checkbox" id="auto"> 尝试自动点选已匹配的练习（实验）</label>
    <label><input type="checkbox" id="advance"> 尝试代点下一节（可能跳回首页）</label>
    <small id="hint">已知题显示答案，关闭弹题后续播</small></section></article>`;
    document.body.append(host);
    const el = (k) => root.getElementById(k);
    const aiStatus = document.createElement("small");
    aiStatus.style.color = "#83e7cb";
    if (connectAI) el("info").after(aiStatus);
    const ai = connectAI?.(
      signal,
      (text) => {
        aiStatus.textContent = text;
      },
      () => {
        if (mini && ai.auto() && !running) start();
      }
    );
    const txt = (e) => (e?.innerText || e?.textContent || "").trim();
    const visible = (e) => !!(e && e.getClientRects().length && getComputedStyle(e).visibility !== "hidden");
    const norm = (s) => s.normalize("NFKC").replace(/\s+/g, "").trim();
    const say = (s) => {
      if (el("msg").textContent !== s) el("msg").textContent = s;
    };
    const playEl = () => document.querySelector("#vjs_container_html5_api, .video-study #outContainer video");
    const rows = () => [
      ...document.querySelectorAll(
        ".video-study .chapterScrollbar .list li.video, .video-study .box-right .list li.video"
      )
    ];
    const key = (r) => txt(r?.querySelector(".hour")) || txt(r?.querySelector(".cataloguediv-l")) || r?.querySelector(".catalogue_title")?.title || "";
    const current = () => key(document.querySelector(".video-study li.video.current_play"));
    const complete = (r) => !!r?.querySelector(".time_icofinish") || r?.querySelector("[role=progressbar]")?.getAttribute("aria-valuenow") === "100" || txt(r?.querySelector(".progress-num")) === "100%";
    const locked = (r) => r.matches("[aria-disabled=true],.disabled,.is-disabled,.locked") || r.querySelector(".icon-lock,.el-icon-lock,.icon-suoding");
    const quiz = () => {
      const q = [...document.querySelectorAll("#playTopic-dialog.dialog-test")].find(visible);
      return mini ? mini.question(q) : q;
    };
    const other = () => [
      ...document.querySelectorAll(
        ".el-message-box__wrapper,.el-dialog__wrapper,dialog[open],[role=dialog],.captcha,.yidun_popup,.geetest_panel,.verify-dialog,.verifybox"
      )
    ].some(
      (x) => !x.closest("#playTopic-dialog.dialog-test") && visible(x) && x.clientWidth > 40 && x.clientHeight > 25
    );
    const practice = (q) => !!q && /不(会)?影响.{0,12}作业.{0,5}考试.{0,5}成绩/.test(
      norm(txt(q.querySelector(".el-dialog__header")))
    );
    const bankId = "course-pip:practice:v1:" + course;
    const bank = /* @__PURE__ */ new Map();
    const signature = (title, choices) => JSON.stringify([title, choices.slice().sort()]);
    el("remember").onchange = () => {
      bank.clear();
      if (!el("remember").checked) {
        el("auto").checked = false;
        return;
      }
      try {
        const entries = JSON.parse(localStorage.getItem(bankId) || "[]");
        for (const [k, v] of entries.slice(-250)) {
          if (typeof k === "string" && Array.isArray(v) && v.every((x) => typeof x === "string"))
            bank.set(k, v);
        }
      } catch {
        el("hint").textContent = "未能读取练习记录，仅在本次页面中使用";
      }
    };
    el("forget").onclick = () => {
      bank.clear();
      el("remember").checked = false;
      el("auto").checked = false;
      try {
        localStorage.removeItem(bankId);
        el("hint").textContent = "本课程已保存的反馈已清除";
      } catch {
        el("hint").textContent = "清除失败，请检查浏览器存储设置";
      }
    };
    el("auto").onchange = () => {
      if (el("auto").checked && !el("remember").checked) {
        el("auto").checked = false;
        say("请先开启本课程练习记录");
      }
    };
    function readQuestion(q) {
      const heading = q.querySelector(".title-tit") || q.querySelector(".topic-title");
      const list = q.querySelector(".topic-list");
      let content = heading;
      if (heading && list && heading.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING) {
        const span = heading.ownerDocument.createRange();
        span.setStartBefore(heading);
        span.setEndBefore(list);
        content = span.cloneContents();
        content.querySelectorAll(
          ".right,.error,.answer,.answer-tit,script,style,[hidden],[aria-hidden=true],template,noscript"
        ).forEach((x) => x.remove());
      }
      const kind = txt(heading).match(/单选题|多选题|判断题/)?.[0];
      const fullTitle = txt(content).replace(/^\s*(?:【(?:单选题|多选题|判断题)】|\[(?:单选题|多选题|判断题)\])\s*/, "").trim();
      const title = norm(txt(content)).replace(/^([【\[]?(单选题|多选题|判断题)[】\]]?|\d+[.、])+/, "").replace(/[?。:]+$/, "");
      const items = [...q.querySelectorAll(".topic-list .topic-item")].filter(visible);
      const choices = items.map(
        (x) => norm(txt(x.querySelector(".item-topic")) || txt(x)).replace(/^[A-H][.、:]/, "")
      );
      const sig = signature(title, choices);
      const safe = title && items.length >= 2 && items.length <= 8 && choices.every(Boolean) && new Set(choices).size === items.length && !content.querySelector("img,video,audio,canvas,svg") && !list.querySelector("img,video,audio,canvas,svg:not(.topic-option),.item-topic svg");
      const fullChoices = items.map(
        (x) => (txt(x.querySelector(".item-topic")) || txt(x)).replace(/^[A-H][.、:：]\s*/, "")
      );
      const prompt = { kind, title: fullTitle, choices: fullChoices };
      return { title, items, choices, sig, safe, prompt };
    }
    const inputSelector = "input[type=checkbox],input[type=radio]";
    const roleSelector = "[role=checkbox],[role=radio]";
    const disabled = ":disabled,.disabled,.is-disabled,[aria-disabled=true]";
    function selected(row) {
      const field = row.querySelector(inputSelector);
      if (field) return field.checked;
      const aria = row.getAttribute("aria-checked") ?? row.querySelector("[aria-checked]")?.getAttribute("aria-checked");
      if (aria != null) return aria === "true";
      const active = ".active,.is-checked,.iconxuanzhong";
      return row.matches(active) || !!row.querySelector(active) || [...row.querySelectorAll("svg use")].some((u) => {
        const symbol = (u.getAttribute("xlink:href") || u.getAttribute("href") || "").split("#").pop();
        return /xuanzhong/i.test(symbol) && !/(wei|bu|un)[_-]?xuanzhong/i.test(symbol);
      });
    }
    function choiceControl(row) {
      const control = row.querySelector(inputSelector) || row.querySelector(roleSelector) || row.querySelector(
        "button.topic-option,label.topic-option,.topic-option:not(svg):not([aria-hidden=true])"
      ) || row.querySelector(".item-topic") || row;
      return control.closest(disabled) || typeof control.click !== "function" ? null : control;
    }
    const btn = (q, pattern, scope = ".el-dialog__footer") => [...q.querySelectorAll(scope + " :is(.btn,button,[role=button])")].find(
      (x) => visible(x) && !x.closest(".topic-list," + disabled) && pattern.test(norm(txt(x)))
    );
    function advanceSelection(q, items, attempt2, now) {
      const { indices, sent, at } = attempt2;
      const letter = (i) => String.fromCharCode(65 + i);
      if (attempt2.failure) return attempt2.failure;
      const expected = indices.slice(0, sent);
      const checked = items.flatMap((item, i) => selected(item) ? [i] : []);
      const progress = checked.length + "/" + indices.length;
      const halt = (reason) => {
        attempt2.failure = reason + "（" + progress + "），请手动核对 " + indices.map(letter).join("、");
        return attempt2.failure;
      };
      if (attempt2.submitted)
        return now - at < 3e3 ? "已点击提交，等待页面反馈" : halt("提交后未读到答题结果");
      if (checked.some((i) => !expected.includes(i))) return halt("页面选项发生变化");
      if (checked.length !== sent) {
        const missing = expected.find((i) => !checked.includes(i));
        return now - at < 1500 ? "等待页面确认 " + letter(missing) : halt("未确认选中 " + letter(missing));
      }
      if (sent < indices.length) {
        const index = indices[sent];
        const control = choiceControl(items[index]);
        if (!control) return halt("选项 " + letter(index) + " 不可操作");
        if (mini && items[index].ownerDocument === mini.w.document && attempt2.revealed !== index) {
          items[index].scrollIntoView({ block: "center", behavior: "instant" });
          attempt2.revealed = index;
          return "正在定位选项 " + letter(index);
        }
        attempt2.sent++;
        attempt2.at = now;
        control.click();
        return "已确认 " + progress + "，正在点选 " + letter(index);
      }
      const submit = btn(q, /^(提交|提交答案|确定|确认提交)$/) || btn(q, /^(提交|提交答案|确认提交)$/, ":scope");
      if (!submit)
        return now - at < 2e3 ? "已选中 " + progress + "，等待提交按钮" : halt("未找到可用的提交按钮");
      attempt2.submitted = true;
      attempt2.at = now;
      submit.click();
      return "已点击提交，等待页面反馈";
    }
    let running = false, video = null, unit = "", target = "", until = 0, waitPlay = false, op = 0, ended = 0, blur = 0, input = 0;
    let pauseAt = 0, resume = 0, transition = 0, quizAt = 0, quizSig = "", answeredAt = 0, attempt = null, manual = false, closing = false;
    let savedTitle = "", copyText = "", lastReport = 0;
    const seen = /* @__PURE__ */ new Set();
    let aiPicked = false;
    let retry = null;
    function clearQuiz() {
      ai?.reset();
      aiPicked = false;
      retry = null;
      if (savedTitle && document.title.startsWith("【请答题】")) document.title = savedTitle;
      savedTitle = "";
      quizAt = answeredAt = 0;
      quizSig = copyText = "";
      attempt = null;
      manual = closing = false;
      el("copy").hidden = true;
      root.querySelector("article").dataset.quiz = "no";
      el("hint").textContent = "已知题显示答案，关闭弹题后续播";
    }
    function stop(s, pause = false) {
      running = false;
      ai?.setRunning(false);
      op++;
      waitPlay = false;
      target = "";
      ended = pauseAt = resume = transition = blur = 0;
      clearQuiz();
      el("go").textContent = "开始连播";
      say(s);
      if (pause && video?.isConnected && !video.paused) video.pause();
    }
    function play() {
      if (!running || !isTree() || quiz() || other() || !video) return;
      const n = ++op;
      waitPlay = true;
      until = Date.now() + 3e4;
      pauseAt = resume = blur = 0;
      say("正在启动播放器…");
      video.play().then(() => {
        if (n === op && running && !quizAt) {
          waitPlay = false;
          say("正在播放 · " + unit);
        }
      }).catch(() => {
        if (n === op && running && !quizAt) {
          waitPlay = false;
          pauseAt = Date.now();
          say("等待播放器就绪…");
        }
      });
    }
    function attach(v) {
      video = v;
      unit = current();
      target = "";
      transition = pauseAt = resume = blur = 0;
      el("hint").textContent = "已知题显示答案，关闭弹题后续播";
      ended = v.ended ? Date.now() : 0;
      if (ended) say("本节已播完，等待进度更新…");
      else if (!quiz()) play();
    }
    function handleQuiz(q, now) {
      if (!quizAt) {
        op++;
        waitPlay = false;
        pauseAt = blur = resume = 0;
        quizAt = now;
        if (!video.paused) video.pause();
        root.querySelector("article").dataset.quiz = "yes";
        root.querySelector("section").hidden = false;
        el("mini").textContent = "收起";
        savedTitle = document.title;
        document.title = "【请答题】" + savedTitle;
      }
      const { title, items, choices, sig, safe, prompt } = readQuestion(q);
      const identity = JSON.stringify([unit, prompt]);
      if (identity !== quizSig) {
        ai?.reset();
        aiPicked = false;
        quizSig = identity;
        retry = null;
        quizAt = now;
        attempt = null;
        answeredAt = 0;
        manual = closing = false;
      }
      copyText = [title, ...choices.map((s, i) => String.fromCharCode(65 + i) + ". " + s)].join("\n");
      el("copy").hidden = !title;
      say("第 " + unit + " 节有弹题，请在页面作答");
      if (!practice(q)) {
        ai?.reset();
        aiPicked = false;
        el("hint").textContent = "未确认练习类型，等待你手动作答";
        return;
      }
      if (attempt && (attempt.retrying !== !!ai?.retrying() || !safe)) manual = true;
      const ok = [...q.querySelectorAll(".topic-title .right,.right-answer-tips")].some(visible);
      const error = [...q.querySelectorAll(".topic-title .error,.error-answer-tips")].some(visible);
      const result = [...q.querySelectorAll(".answer,.answer-tit")].filter(visible).map(txt).find((s) => /(正确答案|参考答案)[:为]?[A-H]/i.test(norm(s))) || "";
      const letters = norm(result).match(/(?:正确答案|参考答案)[:为]?([A-H、,，]+)/i)?.[1]?.toUpperCase().match(/[A-H]/g);
      if (ok || error || letters) {
        if (!answeredAt) {
          answeredAt = now;
          const saved = letters ? letters.map((x) => choices[x.charCodeAt(0) - 65]) : ok ? choices.filter((_, i) => selected(items[i])) : [];
          if (el("remember").checked && safe && saved.length && saved.every(Boolean)) {
            bank.set(sig, saved);
            try {
              localStorage.setItem(bankId, JSON.stringify([...bank].slice(-250)));
            } catch {
              say("无法保存反馈，请检查本地存储");
            }
          } else if (error) bank.delete(sig);
        }
        if (attempt?.retrying && !manual && ai?.retrying()) {
          const answer = letters?.slice().sort().join("");
          const picked = attempt.indices.slice(0, attempt.sent).map((i) => String.fromCharCode(65 + i)).join("");
          const correct = !error && (ok || answer && answer === picked);
          if (!correct) {
            const again = btn(
              q,
              /^(再答一次|重新答题|重新作答|再试一次|重试|重新选择|重新练习|重新回答)$/,
              ":scope"
            );
            const known = answer && [...answer].every((c) => choices[c.charCodeAt(0) - 65]) && (prompt.kind === "多选题" || answer.length === 1) && new Set(answer).size === answer.length;
            say("练习未答对" + (known ? " · 正确答案 " + answer : ""));
            el("hint").textContent = again ? "等待重新作答" : "页面未提供重答按钮，等待你处理";
            if (!again || closing || !picked || now - answeredAt < 1200) {
              return;
            }
            const wrong = [.../* @__PURE__ */ new Set([...retry?.wrong || [], picked])];
            if (known && wrong.includes(answer)) {
              el("hint").textContent = "页面反馈有冲突，请手动核对";
              return;
            }
            retry = {
              wrong,
              known: known ? [...answer].map((c) => choices[c.charCodeAt(0) - 65]) : null,
              waiting: true
            };
            closing = true;
            again.click();
            return;
          }
        }
        say("弹题已作答 · 等待继续播放");
        el("hint").textContent = "请关闭弹题，视频将从原处继续";
        const next = btn(q, /^(下一题|继续学习|继续播放|关闭)$/);
        const pages = [...q.querySelectorAll(".el-pager li,.topic-number li")].filter(visible);
        const multi = pages.length > 1 && !pages.at(-1).matches(".active,.is-active,[aria-current=page]");
        if ((aiPicked && ai?.auto() || !ai?.enabled() && el("auto").checked) && !attempt?.failure && !manual && !closing && now - answeredAt > 2500 && next && (!multi || norm(txt(next)) === "下一题")) {
          closing = true;
          next.click();
        }
        return;
      }
      if (retry?.waiting) {
        if (items.some(selected) || manual || !ai?.retrying()) return;
        retry.waiting = false;
        ai.reset();
        attempt = null;
        answeredAt = 0;
        closing = false;
        quizAt = now;
      }
      let match = safe && (retry ? retry.known : bank.get(sig));
      let advice = null;
      if (ai?.enabled() && !match && safe && !manual && !items.some(selected) && current() === unit && !target && !attempt) {
        advice = ai.resolve(retry ? { ...prompt, wrong: retry.wrong } : prompt, now);
        if (advice?.pending || advice?.error) {
          say(advice.error ? "DeepSeek · " + advice.error : "DeepSeek · 正在分析随堂练习…");
          el("hint").textContent = advice.retrying ? "可随时手动接管或关闭鼠标模式" : ai.retrying() ? "等待模型回复或手动处理" : "可随时手动作答，本题不自动重试";
          return;
        }
        if (advice?.selected) match = advice.selected.map(norm);
      } else if (!match && attempt?.advice && ai?.auto() && safe) {
        advice = attempt.advice;
        if (advice?.selected) match = advice.selected.map(norm);
      }
      if (!match || !match.length || !match.every((x) => choices.includes(x))) {
        el("hint").textContent = "完成并关闭弹题后自动续播";
        return;
      }
      const ref = choices.map((x, i) => match.includes(x) ? String.fromCharCode(65 + i) + " " + x : "").filter(Boolean).join("、");
      say(
        (advice ? "DeepSeek · " : "参考答案 · ") + ref + (advice?.reason ? "　" + advice.reason : "")
      );
      el("hint").textContent = manual ? "已手动接管，本题停止自动操作" : "请点选并关闭弹题，视频将继续播放";
      const allowAuto = ai?.enabled() ? ai.auto() && !advice?.error : el("auto").checked;
      if (!allowAuto || manual || now - quizAt < 1100 || current() !== unit || target) return;
      if (!attempt) {
        if (items.some(selected)) {
          manual = true;
          return;
        }
        aiPicked = !!ai?.auto();
        attempt = {
          retrying: !!ai?.retrying(),
          indices: choices.flatMap((choice, i) => match.includes(choice) ? [i] : []),
          advice,
          sent: 0,
          at: now,
          submitted: false,
          failure: ""
        };
      }
      el("hint").textContent = advanceSelection(q, items, attempt, now);
    }
    function tick() {
      if (!host.isConnected) return;
      host.hidden = !isTree();
      if (host.hidden) {
        if (running) stop("已退出本课程");
        return;
      }
      const now = Date.now(), id = current(), v = playEl();
      if (now - lastReport > 1700) {
        const list = rows(), row = list.find((r) => key(r) === id);
        const rate = complete(row) ? "已完成" : txt(row?.querySelector(".progress-num"));
        el("info").textContent = "目录 " + list.length + " 节 · 已完成 " + list.filter(complete).length + " 节" + (rate ? " · 本节 " + rate : "");
        lastReport = now;
      }
      if (!running) return;
      const q = quiz();
      if (other()) return stop("请先处理验证或其他弹窗，再开始连播", true);
      if (q && (id !== unit || target)) {
        ai?.reset();
        aiPicked = false;
        return stop("章节切换中出现题目，请先确认课程", true);
      }
      if (q) return handleQuiz(q, now);
      if (quizAt) {
        clearQuiz();
        resume = now + 600;
        pauseAt = 0;
        say("弹题已关闭，即将续播");
      }
      if (target) {
        if (now > until) return stop("下一节未加载，请检查课程限制或网络");
        if (id && id !== target && id !== unit) return stop("已手动切换，请重新开始");
        if (id === target && v && !v.ended && v.readyState >= 1) attach(v);
        return;
      }
      if (video?.ended && !ended) {
        ended = now;
        say("本节播完，等待进度更新…");
      }
      if (ended && id && id !== unit && v && !v.ended && v.readyState >= 1) {
        seen.add(unit);
        if (seen.has(id)) return stop("平台切回已播单元，连播已停止");
        attach(v);
        return;
      }
      if (ended && now - ended > 4200) {
        if (mini) {
          if (!el("advance").checked) {
            say("本节已结束，等待 PipNext 或手动点下一节");
            return;
          }
          if (v === video && v.ended && id === unit && !seen.has(unit)) {
            if (mini.advance()) seen.add(unit);
            else say("小窗没有可用的下一节，请核对目录");
          }
          return;
        }
        const list = rows(), idx = list.findIndex((r) => key(r) === unit);
        if (idx < 0) return stop("目录发生变化，请重新开始");
        seen.add(unit);
        const next = list.slice(idx + 1).concat(list.slice(0, idx)).find((r) => key(r) && !seen.has(key(r)) && !complete(r) && !locked(r));
        if (!next) return stop("本轮播放结束，请核对目录的完成标记");
        if (!el("advance").checked) {
          say("本节已结束，请在目录点选 " + key(next));
          el("hint").textContent = "等平台切换或手动点选后继续播放";
          return;
        }
        target = key(next);
        until = now + 3e4;
        ended = 0;
        op++;
        waitPlay = false;
        say("切换到 " + target + " …");
        next.click();
        return;
      }
      if (ended) return;
      if (!id || id !== unit || !v || v !== video) {
        transition = transition || now;
        if (now - transition > 2800) stop("播放器或章节已切换，请重新开始");
        return;
      }
      transition = 0;
      if (video.error) return stop("播放器报错，请检查网络");
      if (waitPlay && now > until) return stop("浏览器限制了自动播放，请点视频后重试");
      if (resume && now >= resume) {
        resume = 0;
        pauseAt = 0;
        if (video.paused) play();
        else say("正在播放 · " + unit);
      } else if (!resume && pauseAt && now - pauseAt >= 1100) {
        if (!video.paused) {
          pauseAt = 0;
          return;
        }
        if (el("bg").checked && Math.abs(pauseAt - blur) < 2200 && pauseAt - input > 500) {
          blur = 0;
          play();
        } else stop("已暂停，点「开始连播」继续");
      }
    }
    const lost = () => {
      if (running && !target && !quizAt && !pauseAt) blur = Date.now();
    };
    window.addEventListener("blur", lost, { signal });
    window.addEventListener("focus", lost, { signal });
    document.addEventListener("visibilitychange", lost, { signal });
    for (const type of ["pointerdown", "keydown"])
      document.addEventListener(
        type,
        (e) => {
          if (!e.isTrusted || e.target === host) return;
          if (e.target.closest?.("#playTopic-dialog")) manual = true;
          if (type === "pointerdown" || [" ", "k", "K", "MediaPlayPause", "MediaPause"].includes(e.key))
            input = Date.now();
        },
        { capture: true, signal }
      );
    document.addEventListener(
      "pause",
      (e) => {
        if (running && e.target === video && !target && !quizAt && !video.ended && video.paused)
          pauseAt = Date.now();
      },
      { capture: true, signal }
    );
    document.addEventListener(
      "ended",
      (e) => {
        if (running && e.target === video && !target) {
          ended = Date.now();
          pauseAt = 0;
          say("本节播完，等待进度更新…");
        }
      },
      { capture: true, signal }
    );
    el("go").onclick = () => running ? stop("已停止连播", true) : start();
    function start() {
      if (running) return;
      if (!isTree() || !playEl() || !current() || !rows().length)
        return say("等待视频和目录加载后再点开始");
      if (other()) return say("请先处理页面提示");
      running = true;
      ai?.setRunning(true);
      seen.clear();
      el("go").textContent = "停止连播";
      attach(playEl());
      tick();
    }
    let mini = null;
    function setupMini(w) {
      const d = w.document, by = (id) => d.getElementById(id);
      d.title = "互动小窗 · 智慧树";
      d.documentElement.lang = "zh-CN";
      const style = d.createElement("style");
      style.textContent = pip_default;
      d.head.append(style);
      d.body.innerHTML = `<main id="stage"><canvas id="screen"></canvas><div id="notice" hidden></div>
        <section id="sheet" hidden><div id="tag">随堂练习</div><div id="slot"></div></section></main>
        <div id="meter"><div id="elapsed"></div></div>
        <div id="options"><button id="run"></button><label><input type="checkbox" id="advance">自动下一节</label><span id="ai"></span></div>
        <footer id="tools"><button id="toggle">播放</button><button id="sound">静音</button>
        <div id="details"><strong id="lesson"></strong><span id="clock"></span></div>
        <button id="back" title="关闭小窗并返回课程">回课程</button>
        <div id="next" role="button" tabindex="0" aria-label="下一个视频"><span id="label">下一节 ▸</span></div></footer>`;
      const canvas = by("screen"), ctx = canvas.getContext("2d", { alpha: false });
      let row = null, mark = null, dialog = null, anchor = null, wrapper = null, frame = 0, lastV = null, lastTime = -1;
      let pending = "", from = "", limit = 0, warning = "", closed = false, hadQuiz = false, lastDraw = 0;
      const set = (id, s) => {
        if (by(id).textContent !== s) by(id).textContent = s;
      };
      const stamp = (t) => Number.isFinite(t) ? Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0") : "--:--";
      function restoreRow() {
        if (!row) return;
        if (mark?.isConnected) mark.replaceWith(row);
        else row.remove();
        row = mark = null;
      }
      function restoreDialog() {
        if (!dialog) return;
        dialog.querySelectorAll("[data-on]").forEach((e) => e.removeAttribute("data-on"));
        if (anchor?.parentNode && dialog.parentNode === by("slot")) anchor.replaceWith(dialog);
        else anchor?.remove();
        by("slot").replaceChildren();
        dialog = anchor = wrapper = null;
      }
      function dispose() {
        if (closed) return;
        closed = true;
        w.cancelAnimationFrame(frame);
        w.clearInterval(syncId);
        restoreDialog();
        restoreRow();
        mini = null;
        el("pip").textContent = "互动小窗";
      }
      function back() {
        dispose();
        window.focus();
        w.close();
      }
      function paint(ts) {
        if (closed || w.closed) return;
        frame = w.requestAnimationFrame(paint);
        if (ts - lastDraw < 32 || dialog) return;
        const v = playEl();
        if (!v || v.readyState < 2 || !v.videoWidth || v === lastV && lastTime === v.currentTime)
          return;
        lastDraw = ts;
        lastTime = v.currentTime;
        lastV = v;
        const width = Math.min(1280, v.videoWidth), height = Math.round(width * v.videoHeight / v.videoWidth);
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }
        try {
          ctx.drawImage(v, 0, 0, width, height);
        } catch {
          warning = "此视频无法在小窗显示，请返回课程";
        }
      }
      function showQuestion(q) {
        if (wrapper !== q || !anchor?.isConnected || !dialog?.isConnected) restoreDialog();
        if (!dialog && q) {
          const source = q.querySelector(".el-dialog");
          if (source) {
            anchor = document.createComment("互动小窗");
            source.before(anchor);
            wrapper = q;
            dialog = source;
            by("slot").append(source);
            by("sheet").scrollTop = 0;
          }
        }
        by("sheet").hidden = !dialog;
        if (dialog) {
          dialog.querySelectorAll(".topic-item").forEach((e) => e.toggleAttribute("data-on", selected(e)));
          const msg = el("msg").textContent;
          set(
            "tag",
            msg.startsWith("DeepSeek") || msg.startsWith("参考答案") || msg.startsWith("弹题已作答") || msg.startsWith("练习未答对") ? msg + (attempt && (!answeredAt || msg.startsWith("练习未答对")) ? " · " + el("hint").textContent : "") : !running ? "连播未启动 · 点击下方「开始连播」" : ai && !ai.enabled() && !el("auto").checked ? "DeepSeek 未启用 · 请点课程页的扩展图标设置" : "随堂练习 · " + el("hint").textContent
          );
        }
      }
      function mountNext(next) {
        if (next === row) return;
        restoreRow();
        if (!next) return;
        row = next;
        mark = next.cloneNode(true);
        mark.querySelectorAll("[id]").forEach((e) => e.removeAttribute("id"));
        mark.removeAttribute("id");
        mark.title = "已移至互动小窗，点击还原到目录";
        mark.addEventListener(
          "click",
          (e) => {
            e.preventDefault();
            e.stopImmediatePropagation();
            back();
          },
          true
        );
        row.replaceWith(mark);
        by("next").append(row);
      }
      by("next").addEventListener(
        "click",
        (e) => {
          if (!row || !row.contains(e.target) || !isTree() || quiz() || other() || locked(row) || !mark?.isConnected) {
            e.preventDefault();
            e.stopImmediatePropagation();
            return;
          }
          from = current();
          pending = key(row);
          limit = Date.now() + 9e3;
          warning = "";
          restoreRow();
          set("label", "切换中…");
          by("next").setAttribute("aria-disabled", "true");
          if (running) {
            target = pending;
            until = limit + 3e3;
            ended = 0;
            op++;
            waitPlay = false;
            pauseAt = resume = 0;
          }
        },
        true
      );
      by("next").onkeydown = (e) => {
        if (row && ["Enter", " "].includes(e.key)) {
          e.preventDefault();
          const item = row;
          back();
          item.scrollIntoView({ block: "center" });
        }
      };
      function sync() {
        if (closed) return;
        if (w.closed || !host.isConnected || !isTree()) {
          dispose();
          if (!w.closed) w.close();
          return;
        }
        set("run", running ? "停止连播" : "开始连播");
        by("advance").checked = el("advance").checked;
        const mode = aiStatus.textContent.replace("DeepSeek · ", "").split(" · ")[0].split("（")[0];
        set(
          "ai",
          ai?.enabled() ? "AI " + mode : el("auto").checked ? "本地匹配" : ai ? "AI 关闭" : "手动作答"
        );
        by("ai").title = ai ? aiStatus.textContent : el("hint").textContent;
        const v = playEl(), id = current(), blocked = other(), q = quiz();
        if (pending && id === pending && v && !v.ended && v.readyState >= 1) {
          pending = "";
          warning = "";
          if (!running && !q && !blocked && v.paused)
            v.play().catch(() => {
              warning = "请点击播放";
            });
        } else if (pending && Date.now() > limit) {
          warning = "切换未完成，请回课程查看目录";
          if (running && target === pending) stop(warning);
          pending = "";
        }
        if (id && id !== from && !pending && warning.startsWith("切换")) warning = "";
        showQuestion(!blocked && q && practice(q) ? q === dialog ? wrapper : q : null);
        if (q) hadQuiz = true;
        if (!q && !blocked && hadQuiz && v) {
          hadQuiz = false;
          if (!running && v.paused && !v.ended)
            v.play().catch(() => {
              warning = "请点击播放";
            });
        }
        if (mark && !mark.isConnected) restoreRow();
        const list = rows(), i = list.findIndex((r) => key(r) === id);
        const candidate = i < 0 ? null : list.slice(i + 1).find((r) => key(r) && !locked(r));
        const next = blocked || q || pending ? null : candidate === mark ? row : candidate || null;
        mountNext(next);
        by("next").setAttribute("aria-disabled", String(!row));
        by("next").tabIndex = row ? 0 : -1;
        by("next").dataset.unit = key(row);
        by("next").title = row ? "下一节 · " + key(row) + " " + txt(row.querySelector(".catalogue_title")) : "";
        set("label", pending ? "切换中…" : !candidate && i >= 0 ? "已到末节" : "下一节 ▸");
        const disabled2 = !!(blocked || q || pending || !v);
        by("toggle").disabled = disabled2;
        by("sound").disabled = !v;
        set("toggle", v?.ended ? "重播" : v?.paused ? "播放" : "暂停");
        set("sound", v?.muted ? "开声音" : "静音");
        const name = id + " " + txt(list[i]?.querySelector(".catalogue_title"));
        set("lesson", name);
        by("lesson").title = name;
        set("clock", stamp(v?.currentTime) + " / " + stamp(v?.duration));
        by("elapsed").style.width = (v?.duration ? 100 * v.currentTime / v.duration : 0) + "%";
        const note = blocked ? "请回课程处理页面提示" : q && !dialog ? "请回课程完成当前题目" : pending ? "正在切换到 " + pending : warning || (!v ? "正在加载视频…" : "");
        set("notice", note);
        by("notice").hidden = !note || !!dialog;
      }
      by("run").onclick = () => el("go").click();
      by("advance").onchange = () => {
        el("advance").checked = by("advance").checked;
        if (el("advance").checked && !running) start();
      };
      by("advance").title = "使用插件切换目录。运行 Windows 版 PipNext 时请关闭此项";
      by("back").onclick = back;
      for (const type of ["pointerdown", "keydown"])
        by("sheet").addEventListener(
          type,
          (event) => {
            if (event.isTrusted) manual = true;
          },
          true
        );
      by("toggle").onclick = () => {
        const v = playEl();
        if (!v || other() || quiz()) return;
        input = Date.now();
        warning = "";
        if (v.paused || v.ended) {
          ended = 0;
          pauseAt = 0;
          v.play().catch(() => {
            warning = "请回课程启动播放";
          });
        } else {
          if (running) stop("已暂停，点「开始连播」继续");
          v.pause();
        }
        sync();
      };
      by("sound").onclick = () => {
        const v = playEl();
        if (v) v.muted = !v.muted;
        sync();
      };
      w.addEventListener("pagehide", dispose, { once: true });
      const syncId = w.setInterval(sync, 300);
      mini = {
        w,
        back,
        question: (q) => q === wrapper && dialog ? dialog : q,
        advance() {
          if (closed || w.closed || pending || !row || !mark?.isConnected || !row.isConnected || !isTree() || quiz() || other() || locked(row))
            return false;
          const list = rows();
          const i = list.findIndex((item) => key(item) === unit);
          if (i < 0 || list.slice(i + 1).find((item) => key(item) && !locked(item)) !== mark)
            return false;
          row.click();
          return true;
        }
      };
      el("pip").textContent = "关闭小窗";
      if (!running && (ai?.auto() || el("advance").checked || el("auto").checked)) start();
      sync();
      frame = w.requestAnimationFrame(paint);
    }
    el("pip").onclick = async () => {
      if (mini) return mini.back();
      if (!window.documentPictureInPicture)
        return say("当前浏览器不支持互动小窗，请用桌面 Chrome 或普通画中画");
      if (!playEl()) return say("请等待课程播放器加载");
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture().catch(() => {
        });
        return say("已退出普通画中画，请再点一次「互动小窗」");
      }
      let w;
      try {
        w = await window.documentPictureInPicture.requestWindow({ width: 560, height: 385 });
        setupMini(w);
      } catch {
        w?.close();
        say("无法打开互动小窗，请在 Chrome 课程页中重试");
      }
    };
    el("native").onclick = async () => {
      if (mini) return mini.back();
      try {
        if (document.pictureInPictureElement) await document.exitPictureInPicture();
        else await playEl().requestPictureInPicture();
      } catch {
        say("此视频暂不支持普通画中画");
      }
    };
    window.addEventListener("pagehide", () => mini?.w.close(), { signal });
    el("copy").onclick = async () => {
      try {
        await navigator.clipboard.writeText(copyText);
        el("hint").textContent = "已复制当前题目和选项";
      } catch {
        el("hint").textContent = "浏览器未允许复制，请直接查看题面";
      }
    };
    el("mini").onclick = () => {
      const sec = root.querySelector("section");
      sec.hidden = !sec.hidden;
      el("mini").textContent = sec.hidden ? "展开" : "收起";
    };
    const timer = setInterval(tick, 450);
    signal.addEventListener(
      "abort",
      () => {
        clearInterval(timer);
        stop("已离开本课程");
        mini?.back();
        host.remove();
      },
      { once: true }
    );
    tick();
  }

  // src/yuketang.js
  function mountRain(base, signal) {
    const host = document.createElement("div");
    host.id = "course-pip-panel";
    host.dataset.version = "2.6.1";
    host.style.cssText = "position:fixed;bottom:16px;right:18px;z-index:2147483600";
    const ui = host.attachShadow({ mode: "open" });
    ui.innerHTML = `<style>
    :host{all:initial}article{background:#102c40;color:white;box-shadow:0 5px 22px #16305138;
    border-radius:13px;padding:12px 15px;font:14px/1.55 "Microsoft Yahei",sans-serif}
    header{display:flex;align-items:center;justify-content:space-between;gap:15px}
    section{width:263px}p{margin:7px 0}small{color:#b9dce8;font-size:12px;display:block}
    button{font:inherit;cursor:pointer;background:#244961;color:white;border:none;padding:5px 10px;border-radius:7px}
    #go{background:#80e5cd;color:#07392e;font-weight:600}#mini{padding:0 6px}
    button:hover{filter:brightness(1.14)}label{cursor:pointer;font-size:12px}
    input{vertical-align:middle;accent-color:#80e5cd}footer{display:flex;gap:7px;margin:9px 0}
  </style><article><header><strong>课程连播</strong><button id="mini">收起</button></header>
  <section><p id="msg">打开视频后点「开始连播」</p><small id="info"></small>
  <footer><button id="go">开始连播</button><button id="pip">画中画</button></footer>
  <label><input type="checkbox" checked id="bg"> 遮挡暂停后尝试恢复</label>
  <small>后台播放是否计入进度以课程页面为准</small></section></article>`;
    document.body.append(host);
    const el = (x) => ui.getElementById(x);
    const say = (s) => {
      el("msg").textContent = s;
    };
    const control = () => document.querySelector(".learning-space-control-unit")?.__vue__?._setupProxy;
    const onVideo = () => location.pathname.startsWith(base + "video/");
    const id = () => location.pathname.split("/").filter(Boolean).pop();
    const player = () => [...document.querySelectorAll(".learning-center-player video, .learning-space-video video")].filter((v) => v.getClientRects().length).sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0];
    function catalog() {
      const c = control();
      const all = c?.navigationLeafList || [];
      const status = c?.router?.app?.$store?.state?.aiCloudStore?.progressInfo?.leaf_schedules || document.querySelector(".learning-space-control-unit")?.__vue__?.$store?.state?.aiCloudStore?.progressInfo?.leaf_schedules || {};
      const videos = all.filter((x) => Number(x.leaf_type) === 0 && x.id && !x.isSelfTest);
      const available = videos.filter((x) => !x.locked && !x.is_locked && x.is_publish !== false);
      const done = (x) => {
        const v = status[x.id];
        return v === 1 || v?.status > 2 || v?.status === void 0 && v?.total > 0 && v.done === v.total;
      };
      return { c, videos, available, done };
    }
    function blocked() {
      return [
        ...document.querySelectorAll(
          'dialog[open],[role="dialog"],.el-message-box__wrapper,.el-dialog__wrapper,.v-modal,.captcha,.video-question,.xt_video_player_question,.question-mask,.exercise-iframe,.learning-center-player [class*="quiz"],.learning-center-player [class*="question-box"]'
        )
      ].some(
        (e) => e.getClientRects().length && e.clientWidth > 40 && e.clientHeight > 25 && getComputedStyle(e).visibility !== "hidden"
      );
    }
    let active = false, video = null, current = "", target = "", deadline = 0, endedAt = 0;
    let loss = 0, lastInput = 0, resumeAt = 0, waiting = false, attempt = 0, played = 0;
    const seen = /* @__PURE__ */ new Set(), check = [];
    function stop(message, pause = false) {
      active = false;
      attempt++;
      waiting = false;
      target = "";
      endedAt = resumeAt = loss = 0;
      if (pause && video?.isConnected && !video.paused) video.pause();
      el("go").textContent = "开始连播";
      say(message);
    }
    function play(v) {
      if (!active || blocked()) return stop("请先处理页面提示，再开始连播", true);
      const token = ++attempt;
      waiting = true;
      deadline = Date.now() + 3e4;
      say("正在启动播放器…");
      v.play().then(() => {
        if (token !== attempt || !active) return;
        waiting = false;
        say("正在播放");
      }).catch(() => {
        if (token === attempt) stop("浏览器暂未允许播放，请点视频再开始连播");
      });
    }
    function attach(v) {
      video = v;
      current = id();
      target = "";
      endedAt = resumeAt = loss = 0;
      if (v.ended) endedAt = Date.now();
      else play(v);
    }
    function advance() {
      const { c, available, done } = catalog();
      const pos = available.findIndex((x) => String(x.id) === current);
      if (pos < 0 || !c?.handleUnitChange) return stop("未读到目录，已停止。请刷新课程页后重试");
      const rate = document.querySelector(".rate-detail .text")?.textContent.trim() || "";
      if (!done(available[pos]) && !/已完成|completed/i.test(rate)) check.push(current);
      seen.add(current);
      played++;
      const next = available.slice(pos + 1).concat(available.slice(0, pos)).find((x) => !seen.has(String(x.id)) && !done(x));
      if (!next)
        return stop(
          "本轮播完 " + played + " 节，目录内没有其他可播视频。" + (check.length ? "有 " + check.length + " 节需核对完成度。" : "")
        );
      target = String(next.id);
      deadline = Date.now() + 3e4;
      endedAt = 0;
      say("正在切换到下一个视频…");
      try {
        c.handleUnitChange(next);
      } catch {
        stop("切换失败，请从目录打开下一节");
      }
    }
    function tick() {
      host.hidden = !onVideo();
      const now = Date.now();
      if (!onVideo()) {
        if (active) stop("已离开视频页");
        return;
      }
      const { videos, available, done } = catalog();
      const rate = document.querySelector(".rate-detail .text")?.textContent.trim() || "";
      const info = "目录 " + videos.length + " 节 · 已完成 " + available.filter(done).length + " 节" + (rate ? " · 本节" + rate : "");
      if (el("info").textContent !== info) el("info").textContent = info;
      if (!active) return;
      if (blocked()) return stop("检测到题目或弹窗，处理后请重新开始", true);
      if (target) {
        if (now > deadline) return stop("下一节未能加载，请检查网络或课程限制");
        if (id() !== target && id() !== current) return stop("手动切换后已停止连播");
        const v = player();
        if (id() === target && v && !v.ended && v.readyState >= 1 && String(control()?.leafInfo?.id ?? id()) === target)
          attach(v);
        return;
      }
      if (id() !== current || !video?.isConnected) return stop("视频已切换，请重新开始");
      if (waiting && now > deadline) return stop("请返回视频页，点击播放后继续");
      if (video.error) return stop("视频加载失败，请检查网络");
      if (video.ended && !endedAt) {
        endedAt = now;
        say("本节已播完，正在等待进度更新…");
      }
      if (endedAt) {
        if (!video.ended) return stop("检测到重新播放，已停止连播");
        if (now - endedAt >= 4e3) advance();
      } else if (resumeAt && now >= resumeAt) {
        resumeAt = 0;
        loss = 0;
        if (video.paused && el("bg").checked) play(video);
        else if (video.paused) stop("已暂停");
      }
    }
    function lost() {
      if (active && !target && video && !video.ended) loss = Date.now();
    }
    window.addEventListener(
      "blur",
      (e) => {
        if (e.target === window) lost();
      },
      { capture: true, signal }
    );
    window.addEventListener(
      "focus",
      (e) => {
        if (e.target === window) lost();
      },
      { capture: true, signal }
    );
    document.addEventListener("visibilitychange", lost, { capture: true, signal });
    for (const type of ["pointerdown", "keydown"])
      document.addEventListener(
        type,
        (e) => {
          if (e.isTrusted && e.target !== host && (e.type === "pointerdown" || [" ", "k", "K", "MediaPlayPause", "MediaPause"].includes(e.key)))
            lastInput = Date.now();
        },
        { capture: true, signal }
      );
    document.addEventListener(
      "pause",
      (e) => {
        if (!active || target || e.target !== video || video.ended || !video.paused) return;
        const now = Date.now();
        if (el("bg").checked && now - loss < 2e3 && now - lastInput > 450 && !blocked()) {
          resumeAt = now + 600;
          say("窗口切换后暂停，准备恢复…");
        } else stop("已暂停，点「开始连播」继续");
      },
      { capture: true, signal }
    );
    el("go").onclick = () => {
      if (active) return stop("已停止连播", true);
      const v = player();
      if (!v || !onVideo()) return say("未找到播放器，请等视频加载完成");
      if (!catalog().available.some((x) => String(x.id) === id())) return say("目录尚未就绪，请稍后重试");
      seen.clear();
      check.length = 0;
      played = 0;
      active = true;
      el("go").textContent = "停止连播";
      attach(v);
    };
    el("pip").onclick = async () => {
      try {
        if (document.pictureInPictureElement) await document.exitPictureInPicture();
        else await player().requestPictureInPicture();
      } catch {
        say("当前视频暂不支持画中画");
      }
    };
    el("mini").onclick = () => {
      const section = ui.querySelector("section");
      section.hidden = !section.hidden;
      el("mini").textContent = section.hidden ? "展开" : "收起";
    };
    function placePanel() {
      host.style.bottom = document.pictureInPictureElement ? "auto" : "16px";
      host.style.top = document.pictureInPictureElement ? "86px" : "auto";
    }
    document.addEventListener("enterpictureinpicture", placePanel, { capture: true, signal });
    document.addEventListener("leavepictureinpicture", placePanel, { capture: true, signal });
    const timer = setInterval(tick, 500);
    signal.addEventListener(
      "abort",
      () => {
        clearInterval(timer);
        stop("已离开本课程");
        host.remove();
      },
      { once: true }
    );
    placePanel();
    tick();
  }

  // src/main.js
  if (window === window.top && getRoute(location)) {
    const slot = Symbol.for("course-pip.session");
    const previous = window[slot];
    if (previous?.version === "2.6.1") {
      previous.refresh();
    } else {
      let refresh = function(reopen = true) {
        const route = getRoute(location);
        const key = route && route.platform + "|" + route.id;
        const panel = document.getElementById("course-pip-panel");
        if (key === current && (!key || panel)) {
          if (reopen && panel?.shadowRoot) {
            panel.shadowRoot.querySelector("section").hidden = false;
            panel.shadowRoot.getElementById("mini").textContent = "收起";
          }
          return;
        }
        controller?.abort();
        current = key;
        if (!route) return;
        controller = new AbortController();
        const mount = route.platform === "tree" ? mountTree : mountRain;
        mount(route.id, controller.signal);
      };
      previous?.dispose?.();
      let current = null, controller;
      const timer = setInterval(() => refresh(false), 700);
      window[slot] = {
        version: "2.6.1",
        refresh,
        dispose() {
          clearInterval(timer);
          controller?.abort();
        }
      };
      refresh();
    }
  }
})();
