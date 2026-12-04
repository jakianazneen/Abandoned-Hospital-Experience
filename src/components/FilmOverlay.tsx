/** Cinematic film grain, vignette and letterbox — sits above everything visual. */
export default function FilmOverlay() {
  return (
    <div className="film" aria-hidden="true">
      <div className="film-grain" />
      <div className="film-vignette" />
      <div className="film-scratch" />
    </div>
  );
}
