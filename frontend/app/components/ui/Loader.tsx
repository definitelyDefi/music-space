export default function Loader({message = "Loading more recommendations..."}: {message?: string}) {
  return (
    <div className="flex items-center justify-center gap-2 text-sm text-gray-500 mt-6 py-4">
      <svg
        className="w-4 h-4 animate-spin text-green-400 flex-shrink-0"
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
      >
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4l5-5-5-5v4a10 10 0 00-10 10h4z" />
      </svg>
      <span>{message}</span>
    </div>
  );
}
