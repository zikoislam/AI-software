import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 text-center">
      <h2 className="text-2xl font-bold text-slate-800">404 - Page Not Found</h2>
      <p className="text-sm text-slate-500 mt-2">The requested page could not be found.</p>
      <Link
        href="/dashboard"
        className="mt-4 px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-semibold"
      >
        Return to Dashboard
      </Link>
    </div>
  );
}
