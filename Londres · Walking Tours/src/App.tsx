import { useMemo, useState } from "react";
import group01 from "./data/london-tours-01-03.json";
import group04 from "./data/london-tours-04-06.json";
import group07 from "./data/london-tours-07-08.json";
import group09 from "./data/london-tours-09-10.json";
import editorial01 from "./data/london-tours-01-03.md?raw";
import editorial04 from "./data/london-tours-04-06.md?raw";
import editorial07 from "./data/london-tours-07-08.md?raw";
import editorial09 from "./data/london-tours-09-10.md?raw";

type Stop = (typeof group01.tours)[number]["stops"][number];
type Tour = (typeof group01.tours)[number];

type EditorialStop = {
  name?: string;
  directions?: string;
  lookCloser?: string;
  context?: string;
  narration?: string;
};

type EditorialTour = {
  intro?: string;
  stops: EditorialStop[];
};

const groups = [group01, group04, group07, group09];
const markdownGroups = [editorial01, editorial04, editorial07, editorial09];
const tours = groups.flatMap((group) => group.tours as Tour[]).sort((a, b) => a.order - b.order);

const cleanMarkdown = (value?: string) =>
  value
    ?.replace(/^>\s?/gm, "")
    .replace(/\*\*/g, "")
    .trim();

function sectionText(source: string, heading: string) {
  const escaped = heading.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = source.match(new RegExp(`\\*\\*${escaped}\\*\\*\\s*\\n([\\s\\S]*?)(?=\\n\\*\\*|\\n##|$)`));
  return cleanMarkdown(match?.[1]);
}

function parseEditorial(markdown: string) {
  const result = new Map<number, EditorialTour>();
  const sections = markdown.split(/(?=^# Walking tour \d+ — )/gm);

  sections.forEach((section) => {
    const order = Number(section.match(/^# Walking tour (\d+)/m)?.[1]);
    if (!order) return;

    const intro = cleanMarkdown(
      section.match(/## Introdução\s*\n([\s\S]*?)(?=\n> \*\*Coordenadas|\n## Parada)/)?.[1],
    );
    const stops = section
      .split(/(?=^## Parada \d+ — )/gm)
      .slice(1)
      .map((stopSection) => ({
        name: cleanMarkdown(stopSection.match(/^## Parada \d+ — (.+)$/m)?.[1]),
        directions: sectionText(stopSection, "Como chegar desde a parada anterior"),
        lookCloser: sectionText(stopSection, "O que observar"),
        context: sectionText(stopSection, "Contexto"),
        narration: sectionText(stopSection, "Narração para áudio"),
      }));

    result.set(order, { intro, stops });
  });

  return result;
}

const editorial = new Map<number, EditorialTour>();
markdownGroups.forEach((markdown) => {
  parseEditorial(markdown).forEach((value, key) => editorial.set(key, value));
});

function Icon({
  name,
  size = 18,
}: {
  name: "arrow" | "check" | "chevron" | "external" | "list" | "map" | "walk";
  size?: number;
}) {
  const paths = {
    arrow: <path d="M5 12h14m-5-5 5 5-5 5" />,
    check: <path d="m5 12 4 4L19 6" />,
    chevron: <path d="m9 18 6-6-6-6" />,
    external: <path d="M14 5h5v5m0-5-9 9M19 13v6H5V5h6" />,
    list: <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />,
    map: <path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15" />,
    walk: (
      <>
        <circle cx="13" cy="4" r="2" />
        <path d="m10 22 2-6-3-3 2-5 4 3 3 1M6 22l3-5m6-1 3 6" />
      </>
    ),
  };
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height={size}
      viewBox="0 0 24 24"
      width={size}
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    >
      {paths[name]}
    </svg>
  );
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(`${date}T12:00:00`));
}

function formatCost(stop: Stop) {
  if (stop.cost.amount === null || stop.cost.amount === undefined) return "A confirmar";
  if (stop.cost.amount === 0) return "£0";
  return `£${Number(stop.cost.amount).toFixed(2)}`;
}

function makeRoute(tour: Tour) {
  const first = tour.stops[0].coordinates;
  const last = tour.stops[tour.stops.length - 1].coordinates;
  return `https://www.google.com/maps/dir/?api=1&origin=${first.latitude},${first.longitude}&destination=${last.latitude},${last.longitude}&travelmode=walking`;
}

function TourMap({
  tour,
  selected,
  completed,
  onSelect,
}: {
  tour: Tour;
  selected: number;
  completed: Set<number>;
  onSelect: (index: number) => void;
}) {
  const points = useMemo(() => {
    const lats = tour.stops.map((stop) => stop.coordinates.latitude);
    const lngs = tour.stops.map((stop) => stop.coordinates.longitude);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const latRange = maxLat - minLat || 0.01;
    const lngRange = maxLng - minLng || 0.01;
    return tour.stops.map((stop) => ({
      x: 12 + ((stop.coordinates.longitude - minLng) / lngRange) * 76,
      y: 12 + (1 - (stop.coordinates.latitude - minLat) / latRange) * 76,
    }));
  }, [tour]);

  return (
    <div className="map-canvas" aria-label={`Mapa esquemático de ${tour.title}`}>
      <svg className="map-streets" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path d="M-10 18 C18 12, 25 31, 52 20 S84 3, 110 19" />
        <path d="M-5 76 C20 64, 32 86, 57 74 S81 56, 108 65" />
        <path d="M17 -10 C21 23, 7 45, 25 110" />
        <path d="M70 -10 C61 22, 84 43, 70 110" />
        <path d="M-5 47 L110 42" />
        <path d="M43 -10 L48 110" />
      </svg>
      <svg className="route-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <polyline points={points.map((point) => `${point.x},${point.y}`).join(" ")} />
      </svg>
      {points.map((point, index) => (
        <button
          type="button"
          className={`map-pin ${selected === index ? "is-selected" : ""} ${
            completed.has(index) ? "is-complete" : ""
          }`}
          style={{ left: `${point.x}%`, top: `${point.y}%` }}
          onClick={() => onSelect(index)}
          aria-label={`Parada ${index + 1}: ${tour.stops[index].name}`}
          aria-current={selected === index ? "step" : undefined}
          key={tour.stops[index].id}
        >
          {completed.has(index) ? <Icon name="check" size={14} /> : index + 1}
        </button>
      ))}
      <div className="map-label map-label-top">LONDON · WALKING NOTES</div>
      <div className="map-label map-label-bottom">Percurso esquemático · confirme o trajeto no dia</div>
      <div className="map-compass" aria-hidden="true">
        <span>N</span>
        <i />
      </div>
    </div>
  );
}

export default function App() {
  const [tourIndex, setTourIndex] = useState(0);
  const [selectedStop, setSelectedStop] = useState(0);
  const [mobileView, setMobileView] = useState<"map" | "list">("map");
  const [completedByTour, setCompletedByTour] = useState<Record<string, number[]>>({});
  const tour = tours[tourIndex];
  const stop = tour.stops[selectedStop];
  const tourEditorial = editorial.get(tour.order);
  const stopEditorial = tourEditorial?.stops[selectedStop];
  const completed = new Set(completedByTour[tour.id] ?? []);

  const chooseTour = (index: number) => {
    setTourIndex(index);
    setSelectedStop(0);
    setMobileView("map");
  };

  const toggleComplete = () => {
    setCompletedByTour((current) => {
      const existing = new Set(current[tour.id] ?? []);
      if (existing.has(selectedStop)) existing.delete(selectedStop);
      else existing.add(selectedStop);
      return { ...current, [tour.id]: [...existing] };
    });
  };

  const nextStop = () => {
    if (selectedStop < tour.stops.length - 1) setSelectedStop(selectedStop + 1);
  };

  return (
    <div className="app-shell">
      <header className="masthead">
        <a className="brand" href="#top" aria-label="London Field Notes — início">
          <span className="brand-mark">LF</span>
          <span>
            <strong>London Field Notes</strong>
            <small>Walking tours · edição 2027</small>
          </span>
        </a>
        <div className="header-note">
          <span>10 percursos editoriais</span>
          <span className="header-rule" />
          <span>Londres a pé</span>
        </div>
      </header>

      <main id="top">
        <section className="tour-heading">
          <div>
            <p className="eyebrow">
              Caderno {String(tour.order).padStart(2, "0")} <span /> {tour.day}
            </p>
            <h1>{tour.title}</h1>
          </div>
          <label className="tour-select-wrap">
            <span>Escolha o percurso</span>
            <select value={tourIndex} onChange={(event) => chooseTour(Number(event.target.value))}>
              {tours.map((item, index) => (
                <option value={index} key={item.id}>
                  {String(item.order).padStart(2, "0")} · {item.title}
                </option>
              ))}
            </select>
          </label>
        </section>

        <section className="tour-meta" aria-label="Informações do passeio">
          <div>
            <span>Data</span>
            <strong>{formatDate(tour.date)}</strong>
          </div>
          <div>
            <span>Distância</span>
            <strong>{tour.distance_km} km</strong>
          </div>
          <div>
            <span>Duração</span>
            <strong>{tour.duration_minutes} min</strong>
          </div>
          <div>
            <span>Status</span>
            <strong>{tour.status === "proposta_pendente" ? "Proposta pendente" : tour.status}</strong>
          </div>
        </section>

        <div className="intro-block">
          <p>{tourEditorial?.intro || tour.intro || "A confirmar"}</p>
          <div className="route-summary">
            <span>{tour.start}</span>
            <Icon name="arrow" />
            <span>{tour.destination}</span>
          </div>
        </div>

        <div className="mobile-switch" role="group" aria-label="Alternar visualização">
          <button className={mobileView === "map" ? "active" : ""} onClick={() => setMobileView("map")}>
            <Icon name="map" /> Mapa
          </button>
          <button className={mobileView === "list" ? "active" : ""} onClick={() => setMobileView("list")}>
            <Icon name="list" /> Paradas
          </button>
        </div>

        <section className="guide-layout">
          <aside className={`stops-panel ${mobileView === "list" ? "mobile-active" : ""}`}>
            <div className="panel-heading">
              <span>Itinerário</span>
              <strong>
                {completed.size}/{tour.stops.length} concluídas
              </strong>
            </div>
            <ol className="stop-list">
              {tour.stops.map((item, index) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className={selectedStop === index ? "selected" : ""}
                    onClick={() => {
                      setSelectedStop(index);
                      setMobileView("map");
                    }}
                    aria-current={selectedStop === index ? "step" : undefined}
                  >
                    <span className={`stop-number ${completed.has(index) ? "complete" : ""}`}>
                      {completed.has(index) ? <Icon name="check" size={14} /> : index + 1}
                    </span>
                    <span className="stop-copy">
                      <strong>{item.name}</strong>
                      <small>{item.duration_minutes}</small>
                    </span>
                    <Icon name="chevron" size={16} />
                  </button>
                </li>
              ))}
            </ol>
            <a className="full-route-link" href={makeRoute(tour)} target="_blank" rel="noreferrer">
              Abrir percurso completo <Icon name="external" size={15} />
            </a>
          </aside>

          <div className={`map-column ${mobileView === "map" ? "mobile-active" : ""}`}>
            <TourMap tour={tour} selected={selectedStop} completed={completed} onSelect={setSelectedStop} />
            <div className="next-instruction">
              <span className="walk-icon">
                <Icon name="walk" size={22} />
              </span>
              <div>
                <span>Próxima instrução</span>
                <strong>{stopEditorial?.directions || stop.directions_from_previous || "A confirmar"}</strong>
              </div>
            </div>
          </div>

          <article className="stop-card">
            <div className="card-index">
              <span>Parada</span>
              <strong>{String(selectedStop + 1).padStart(2, "0")}</strong>
            </div>
            <div className="card-title">
              <p>
                {stop.address || "A confirmar"} · {stop.duration_minutes || "A confirmar"}
              </p>
              <h2>{stopEditorial?.name || stop.name}</h2>
            </div>

            <div className="context-block">
              <span className="section-label">Contexto</span>
              <p>{stopEditorial?.context || stop.historical_context || "A confirmar"}</p>
            </div>

            <blockquote>
              <span className="quote-mark">“</span>
              <div>
                <span className="section-label">Narração</span>
                <p>{stopEditorial?.narration || stop.audio_narration || "A confirmar"}</p>
              </div>
            </blockquote>

            <div className="detail-grid">
              <div>
                <span className="section-label">Olhe mais de perto</span>
                <p>{stopEditorial?.lookCloser || stop.look_closer || "A confirmar"}</p>
              </div>
              <div className="cost-note">
                <span className="section-label">Custo</span>
                <strong>{formatCost(stop)}</strong>
                <p>
                  {stop.cost.status || "Pendente"} · {stop.cost.note || "A confirmar"}
                </p>
              </div>
            </div>

            <div className="sources">
              <span className="section-label">Fontes</span>
              {stop.sources.length ? (
                <ul>
                  {stop.sources.map((source, index) => (
                    <li key={source}>
                      <a href={source} target="_blank" rel="noreferrer">
                        Fonte {index + 1} <Icon name="external" size={13} />
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>A confirmar</p>
              )}
            </div>

            <div className="card-actions">
              <button type="button" className="complete-button" onClick={toggleComplete}>
                <span className={completed.has(selectedStop) ? "checked" : ""}>
                  {completed.has(selectedStop) && <Icon name="check" size={14} />}
                </span>
                {completed.has(selectedStop) ? "Concluída" : "Marcar como concluída"}
              </button>
              <a href={stop.google_maps_pin} target="_blank" rel="noreferrer" className="maps-button">
                Abrir no Google Maps <Icon name="external" size={16} />
              </a>
              <button
                type="button"
                className="next-button"
                onClick={nextStop}
                disabled={selectedStop === tour.stops.length - 1}
              >
                {selectedStop === tour.stops.length - 1 ? "Fim do percurso" : "Próxima parada"}
                <Icon name="arrow" size={17} />
              </button>
            </div>
          </article>
        </section>
      </main>

      <footer>
        <span>London Field Notes</span>
        <p>Coordenadas de referência. Reconfirme preços, horários, acesso e percurso antes da visita.</p>
        <span>MMXXVII</span>
      </footer>
    </div>
  );
}
