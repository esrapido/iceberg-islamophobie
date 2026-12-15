const OFFICIAL_ACTS = 326;
const REPORTING_RATE = 5; // Taux de référence VRS : 5 % (1 sur 20)
const COLS = 60;          // 60 carrés par ligne
const CELL = 10;          // Taille d'un carré (1 carré = 1 acte)
const GAP = 2;            // Espace entre carrés
const MARGIN_TOP = 28;
const WATER_GAP = 26;     // Espace pour la ligne de flottaison

const COLOR_RECENSE = "#ea580c";
const COLOR_NON_RECENSE = "#0284c7";

const container = d3.select("#viz-iceberg");
const tooltip = d3.select("#tooltip");
const detailPanel = d3.select("#act-detail-panel");

let selectedActId = null;

const svgWidth = COLS * (CELL + GAP) + 10;
const svg = container.append("svg")
  .attr("viewBox", `0 0 ${svgWidth} 500`)
  .style("width", "100%")
  .style("height", "auto");

const gridGroup = svg.append("g").attr("transform", `translate(5, ${MARGIN_TOP})`);
const waterGroup = svg.append("g");

// Typologie des 326 actes recensés (Ministère de l'Intérieur 2025 : 64 % personnes, 36 % biens)
function getRecordedActType(index) {
  if (index < 209) {
    if (index < 120) {
      return {
        type: "Injure, menace ou provocation verbale",
        categorie: "Atteinte aux personnes (64 % des actes recensés)",
        contexte: "Fait ayant donné lieu à un dépôt de plainte enregistré par la police ou la gendarmerie."
      };
    } else if (index < 185) {
      return {
        type: "Cyberharcèlement ou discours de haine en ligne",
        categorie: "Atteinte aux personnes (64 % des actes recensés)",
        contexte: "Contenu signalé et retenu au titre d'une infraction à caractère antireligieux."
      };
    } else {
      return {
        type: "Agression ou violence physique",
        categorie: "Atteinte aux personnes (64 % des actes recensés)",
        contexte: "Atteinte physique caractérisée (incluant les faits les plus graves recensés en 2025)."
      };
    }
  }
  if (index < 285) {
    return {
      type: "Dégradation ou tag sur un lieu de culte / cimetière",
      categorie: "Atteinte aux biens (36 % des actes recensés)",
      contexte: "Preuve matérielle visible sur place : taux de signalement très élevé par les responsables associatifs."
    };
  }
  return {
    type: "Dégradation d'un bien privé ou commerce",
    categorie: "Atteinte aux biens (36 % des actes recensés)",
    contexte: "Inscription ou détérioration ciblée constatée par les forces de l'ordre."
  };
}

// Typologie simulée des actes non recensés (profils enquêtes de victimation VRS / FRA)
function getUnrecordedActType(index) {
  const mod = index % 20;
  if (mod < 11) {
    return {
      type: "Injure ou remarque hostile dans l'espace public (non signalée)",
      categorie: "Harcèlement verbal quotidien (profil enquête VRS/FRA)",
      contexte: "95 % des victimes d'injures ne portent pas plainte (banalisation, absence de témoin, sentiment d'inutilité)."
    };
  }
  if (mod < 17) {
    return {
      type: "Discrimination à l'embauche, au logement ou dans un service",
      categorie: "Discrimination subie (profil enquête FRA EU-MIDIS III)",
      contexte: "Rarement portée au commissariat ; 93 % des discriminations dans l'UE ne sont signalées à aucune autorité."
    };
  }
  if (mod < 19) {
    return {
      type: "Intimidation ou menace non enregistrée",
      categorie: "Atteinte morale / menace (profil enquête VRS)",
      contexte: "Renoncement par peur des représailles ou méconnaissance des démarches."
    };
  }
  return {
    type: "Fait orienté en main courante ou sans qualification religieuse",
    categorie: "Angle mort institutionnel",
    contexte: "La victime s'est déplacée, mais le fait n'a pas été comptabilisé dans le bilan des actes antimusulmans."
  };
}

function buildDataset(ratePercent) {
  const totalEstimated = Math.round(OFFICIAL_ACTS / (ratePercent / 100));
  const unrecordedCount = totalEstimated - OFFICIAL_ACTS;
  const acts = [];

  for (let i = 0; i < OFFICIAL_ACTS; i++) {
    const info = getRecordedActType(i);
    acts.push({
      id: `rec-${i}`,
      index: i + 1,
      recense: true,
      col: i % COLS,
      row: Math.floor(i / COLS),
      ...info
    });
  }

  const emergedRows = Math.ceil(OFFICIAL_ACTS / COLS);
  for (let j = 0; j < unrecordedCount; j++) {
    const info = getUnrecordedActType(j);
    acts.push({
      id: `nonrec-${j}`,
      index: j + 1,
      recense: false,
      col: j % COLS,
      row: emergedRows + Math.floor(j / COLS),
      ...info
    });
  }

  return { acts, unrecordedCount, emergedRows };
}

function showActDetails(d) {
  selectedActId = d.id;

  gridGroup.selectAll("rect")
    .attr("stroke", item => item.id === selectedActId ? "#0f172a" : "none")
    .attr("stroke-width", item => item.id === selectedActId ? 2 : 0);

  detailPanel
    .classed("is-recense", d.recense)
    .classed("is-non-recense", !d.recense)
    .html(`
      <div class="detail-header">
        <span class="badge ${d.recense ? "badge-recense" : "badge-non-recense"}">
          ${d.recense ? `Acte recensé #${d.index} / ${OFFICIAL_ACTS}` : `Acte non recensé #${d.index} (estimé)`}
        </span>
        <span class="detail-meta">${d.categorie}</span>
      </div>
      <p class="detail-title">${d.type}</p>
      <p class="detail-meta">${d.contexte}</p>
    `);
}

function render() {
  const { acts, unrecordedCount, emergedRows } = buildDataset(REPORTING_RATE);

  const totalRows = Math.max(...acts.map(d => d.row)) + 1;
  const waterY = MARGIN_TOP + emergedRows * (CELL + GAP) + 8;
  const svgHeight = MARGIN_TOP + totalRows * (CELL + GAP) + WATER_GAP + 20;

  svg.attr("viewBox", `0 0 ${svgWidth} ${svgHeight}`);

  // Ligne de flottaison
  waterGroup.selectAll("*").remove();
  waterGroup.append("line")
    .attr("x1", 5)
    .attr("x2", svgWidth - 5)
    .attr("y1", waterY)
    .attr("y2", waterY)
    .attr("stroke", "#0ea5e9")
    .attr("stroke-width", 2)
    .attr("stroke-dasharray", "5,4");

  waterGroup.append("text")
    .attr("x", 5)
    .attr("y", 18)
    .attr("fill", COLOR_RECENSE)
    .attr("font-size", "11px")
    .attr("font-weight", "700")
    .text(`▲ PARTIE ÉMERGÉE : ${OFFICIAL_ACTS} actes recensés (1 carré = 1 acte)`);

  waterGroup.append("text")
    .attr("x", 5)
    .attr("y", waterY + 15)
    .attr("fill", COLOR_NON_RECENSE)
    .attr("font-size", "11px")
    .attr("font-weight", "700")
    .text(`▼ PARTIE IMMERGÉE : ~${unrecordedCount.toLocaleString("fr-FR")} actes non recensés (cliquez sur un carré pour voir son type)`);

  // Dessin des carrés
  gridGroup.selectAll("rect")
    .data(acts, d => d.id)
    .join("rect")
    .attr("width", CELL)
    .attr("height", CELL)
    .attr("rx", 2)
    .attr("x", d => d.col * (CELL + GAP))
    .attr("y", d => d.recense
      ? d.row * (CELL + GAP)
      : d.row * (CELL + GAP) + WATER_GAP)
    .attr("fill", d => d.recense ? COLOR_RECENSE : COLOR_NON_RECENSE)
    .on("click", function (event, d) {
      d3.select(this).raise();
      showActDetails(d);
    })
    .on("mousemove", (event, d) => {
      tooltip
        .style("opacity", 1)
        .style("left", `${event.clientX + 12}px`)
        .style("top", `${event.clientY + 12}px`)
        .html(`<strong>${d.recense ? "Recensé" : "Non recensé"}</strong> · ${d.type}<br><em>Cliquer pour détailler</em>`);
    })
    .on("mouseleave", () => tooltip.style("opacity", 0));
}

render();