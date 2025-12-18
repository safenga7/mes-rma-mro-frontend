
import type { Metadata } from "next"
import "../styles/globals.css"

export const metadata: Metadata = {
  title: "Unified MES + RMA + MRO",
  description: "Demo MVP for competition"
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var theme = localStorage.getItem('theme');
                  var d = document.documentElement.classList;
                  if (theme === 'dark' || (!theme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
                    d.add('dark');
                  } else {
                    d.remove('dark');
                  }
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body>
        <button
          id="theme-toggle"
          aria-label="Toggle dark mode"
          className="fixed right-5 top-5 z-50 rounded-full border px-3 py-1.5 text-sm
                     bg-white/80 backdrop-blur-sm hover:bg-slate-50
                     dark:bg-slate-900/70 dark:hover:bg-slate-900 dark:border-slate-700"
        >
          <span className="dark:hidden">☀️ Light</span>
          <span className="hidden dark:inline">🌙 Dark</span>
        </button>
        <div className="min-h-screen">
         <nav className="border-b bg-white dark:bg-slate-900 dark:border-slate-700">
  <div className="container mx-auto px-4 py-4 flex items-center gap-6">
    <a href="/" className="font-semibold dark:text-slate-100">Dashboard</a>
    <a href="/mes/terminal" className="text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white">MES Terminal</a>
    <a href="/rma" className="text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white">RMA/MRO</a>
    <a href="/traceability" className="text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white">Traceability</a>
    <a href="/board" className="text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white">Board</a>
    <a href="/inventory" className="text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white">Inventory</a>
    <a href="/procurement" className="text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white">Procurement</a>
  </div>
</nav>
          <main className="container-narrow py-8">{children}</main>
        </div>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function () {
                try {
                  var btn = document.getElementById('theme-toggle');
                  if (!btn) return;
                  btn.addEventListener('click', function () {
                    var d = document.documentElement.classList;
                    var isDark = d.contains('dark');
                    if (isDark) {
                      d.remove('dark');
                      localStorage.setItem('theme', 'light');
                    } else {
                      d.add('dark');
                      localStorage.setItem('theme', 'dark');
                    }
                  });
                } catch (e) {}
              })();
            `,
          }}
        />
      </body>
    </html>
  )
}
