export default function Loading() {
  return (
    <div className="min-h-screen bg-[#f2f7f9] dark:bg-[#08151f] flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="h-9 w-9 animate-spin rounded-full border-3 border-[#d7ecf0] border-t-[#1d6f82]" />
        <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[#5f95a3]">
          Loading ReefTrack V2...
        </p>
      </div>
    </div>
  );
}
