import { useEffect, useState } from "react";
import { TripOverview } from "./components/itinerary/TripOverview";
import { WalkingTourPage } from "./components/tours/WalkingTourPage";
import { getLondonToursDataset } from "./data/toursRepository";

const dataset = getLondonToursDataset();
const tours = dataset.tours;

if (dataset.divergences.length > 0 && import.meta.env.DEV) {
  console.info(
    `[content] ${dataset.divergences.length} sinalizações encontradas entre JSON e Markdown:`,
    dataset.divergences,
  );
}

type AppView = { screen: "overview" } | { screen: "tour"; tourId: string };

function readInitialViewFromHash(): AppView {
  if (typeof window === "undefined") return { screen: "overview" };
  const hash = window.location.hash;
  if (hash.startsWith("#tour=")) {
    const requestedId = decodeURIComponent(hash.slice("#tour=".length));
    if (tours.some((t) => t.id === requestedId)) {
      return { screen: "tour", tourId: requestedId };
    }
  }
  return { screen: "overview" };
}

export default function App() {
  const [view, setView] = useState<AppView>(() => readInitialViewFromHash());

  useEffect(() => {
    const onHashChange = () => {
      setView(readInitialViewFromHash());
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const openTour = (tourId: string) => {
    window.location.hash = `tour=${encodeURIComponent(tourId)}`;
    setView({ screen: "tour", tourId });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openOverview = () => {
    if (window.location.hash) {
      window.history.pushState(null, "", window.location.pathname + window.location.search);
    }
    setView({ screen: "overview" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (view.screen === "tour") {
    return (
      <WalkingTourPage
        tours={tours}
        tourId={view.tourId}
        onSelectTourId={openTour}
        onBackToOverview={openOverview}
      />
    );
  }

  return (
    <TripOverview
      tours={tours}
      divergences={dataset.divergences}
      pendingAudioNarrations={dataset.pendingAudioNarrations}
      audioNarrationsSummary={dataset.audioNarrationsSummary}
      onOpenTour={openTour}
    />
  );
}
