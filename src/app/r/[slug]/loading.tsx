export default function LoadingSharedReport() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading shared report"
      className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 py-6 sm:px-6 sm:py-10"
    >
      <div className="h-48 animate-pulse rounded-3xl border border-line bg-surface" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="h-24 animate-pulse rounded-2xl border border-line bg-surface"
          />
        ))}
      </div>
      <p role="status" className="sr-only">
        Loading shared report...
      </p>
    </main>
  );
}
