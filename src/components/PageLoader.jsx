export default function PageLoader() {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-sm">
      <div className="flex flex-col items-center gap-3">
        <div className="relative w-10 h-10">
          <div className="absolute inset-0 rounded-full border-4 border-secondary/30" />
          <div className="absolute inset-0 rounded-full border-4 border-t-main border-r-transparent border-b-transparent border-l-transparent animate-spin" />
        </div>
        <p className="text-main text-xs font-semibold tracking-widest uppercase">Loading...</p>
      </div>
    </div>
  );
}
