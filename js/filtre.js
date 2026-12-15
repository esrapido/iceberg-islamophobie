(function () {
  // Données structurées sur une base de 1 000 actes subis (taux global de recensement = 5 %, soit 50 actes)
  const ACT_TYPES = [
    {
      id: "injures",
      label: "Injures & harcèlement verbal",
      sublabel: "Espace public, transports, quotidien",
      color: "#0284c7",
      flows: {
        resignation: 211,
        banalisation: 223,
        peur: 40,
        institution: 27,
        out_personnes: 16,
        out_biens: 0
      },
      insight: "Fait le plus fréquent (52 % du vécu), mais quasi systématiquement arrêté par la banalisation (« ça arrive tout le temps ») et le sentiment qu'une plainte n'aboutira pas."
    },
    {
      id: "discriminations",
      label: "Discriminations subies",
      sublabel: "Emploi, logement, accès aux services",
      color: "#0369a1",
      flows: {
        resignation: 125,
        banalisation: 85,
        peur: 55,
        institution: 13,
        out_personnes: 2,
        out_biens: 0
      },
      insight: "Très peu visibles dans les statistiques policières : la preuve est difficile à réunir et ces litiges relèvent rarement d'une plainte pénale au commissariat."
    },
    {
      id: "menaces",
      label: "Menaces & intimidations",
      sublabel: "Intimidations directes ou en ligne",
      color: "#0ea5e9",
      flows: {
        resignation: 43,
        banalisation: 22,
        peur: 36,
        institution: 12,
        out_personnes: 7,
        out_biens: 0
      },
      insight: "La peur des représailles et la crainte d'aggraver la situation freinent fortement le dépôt de plainte."
    },
    {
      id: "agressions",
      label: "Agressions physiques",
      sublabel: "Violences corporelles, crachats, bousculades",
      color: "#38bdf8",
      flows: {
        resignation: 12,
        banalisation: 5,
        peur: 19,
        institution: 12,
        out_personnes: 7,
        out_biens: 0
      },
      insight: "Taux de signalement plus élevé que les injures, mais une part échappe encore au bilan si le mobile antireligieux n'est pas retenu dans la qualification."
    },
    {
      id: "degradations",
      label: "Dégradations & tags",
      sublabel: "Lieux de culte, cimetières, biens privés",
      color: "#f59e0b",
      flows: {
        resignation: 3,
        banalisation: 2,
        peur: 2,
        institution: 3,
        out_personnes: 0,
        out_biens: 18
      },
      insight: "Seule catégorie qui traverse majoritairement les filtres (64 % recensés) : les traces matérielles sont visibles et les responsables associatifs portent plainte."
    }
  ];

  const MIDDLE_NODES = [
    { id: "resignation", label: "« Rien n'aurait changé »", sublabel: "Manque de confiance (FRA)", type: "blocked", color: "#64748b" },
    { id: "banalisation", label: "Banalisation / « pas assez grave »", sublabel: "Routine quotidienne (FRA)", type: "blocked", color: "#94a3b8" },
    { id: "peur", label: "Peur ou méconnaissance", sublabel: "Représailles, démarches (FRA)", type: "blocked", color: "#cbd5e1" },
    { id: "institution", label: "Filtre institutionnel", sublabel: "Main courante, mobile non retenu", type: "blocked", color: "#475569" },
    { id: "passage", label: "Plainte enregistrée", sublabel: "Franchit les deux filtres (5 %)", type: "pass", color: "#ea580c" }
  ];

  const RIGHT_NODES = [
    { id: "out_personnes", label: "Atteintes aux personnes", sublabel: "64 % du bilan officiel", color: "#ea580c" },
    { id: "out_biens", label: "Atteintes aux biens", sublabel: "36 % du bilan officiel", color: "#c2410c" }
  ];

  // Calcul des totaux
  ACT_TYPES.forEach(d => {
    d.total = Object.values(d.flows).reduce((a, b) => a + b, 0);
  });

  const TOTAL_ACTS = d3.sum(ACT_TYPES, d => d.total); // 1 000

  const container = d3.select("#viz-filtre");
  const detailPanel = d3.select("#flow-detail-panel");
  const resetBtn = d3.select("#reset-flow-btn");
  const tooltip = d3.select("#tooltip");

  let selectedLeftId = null;

  const width = 860;
  const height = 520;
  const margin = { top: 42, right: 195, bottom: 20, left: 205 };
  const innerH = height - margin.top - margin.bottom;

  const colX = {
    left: margin.left,
    mid: width * 0.54,
    right: width - margin.right
  };
  const nodeW = 16;

  const svg = container.append("svg")
    .attr("viewBox", `0 0 ${width} ${height}`)
    .style("width", "100%")
    .style("height", "auto");

  // Titres des 3 colonnes
  const headers = [
    { x: colX.left, anchor: "end", title: "1. TOUS LES ACTES SUBIS", sub: "Base 1 000 faits vécus" },
    { x: colX.mid + nodeW / 2, anchor: "middle", title: "2. LES RAISONS DE BLOCAGE", sub: "950 arrêtés · 50 passent" },
    { x: colX.right + nodeW, anchor: "start", title: "3. ACTES RECENSÉS", sub: "50 sortent (5 % officiels)" }
  ];

  headers.forEach(h => {
    svg.append("text")
      .attr("x", h.x)
      .attr("y", 16)
      .attr("text-anchor", h.anchor)
      .attr("font-size", "11px")
      .attr("font-weight", "700")
      .attr("fill", "#0f172a")
      .text(h.title);

    svg.append("text")
      .attr("x", h.x)
      .attr("y", 30)
      .attr("text-anchor", h.anchor)
      .attr("font-size", "10.5px")
      .attr("fill", "#64748b")
      .text(h.sub);
  });

  // Mise en page verticale proportionnelle
  const gapLeft = 10;
  const scaleLeft = (innerH - gapLeft * (ACT_TYPES.length - 1)) / TOTAL_ACTS;

  let curY = margin.top;
  ACT_TYPES.forEach(d => {
    d.x = colX.left;
    d.y = curY;
    d.h = d.total * scaleLeft;
    d.outOffset = 0;
    curY += d.h + gapLeft;
  });

  // Calcul des totaux du milieu
  MIDDLE_NODES.forEach(m => {
    if (m.id === "passage") {
      m.total = d3.sum(ACT_TYPES, a => a.flows.out_personnes + a.flows.out_biens);
    } else {
      m.total = d3.sum(ACT_TYPES, a => a.flows[m.id]);
    }
    m.inOffset = 0;
    m.outOffset = 0;
  });

  const gapMid = 14;
  const scaleMid = (innerH - gapMid * (MIDDLE_NODES.length - 1)) / TOTAL_ACTS;

  curY = margin.top;
  MIDDLE_NODES.forEach(m => {
    m.x = colX.mid;
    m.y = curY;
    m.h = Math.max(14, m.total * scaleMid);
    m.effScale = m.h / m.total;
    curY += m.h + gapMid;
  });

  // Calcul des totaux de droite (les 50 recensés, agrandis visuellement pour être bien lisibles)
  RIGHT_NODES.forEach(r => {
    r.total = d3.sum(ACT_TYPES, a => a.flows[r.id]);
    r.inOffset = 0;
  });

  const totalRight = d3.sum(RIGHT_NODES, r => r.total); // 50
  const rightAreaH = 150;
  const gapRight = 18;
  const scaleRight = (rightAreaH - gapRight) / totalRight;

  curY = height - margin.bottom - rightAreaH;
  RIGHT_NODES.forEach(r => {
    r.x = colX.right;
    r.y = curY;
    r.h = r.total * scaleRight;
    r.effScale = r.h / r.total;
    curY += r.h + gapRight;
  });

  // Générateur de rubans Bézier (courbes douces)
  function ribbonPath(x0, y0Top, y0Bot, x1, y1Top, y1Bot) {
    const cx = (x0 + x1) / 2;
    return `
      M ${x0},${y0Top}
      C ${cx},${y0Top} ${cx},${y1Top} ${x1},${y1Top}
      L ${x1},${y1Bot}
      C ${cx},${y1Bot} ${cx},${y0Bot} ${x0},${y0Bot}
      Z
    `;
  }

  // Construction de tous les liens (Gauche -> Milieu et Milieu -> Droite)
  const links = [];
  const midMap = Object.fromEntries(MIDDLE_NODES.map(m => [m.id, m]));
  const rightMap = Object.fromEntries(RIGHT_NODES.map(r => [r.id, r]));

  ACT_TYPES.forEach(act => {
    // 1. Liens vers les 4 blocages
    ["resignation", "banalisation", "peur", "institution"].forEach(blockId => {
      const val = act.flows[blockId];
      if (val <= 0) return;
      const target = midMap[blockId];

      const y0Top = act.y + act.outOffset;
      const y0Bot = y0Top + val * scaleLeft;
      act.outOffset += val * scaleLeft;

      const y1Top = target.y + target.inOffset;
      const y1Bot = y1Top + val * target.effScale;
      target.inOffset += val * target.effScale;

      links.push({
        sourceId: act.id,
        sourceLabel: act.label,
        targetLabel: target.label,
        value: val,
        isBlocked: true,
        color: act.color,
        path: ribbonPath(act.x + nodeW, y0Top, y0Bot, target.x, y1Top, y1Bot)
      });
    });

    // 2. Liens qui passent (Gauche -> Passage -> Droite)
    ["out_personnes", "out_biens"].forEach(outId => {
      const val = act.flows[outId];
      if (val <= 0) return;
      const passNode = midMap["passage"];
      const rightNode = rightMap[outId];

      const y0Top = act.y + act.outOffset;
      const y0Bot = y0Top + val * scaleLeft;
      act.outOffset += val * scaleLeft;

      const yMidInTop = passNode.y + passNode.inOffset;
      const yMidInBot = yMidInTop + val * passNode.effScale;
      passNode.inOffset += val * passNode.effScale;

      const yMidOutTop = passNode.y + passNode.outOffset;
      const yMidOutBot = yMidOutTop + val * passNode.effScale;
      passNode.outOffset += val * passNode.effScale;

      const yRightTop = rightNode.y + rightNode.inOffset;
      const yRightBot = yRightTop + val * rightNode.effScale;
      rightNode.inOffset += val * rightNode.effScale;

      // Segment Gauche -> Milieu (Passage)
      links.push({
        sourceId: act.id,
        sourceLabel: act.label,
        targetLabel: "Plainte enregistrée",
        value: val,
        isBlocked: false,
        color: "#ea580c",
        path: ribbonPath(act.x + nodeW, y0Top, y0Bot, passNode.x, yMidInTop, yMidInBot)
      });

      // Segment Milieu (Passage) -> Droite (Recensé)
      links.push({
        sourceId: act.id,
        sourceLabel: act.label,
        targetLabel: rightNode.label,
        value: val,
        isBlocked: false,
        color: "#ea580c",
        path: ribbonPath(passNode.x + nodeW, yMidOutTop, yMidOutBot, rightNode.x, yRightTop, yRightBot)
      });
    });
  });

  // Dessin des rubans
  const ribbonsGroup = svg.append("g");
  const ribbonPaths = ribbonsGroup.selectAll("path")
    .data(links)
    .join("path")
    .attr("class", "flow-ribbon")
    .attr("d", d => d.path)
    .attr("fill", d => d.color)
    .attr("opacity", d => d.isBlocked ? 0.24 : 0.78)
    .on("click", (event, d) => selectBranch(d.sourceId))
    .on("mousemove", (event, d) => {
      tooltip
        .style("opacity", 1)
        .style("left", `${event.clientX + 12}px`)
        .style("top", `${event.clientY + 12}px`)
        .html(`<strong>${d.sourceLabel}</strong> → ${d.targetLabel}<br><strong>${d.value} actes</strong> (sur 1 000 subis)`);
    })
    .on("mouseleave", () => tooltip.style("opacity", 0));

  // Dessin des nœuds de GAUCHE (cliquables)
  const leftGroup = svg.append("g");
  const leftNodes = leftGroup.selectAll("g")
    .data(ACT_TYPES)
    .join("g")
    .attr("class", "flow-node-left")
    .on("click", (event, d) => selectBranch(d.id));

  leftNodes.append("rect")
    .attr("x", d => d.x)
    .attr("y", d => d.y)
    .attr("width", nodeW)
    .attr("height", d => d.h)
    .attr("rx", 3)
    .attr("fill", d => d.color);

  leftNodes.append("text")
    .attr("x", d => d.x - 8)
    .attr("y", d => d.y + d.h / 2 - 4)
    .attr("text-anchor", "end")
    .attr("font-size", "11.5px")
    .attr("font-weight", "700")
    .attr("fill", "#0f172a")
    .text(d => `${d.label} (${d.total})`);

  leftNodes.append("text")
    .attr("x", d => d.x - 8)
    .attr("y", d => d.y + d.h / 2 + 10)
    .attr("text-anchor", "end")
    .attr("font-size", "10px")
    .attr("fill", "#64748b")
    .text(d => d.sublabel);

  // Dessin des nœuds du MILIEU (blocages + passage)
  const midGroup = svg.append("g");
  const midNodes = midGroup.selectAll("g")
    .data(MIDDLE_NODES)
    .join("g");

  midNodes.append("rect")
    .attr("x", d => d.x)
    .attr("y", d => d.y)
    .attr("width", nodeW)
    .attr("height", d => d.h)
    .attr("rx", 3)
    .attr("fill", d => d.color);

  // Petit trait "mur d'arrêt" à droite des nœuds bloqués
  midNodes.filter(d => d.type === "blocked")
    .append("line")
    .attr("x1", d => d.x + nodeW + 4)
    .attr("x2", d => d.x + nodeW + 4)
    .attr("y1", d => d.y)
    .attr("y2", d => d.y + d.h)
    .attr("stroke", "#ef4444")
    .attr("stroke-width", 2.5);

  midNodes.append("text")
    .attr("x", d => d.x + nodeW + 10)
    .attr("y", d => d.y + d.h / 2 - 3)
    .attr("font-size", "11px")
    .attr("font-weight", "700")
    .attr("fill", d => d.type === "pass" ? "#ea580c" : "#1e293b")
    .text(d => `${d.label} (${d.total})`);

  midNodes.append("text")
    .attr("x", d => d.x + nodeW + 10)
    .attr("y", d => d.y + d.h / 2 + 10)
    .attr("font-size", "9.5px")
    .attr("fill", "#64748b")
    .text(d => d.sublabel);

  // Dessin des nœuds de DROITE (sortie officielle)
  const rightGroup = svg.append("g");
  const rightNodes = rightGroup.selectAll("g")
    .data(RIGHT_NODES)
    .join("g");

  rightNodes.append("rect")
    .attr("x", d => d.x)
    .attr("y", d => d.y)
    .attr("width", nodeW)
    .attr("height", d => d.h)
    .attr("rx", 3)
    .attr("fill", d => d.color);

  rightNodes.append("text")
    .attr("x", d => d.x + nodeW + 8)
    .attr("y", d => d.y + d.h / 2 - 3)
    .attr("font-size", "11.5px")
    .attr("font-weight", "700")
    .attr("fill", "#ea580c")
    .text(d => `${d.label} (${d.total})`);

  rightNodes.append("text")
    .attr("x", d => d.x + nodeW + 8)
    .attr("y", d => d.y + d.h / 2 + 10)
    .attr("font-size", "10px")
    .attr("fill", "#64748b")
    .text(d => d.sublabel);

  // Fonction de sélection d'une branche à gauche
  function selectBranch(actId) {
    if (selectedLeftId === actId) {
      resetSelection();
      return;
    }
    selectedLeftId = actId;
    resetBtn.attr("hidden", null);

    const act = ACT_TYPES.find(d => d.id === actId);
    const outCount = act.flows.out_personnes + act.flows.out_biens;
    const blockedCount = act.total - outCount;
    const outRate = ((outCount / act.total) * 100).toFixed(1).replace(".", ",");

    // Mise en évidence des rubans de la branche sélectionnée
    ribbonPaths
      .attr("opacity", d => {
        if (d.sourceId !== actId) return 0.04;
        return d.isBlocked ? 0.55 : 0.95;
      });

    leftNodes.attr("opacity", d => d.id === actId ? 1 : 0.35);

    detailPanel
      .classed("is-recense", outCount > blockedCount)
      .classed("is-non-recense", outCount <= blockedCount)
      .html(`
        <div class="detail-header">
          <span class="badge badge-non-recense">${act.total} actes subis</span>
          <span class="badge badge-recense">${outCount} recensés à droite (${outRate} %)</span>
        </div>
        <p class="detail-title">Cycle : ${act.label}</p>
        <p class="detail-meta">${act.insight}</p>
        <div class="flow-cycle-stats">
          <span class="stat-pill">« Rien n'aurait changé » : <strong>${act.flows.resignation}</strong></span>
          <span class="stat-pill">Banalisation : <strong>${act.flows.banalisation}</strong></span>
          <span class="stat-pill">Peur / méconnaissance : <strong>${act.flows.peur}</strong></span>
          <span class="stat-pill">Filtre institutionnel : <strong>${act.flows.institution}</strong></span>
          <span class="stat-pill" style="border-color:#ea580c;color:#ea580c">Sortie officielle : <strong>${outCount}</strong></span>
        </div>
      `);
  }

  function resetSelection() {
    selectedLeftId = null;
    resetBtn.attr("hidden", true);
    ribbonPaths.attr("opacity", d => d.isBlocked ? 0.24 : 0.78);
    leftNodes.attr("opacity", 1);
    detailPanel
      .classed("is-recense", false)
      .classed("is-non-recense", false)
      .html(`
        <p class="detail-placeholder">
          👆 <strong>Vue d'ensemble (1 000 actes subis) :</strong> 950 actes s'arrêtent en chemin et seuls <strong>50 (5 %)</strong> ressortent à droite. Cliquez sur une catégorie à gauche pour tracer son cycle précis.
        </p>
      `);
  }

  resetBtn.on("click", resetSelection);
})();