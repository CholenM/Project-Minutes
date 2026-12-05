"use client";

export function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#0c0c0f]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <h1 className="text-lg font-bold tracking-tight text-white">
          Project Minutes
        </h1>
      </div>
    </header>
  );
}
