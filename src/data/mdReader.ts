import type { MdStop, MdTour } from "./types";

function cleanMarkdownText(value?: string): string {
  return (value ?? "")
    .replace(/^>\s?/gm, "")
    .replace(/\*\*/g, "")
    .trim();
}

function extractSectionBlock(source: string, heading: string): string {
  const escaped = heading.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = source.match(
    new RegExp(`\\*\\*${escaped}\\*\\*\\s*\\n([\\s\\S]*?)(?=\\n\\*\\*|\\n##|\\n---|$)`),
  );
  return cleanMarkdownText(match?.[1]);
}

function parseMetaLineValue(section: string, label: string): string {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`\\*\\*${escaped}:\\*\\*\\s*([^\\n]+)`, "m");
  const line = section.match(regex)?.[1] ?? "";
  return line;
}

function extractInlineField(block: string, label: string): string {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = block.match(new RegExp(`\\*\\*${escaped}:\\*\\*\\s*([^·\\n]+)`));
  return match?.[1]?.trim() ?? "";
}

function extractAfterField(block: string, label: string): string {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = block.match(new RegExp(`\\*\\*${escaped}:\\*\\*\\s*([^\\n]+)`));
  return match?.[1]?.trim() ?? "";
}

function parseStopSection(stopSection: string): MdStop {
  const headerMatch = stopSection.match(/^## Parada (\d+) — (.+)$/m);
  const order = Number(headerMatch?.[1] ?? 0);
  const name = cleanMarkdownText(headerMatch?.[2]);

  const pinMatch = stopSection.match(/\*\*Pino Google Maps:\*\*\s*\[([^\]]+)\]\(([^)]+)\)/);
  const googleMapsLabel = pinMatch?.[1]?.trim() ?? "";
  const googleMapsUrl = pinMatch?.[2]?.trim() ?? "";

  const address = extractInlineField(stopSection, "Endereço");
  const durationRaw = extractInlineField(stopSection, "Tempo");
  const costRaw = extractAfterField(stopSection, "Custo estimado");

  const statusLine = extractAfterField(stopSection, "Situação");
  const [statusPart, ...noteParts] = statusLine.split("·");
  const statusRaw = statusPart?.trim() ?? "";
  const statusNote = noteParts.join("·").trim();

  const directions = extractSectionBlock(stopSection, "Como chegar desde a parada anterior");
  const lookCloser = extractSectionBlock(stopSection, "O que observar");
  const context = extractSectionBlock(stopSection, "Contexto");
  const narration = extractSectionBlock(stopSection, "Narração para áudio");

  const sourcesBlock = stopSection.match(
    /\*\*Fontes\*\*\s*\n([\s\S]*?)(?=\n## |\n---|$)/,
  )?.[1];
  const sources = (sourcesBlock ?? "")
    .split("\n")
    .map((line) => line.replace(/^\s*-\s*/, "").trim())
    .filter(Boolean);

  return {
    order,
    name,
    googleMapsLabel,
    googleMapsUrl,
    address,
    durationRaw,
    costRaw,
    statusRaw,
    statusNote,
    directions,
    lookCloser,
    context,
    narration,
    sources,
  };
}

export function parseTourMarkdown(markdown: string): MdTour[] {
  const normalized = markdown.replace(/\r\n/g, "\n");
  const sections = normalized
    .split(/(?=^# Walking tour \d+ — )/gm)
    .filter((section) => /^# Walking tour \d+ — /m.test(section));

  return sections.map((section) => {
    const titleMatch = section.match(/^# Walking tour (\d+) — (.+)$/m);
    const order = Number(titleMatch?.[1] ?? 0);
    const title = cleanMarkdownText(titleMatch?.[2]);

    const dateLine = parseMetaLineValue(section, "Data");
    const dateRaw = dateLine.split("·")[0]?.trim() ?? "";
    const [dayPart, datePart] = dateRaw.split(",").map((part) => part.trim());

    const period = extractAfterField(section, "Período");
    const start = extractInlineField(section, "Início");
    const destination = extractAfterField(section, "Destino");
    const distanceRaw = extractInlineField(section, "Distância");
    const durationRaw = extractAfterField(section, "Duração");
    const statusRaw = extractInlineField(section, "Status");
    const costsNote = extractAfterField(section, "Custos");

    const routeMatch = section.match(/\[Abrir rota a pé no Google Maps\]\(([^)]+)\)/);
    const googleMapsRouteUrl = routeMatch?.[1]?.trim() ?? "";

    const intro = cleanMarkdownText(
      section.match(/## Introdução\s*\n([\s\S]*?)(?=\n> \*\*Coordenadas|\n## Parada)/)?.[1],
    );

    const coordinatesDisclaimer = cleanMarkdownText(
      section.match(/^>\s*\*\*Coordenadas:\*\*\s*([\s\S]*?)(?=\n\n|\n## Parada)/m)?.[1],
    );

    const closingNote = cleanMarkdownText(
      section.match(/## Fechamento\s*\n([\s\S]*?)(?=\n---|$)/)?.[1],
    );

    const stops = section
      .split(/(?=^## Parada \d+ — )/gm)
      .slice(1)
      .map(parseStopSection);

    return {
      order,
      title,
      day: dayPart ?? "",
      date: datePart ?? "",
      dateRaw,
      period,
      start,
      destination,
      distanceRaw,
      durationRaw,
      statusRaw,
      costsNote,
      googleMapsRouteUrl,
      intro,
      coordinatesDisclaimer,
      closingNote,
      stops,
    };
  });
}
