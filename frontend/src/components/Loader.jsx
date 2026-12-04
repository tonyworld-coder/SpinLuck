import { LoaderCircle } from "lucide-react";

function Loader({ text = "Loading..." }) {
  return (
    <div className="flex items-center justify-center h-[60vh]">
      <div className="flex flex-col items-center gap-3">
        <LoaderCircle size={40} className="animate-spin text-indigo-600" />
        <p className="text-gray-500">{text}</p>
      </div>
    </div>
  );
}

export default Loader;
