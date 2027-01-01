(function () {
  "use strict";
  var cities = window.CITIES || [];

  var services = [
    { t: "门诊陪同", d: "陪同取号、候诊、缴费、检查和取药，协助熟悉门诊楼层和就诊顺序。", i: "M4 20V9l8-5 8 5v11M9 20v-6h6v6" },
    { t: "检查陪同", d: "陪同前往检验、影像、内镜等检查科室，协助按预约时间到达并保管检查资料。", i: "M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3M8 15h8" },
    { t: "住院协助", d: "协助办理入院手续、熟悉病区安排，住院期间按约定探视或协助沟通日常事务。", i: "M3 18v-6h18v6M3 15h18M6 12V8h5v4M3 18v2M21 18v2" },
    { t: "异地就医协助", d: "出发前整理病历、检查报告和用药清单，按公开交通信息规划从机场、火车站到医院的路线。", i: "M12 21s-6-5.3-6-10a6 6 0 1112 0c0 4.7-6 10-6 10zM12 9v4M10 11h4" },
    { t: "取报告与复诊协助", d: "协助领取报告、预约复诊，并把需要带给医生的资料整理在一起。", i: "M7 3h7l4 4v14H7zM14 3v4h4M10 12h6M10 16h6" },
    { t: "老年人和行动不便者陪同", d: "协助轮椅、排队和院内移动，减少独自就医时的奔波。", i: "M12 5a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM11 7v6h5l2 6M11 10h4M9 12a5 5 0 105 7" }
  ];
  var pains = [
    "异地就医时，不清楚从机场、高铁站或火车站怎么到医院，也不熟悉院区。",
    "医院科室多、楼宇分散，检查和取药要在不同楼层之间往返。",
    "不知道该挂哪个科，或同一症状涉及多个科室。",
    "老年人独自就医，挂号、缴费、取报告等环节容易忙乱。",
    "病历、影像片和用药记录没有带齐，复诊时需要重新说明病情。",
    "家属不能到场时，就诊过程缺少人协助和沟通。"
  ];
  var depts = [
    ["心血管内科", "常见于胸闷、胸痛、心悸、高血压和冠心病随访。就诊时可带上既往心电图、血压记录和正在服用的药物清单。"],
    ["神经内科", "常见于头痛、头晕、肢体麻木无力、癫痫和脑血管病随访。突发一侧肢体无力、言语不清或口角歪斜时，应尽快急诊。"],
    ["消化内科", "常见于胃痛、反酸、腹泻、便秘和肝病随访。做胃肠镜前通常需要按医院要求准备，预约时问清注意事项。"],
    ["呼吸内科", "常见于咳嗽、咳痰、气喘、肺部结节随访。可带上既往胸片或CT资料。"],
    ["内分泌科", "常见于糖尿病、甲状腺疾病和代谢问题。就诊前记录近期血糖或用药情况，有助于医生了解病情。"],
    ["骨科", "常见于骨折、关节疼痛、腰腿痛和运动损伤。可带上X线、CT或磁共振资料。"],
    ["妇产科", "常见于孕产检查、月经异常和妇科疾病。产检资料和既往手术记录建议一并携带。"],
    ["儿科", "儿童发热、咳嗽、腹泻和生长发育问题常看儿科。就诊时带上孩子的既往病历和疫苗接种记录。"],
    ["肿瘤相关科室", "肿瘤的诊断和治疗常由肿瘤内科、外科、放疗科等共同参与。病理报告和影像资料是复诊时的重要依据。"]
  ];
  var process = [
    ["院前沟通", "了解就诊医院、科室、时间和需要协助的环节，提醒准备病历、检查资料和用药清单。"],
    ["规划到院", "按公开交通信息确认从住处、机场或车站到医院的路线，约定会合地点。"],
    ["院内陪同", "陪同取号、候诊、缴费、检查和取药，协助在楼宇和楼层之间移动。"],
    ["诊后整理", "协助领取报告、整理医嘱和复诊安排，把需要带回的资料清点齐全。"]
  ];

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function $(id) { return document.getElementById(id); }

  // nav
  var toggle = document.querySelector(".nav-toggle");
  var links = $("navlinks");
  toggle.addEventListener("click", function () {
    var open = links.classList.toggle("open");
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
  });
  function closeMenu() { links.classList.remove("open"); toggle.setAttribute("aria-expanded", "false"); document.body.classList.remove("menu-open"); }
  toggle.addEventListener("click", function () { document.body.classList.toggle("menu-open", links.classList.contains("open")); });
  links.addEventListener("click", function (e) {
    if (e.target.closest("a")) closeMenu();
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeMenu(); });
  var navEl = document.querySelector(".nav");
  window.addEventListener("scroll", function () { navEl.classList.toggle("scrolled", window.scrollY > 8); }, { passive: true });

  // scroll spy
  if ("IntersectionObserver" in window) {
    var navAnchors = Array.prototype.slice.call(links.querySelectorAll('a[href^="#"]'));
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        navAnchors.forEach(function (a) { a.classList.toggle("active", a.getAttribute("href") === "#" + en.target.id && !a.classList.contains("nav-contact")); });
      });
    }, { rootMargin: "-40% 0px -55% 0px" });
    ["services", "pains", "departments", "hospitals", "routes", "process", "contact"].forEach(function (id) { var el = $(id); if (el) spy.observe(el); });

    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduce) {
      var rev = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); rev.unobserve(en.target); } });
      }, { rootMargin: "0px 0px -8% 0px" });
      document.querySelectorAll(".sec-head, .cards, .pain-list, .dept-grid, .finder, .hospital-layout, .route-panel, .process, .coverage, .contact-card").forEach(function (el) { el.classList.add("reveal"); rev.observe(el); });
      setTimeout(function () { document.querySelectorAll(".reveal:not(.in)").forEach(function (el) { el.classList.add("in"); }); }, 2500);
    }
  }

  // services
  $("serviceCards").innerHTML = services.map(function (s, i) {
    return '<article class="svc"><div class="svc-top"><div class="svc-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' + s.i + '"/></svg></div><span class="svc-num">0' + (i + 1) + '</span></div><h3>' + esc(s.t) + '</h3><p>' + esc(s.d) + '</p></article>';
  }).join("");

  $("painList").innerHTML = pains.map(function (p) { return "<li><p>" + esc(p) + "</p></li>"; }).join("");
  $("deptGrid").innerHTML = depts.map(function (d, i) { return '<article class="dept"><span class="dept-k">科室 0' + (i + 1) + '</span><h3>' + esc(d[0]) + '</h3><p>' + esc(d[1]) + '</p></article>'; }).join("");
  $("processList").innerHTML = process.map(function (p) { return "<li><h3>" + esc(p[0]) + "</h3><p>" + esc(p[1]) + "</p></li>"; }).join("");

  // flat hospital index
  var all = [];
  cities.forEach(function (c, ci) {
    c.hospitals.forEach(function (h, hi) {
      all.push({ c: c, ci: ci, hi: hi, h: h, key: ci + "-" + hi });
    });
  });

  var state = { prov: null, key: all[0].key, query: "" };

  function locLabel(c) { return c.province === c.capital ? c.province : c.province + " · " + c.capital; }

  function renderChips() {
    var html = '<button type="button" class="chip' + (state.prov === null ? " active" : "") + '" data-prov="" role="tab" aria-selected="' + (state.prov === null) + '">全部</button>';
    html += cities.map(function (c) {
      var on = state.prov === c.province;
      return '<button type="button" class="chip' + (on ? " active" : "") + '" data-prov="' + esc(c.province) + '" role="tab" aria-selected="' + on + '">' + esc(c.province) + (c.province !== c.capital ? "<small>" + esc(c.capital) + "</small>" : "") + "</button>";
    }).join("");
    $("provChips").innerHTML = html;
    $("provSelect").innerHTML = '<option value="">全部省份（31 个省会和首府）</option>' + cities.map(function (c) {
      return '<option value="' + esc(c.province) + '"' + (state.prov === c.province ? " selected" : "") + '>' + esc(locLabel(c)) + '</option>';
    }).join("");
  }

  function filtered() {
    var q = state.query.trim().toLowerCase();
    return all.filter(function (x) {
      if (state.prov && x.c.province !== state.prov) return false;
      if (!q) return true;
      var hay = [x.c.province, x.c.capital, x.h.name, x.h.campus, x.h.address, x.h.dept].join(" ").toLowerCase();
      return hay.indexOf(q) !== -1;
    });
  }

  function renderList() {
    var list = filtered();
    var box = $("hospitalList");
    if (!list.length) {
      box.innerHTML = '<p class="h-empty">没有找到匹配的医院，换个关键词试试。</p>';
      return list;
    }
    var html = "";
    var lastCi = -1;
    list.forEach(function (x) {
      if (x.ci !== lastCi) {
        if (lastCi !== -1) html += "</div>";
        html += '<div class="h-group"><div class="h-group-title">' + esc(locLabel(x.c)) + "</div>";
        lastCi = x.ci;
      }
      var hasRoute = x.h.routes && x.h.routes.length;
      html += '<button type="button" class="h-item' + (x.key === state.key ? " active" : "") + '" data-key="' + x.key + '" aria-pressed="' + (x.key === state.key) + '"><b>' + esc(x.h.name) + (hasRoute ? '<span class="rt">站点路线</span>' : "") + "</b><span>" + esc(x.h.campus) + " · " + esc(x.h.address) + "</span></button>";
    });
    html += "</div>";
    box.innerHTML = html;
    var provs = {};
    list.forEach(function (x) { provs[x.ci] = 1; });
    $("resultCount").innerHTML = list.length ? "共 <b>" + list.length + "</b> 家医院 · " + Object.keys(provs).length + " 个省会" : "没有匹配结果";
    $("searchClear").classList.toggle("show", !!state.query);
    return list;
  }

  function findKey(key) {
    for (var i = 0; i < all.length; i++) if (all[i].key === key) return all[i];
    return all[0];
  }

  function renderDetail() {
    var x = findKey(state.key);
    var h = x.h;
    var rows = "";
    rows += '<div class="hd-row"><dt>地址</dt><dd>' + esc(h.address) + "</dd></div>";
    if (h.dept) {
      rows += '<div class="hd-row"><dt>优势科室</dt><dd><div class="tags">' + h.dept.split("、").map(function (d) { return '<span class="tag">' + esc(d) + "</span>"; }).join("") + "</div></dd></div>";
    }
    if (h.local) rows += '<div class="hd-row"><dt>市内交通</dt><dd>' + esc(h.local) + "</dd></div>";
    if (h.routes && h.routes.length) {
      rows += '<div class="hd-row"><dt>站点到院</dt><dd>' + h.routes.map(function (r) { return esc(r.from); }).join("、") + " 出发的路线已收录，可在下方 3D 路线中查看。</dd></div>";
    } else {
      rows += '<div class="hd-row"><dt>站点到院</dt><dd>暂未收录有公开来源的机场、高铁站或火车站到院路线' + (h.local ? "，3D 路线展示附近地铁或公交到医院的示意。" : "。") + "</dd></div>";
    }
    if (h.links && h.links.length) {
      rows += '<div class="hd-row"><dt>资料来源</dt><dd class="hd-links">' + h.links.map(function (l) { return '<a href="' + esc(l.href) + '" target="_blank" rel="noopener noreferrer">' + esc(l.label) + " ↗</a>"; }).join("") + "</dd></div>";
    }
    $("hospitalDetail").innerHTML =
      '<div class="hd-top"><div class="hd-meta"><span class="hd-loc">' + esc(locLabel(x.c)) + '</span>' + (h.routes && h.routes.length ? '<span class="hd-badge">已收录 ' + h.routes.length + ' 条站点到院路线</span>' : "") + '</div><h3>' + esc(h.name) + "</h3><p>" + esc(h.campus) + "</p></div>" +
      '<dl class="hd-body">' + rows + "</dl>" +
      '<div class="hd-actions"><div><a class="btn btn-primary" href="#routes" data-route="' + x.key + '">查看 3D 到院路线 <span class="arr" aria-hidden="true">→</span></a><p class="note" style="margin:10px 0 0">信息来自公开资料，出行前请以医院当日公布为准。</p></div>' +
      '<div class="hd-nav"><button type="button" data-step="-1">← 上一家</button><button type="button" data-step="1">下一家 →</button></div></div>';
  }

  function refresh(keepSelection) {
    renderChips();
    var list = renderList();
    if (list.length && !list.some(function (x) { return x.key === state.key; })) {
      state.key = list[0].key;
      renderList();
      renderDetail();
      if (!keepSelection) emit();
    }
  }

  function emit() {
    document.dispatchEvent(new CustomEvent("hospitalchange", { detail: { key: state.key } }));
  }

  $("provChips").addEventListener("click", function (e) {
    var b = e.target.closest(".chip");
    if (!b) return;
    state.prov = b.dataset.prov || null;
    refresh();
  });
  $("hospitalList").addEventListener("click", function (e) {
    var b = e.target.closest(".h-item");
    if (!b) return;
    state.key = b.dataset.key;
    renderList();
    renderDetail();
    emit();
    scrollDetailOnMobile();
  });
  $("search").addEventListener("input", function (e) {
    state.query = e.target.value;
    refresh();
  });
  $("searchClear").addEventListener("click", function () {
    state.query = "";
    $("search").value = "";
    refresh();
    $("search").focus();
  });
  $("provSelect").addEventListener("change", function (e) {
    state.prov = e.target.value || null;
    refresh();
  });

  function stepHospital(dir) {
    var list = filtered();
    if (!list.length) list = all;
    var idx = 0;
    for (var i = 0; i < list.length; i++) if (list[i].key === state.key) idx = i;
    idx = (idx + dir + list.length) % list.length;
    state.key = list[idx].key;
    renderList();
    renderDetail();
    emit();
  }
  $("hospitalDetail").addEventListener("click", function (e) {
    var b = e.target.closest("[data-step]");
    if (!b) return;
    stepHospital(Number(b.dataset.step));
  });
  function scrollDetailOnMobile() {
    if (window.matchMedia("(max-width:760px)").matches) {
      setTimeout(function () { $("hospitalDetail").scrollIntoView({ behavior: "smooth", block: "start" }); }, 30);
    }
  }
  $("hospitalDetail").addEventListener("click", function (e) {
    var a = e.target.closest("[data-route]");
    if (!a) return;
    document.dispatchEvent(new CustomEvent("routeselect", { detail: { key: a.dataset.route } }));
  });

  $("coverageGrid").innerHTML = cities.map(function (c, ci) {
    return '<button type="button" class="cov" data-ci="' + ci + '"><b>' + esc(c.province) + (c.province !== c.capital ? "<small>" + esc(c.capital) + "</small>" : "") + "</b><span>" + c.hospitals.map(function (h) { return esc(h.name); }).join("<br>") + "</span></button>";
  }).join("");
  $("coverageGrid").addEventListener("click", function (e) {
    var b = e.target.closest(".cov");
    if (!b) return;
    var c = cities[Number(b.dataset.ci)];
    state.prov = c.province;
    state.query = "";
    $("search").value = "";
    state.key = b.dataset.ci + "-0";
    refresh(true);
    renderDetail();
    emit();
    $("hospitals").scrollIntoView({ behavior: "smooth" });
  });

  window.PeizhenData = {
    all: all,
    get: findKey,
    select: function (key) {
      var x = findKey(key);
      state.key = x.key;
      if (state.prov && state.prov !== x.c.province) state.prov = null;
      if (state.query) { state.query = ""; $("search").value = ""; }
      refresh(true);
      renderDetail();
    }
  };

  renderChips();
  renderList();
  renderDetail();
})();
