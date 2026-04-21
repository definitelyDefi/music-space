export default function PageWrapper({children}: {children: React.ReactNode}) {
  return (
    <div
      className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 text-white"
      style={{
        backgroundImage: `radial-gradient(rgba(255,255,255,0.025) 1px, transparent 1px),
                          radial-gradient(rgba(255,255,255,0.025) 1px, transparent 1px)`,
        backgroundSize: "40px 40px",
        backgroundPosition: "0 0, 20px 20px",
      }}
    >
      {children}
    </div>
  );
}
