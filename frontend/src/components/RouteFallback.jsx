import Loader from "./Loader";

export default function RouteFallback({ text = "Loading…" }) {
  return (
    <div className="min-h-[40vh] flex items-center justify-center">
      <Loader text={text} />
    </div>
  );
}
