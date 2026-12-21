export default function LoadingSharedReport() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading shared report"
      className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-5 px-4 py-8 sm:px-6 sm:py-12"
    >
      <div className="h-48 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-900" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="h-24 animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-900"
          />
        ))}
      </div>
      <p role="status" className="sr-only">
        Loading shared report...
      </p>
    </main>
  );
}
