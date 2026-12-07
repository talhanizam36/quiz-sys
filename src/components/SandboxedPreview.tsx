import { useMemo } from 'react';

interface SandboxedPreviewProps {
  code: string;
  language?: string;
  title?: string;
}

export function SandboxedPreview({
  code,
  language = 'html',
  title = 'Isolated Live Preview',
}: SandboxedPreviewProps) {
  const srcDoc = useMemo(() => {
    if (language === 'javascript') {
      return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    body { font-family: ui-monospace, monospace; background: #0f172a; color: #e2e8f0; padding: 16px; margin: 0; }
    .log { padding: 4px 0; border-bottom: 1px solid rgba(255,255,255,0.08); }
    .err { color: #f87171; }
  </style>
</head>
<body>
  <div id="console"></div>
  <script>
    const out = document.getElementById('console');
    const append = (msg, cls = 'log') => {
      const div = document.createElement('div');
      div.className = cls;
      div.textContent = typeof msg === 'object' ? JSON.stringify(msg) : String(msg);
      out.appendChild(div);
    };
    console.log = (...args) => args.forEach(a => append(a));
    console.error = (...args) => args.forEach(a => append(a, 'log err'));
    try {
      ${code}
    } catch (e) {
      append('Error: ' + e.message, 'log err');
    }
  </script>
</body>
</html>`;
    }

    if (language === 'css') {
      return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /><style>${code}</style></head>
<body><div class="preview-box">CSS Preview Element</div></body>
</html>`;
    }

    return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /></head>
<body>${code}</body>
</html>`;
  }, [code, language]);

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-3 py-2">
        <span className="text-xs font-semibold text-slate-700">{title}</span>
        <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
          Sandboxed
        </span>
      </div>
      <iframe
        title={title}
        sandbox="allow-scripts"
        srcDoc={srcDoc}
        className="h-full min-h-[260px] w-full flex-1 bg-white"
      />
    </div>
  );
}
