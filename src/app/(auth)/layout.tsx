export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="flex flex-1 flex-col md:items-center md:bg-primary md:py-12">
      <div className="flex w-full flex-1 flex-col bg-white md:max-w-lg md:flex-none md:overflow-hidden md:rounded-2xl">
        {children}
      </div>
    </main>
  );
}
