export default function StatsSection() {
  const stats = [
    { value: '12+', label: 'Internship Programs' },
    { value: '8', label: 'Business Verticals' },
    { value: 'LLP', label: 'Officially Registered' },
    { value: 'MSME', label: 'MSME Registered' },
  ];

  return (
    <section className="bg-slate-900 dark:bg-[#050816] py-14 border-b border-slate-800/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
          {stats.map((stat) => (
            <div key={stat.label} className="text-center rounded-2xl py-4 px-2 bg-white/[0.03] border border-white/[0.06]">
              <p className="text-4xl lg:text-5xl font-extrabold gradient-text mb-2">{stat.value}</p>
              <p className="text-slate-400 text-xs sm:text-sm font-medium uppercase tracking-wide">{stat.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
